# Folio（书页）插件交接文档

**当前版本**：`1.0.0`  
**最低思源版本**：`3.0.0`  
**插件 ID / 仓库名**：`folio`  
**Git 仓库**：`git@github.com:xwndo/folio.git`  
**展示名称**：英文 `Folio` / 中文 `书页`  
**技术栈**：Svelte 5 (Runes) + TypeScript + Vite 8 + Vitest 5  

---

## 一、核心架构与模块职责

```text
folio/
├── plugin.json                      # 思源插件元数据（name/version/displayName/readme）
├── package.json                     # npm 脚本与依赖（typescript 5.9.x 适配 svelte-check）
├── README.md / README_zh_CN.md / README_en.md  # 中英文说明文档（默认 README.md 为中文）
├── RELEASE_NOTES.md                 # 当前版本发布说明（中英双语），release.yml 用 body_path 写入 Release
├── icon.png / preview.png           # 插件图标与集市预览截图
├── docs/images/                     # README 展示截图资源（settings-and-menus.png、mobile-swipe.png）
├── vite.config.ts                   # CJS 库构建配置，external ["siyuan"]，产物输出到 dist/
├── vitest.config.ts                 # 独立单元测试配置（与 build.lib 解耦）
├── .github/workflows/release.yml    # 推送 v* Tag 自动校验、测试、打包并发布 package.zip + 正式更新说明
├── scripts/
│   ├── link-plugin.mjs              # 将 dist/ 软链接到思源工作空间 data/plugins/folio
│   └── package-zip.mjs              # 将 dist/* 打包为 package.zip
├── public/i18n/                     # zh_CN.json / en_US.json
└── src/
    ├── index.ts                     # 插件入口：注册 Dock、命令、ws-main/sync-end/protyle 监听与 openSetting
    ├── index.css                    # 基于思源 --b3-* 变量的主题自适应样式
    ├── api/siyuan.ts                # 内核 HTTP API（lsNotebooks、批量 SQL、文件树兜底遍历、CRUD、排序、建本、导入、重建索引）
    ├── core/
    │   ├── types.ts                 # DocItem、FolderNode、NavigatorConfig、外观覆盖等类型
    │   ├── mapper.ts                # 纯函数：混合目录树、多级分组、日期分组、乐观移动/创建/属性覆盖、多选与菜单判定、首图/字数解析、墓碑过滤
    │   ├── store.svelte.ts          # Svelte 5 Runes 响应式状态库（防抖同步、乐观更新、单目录外观覆盖、多选批量操作）
    │   ├── settings.ts              # 直接经 /api/file/getFile 读取 config.json、diffConfigChanges 差量计算与 SettingsQueue 串行落盘/重放
    │   ├── escape.ts                # 弹窗与通知消息的 HTML 文本转义
    │   ├── toolbarIcons.ts          # SVG 工具栏图标路径与 5 种统一文件夹图标样式注册表
    │   └── actions.ts               # 原生 Menu / Dialog / InputDialog / openDocTreeMenu 封装
    ├── components/
    │   ├── NavigatorApp.svelte      # 外层容器（水平/垂直分栏、拖拽分隔条、单双栏切换、CSS 变量注入）
    │   ├── NavTreePane.svelte       # 左栏顶部工具栏 + 快捷视图 + 迷你月历 + 笔记本树 + 标签树
    │   ├── MiniCalendar.svelte      # 内置日历筛选器（周视图 / 月视图、仅今天高亮、ISO 周号与季号）
    │   ├── IconEffect.svelte        # 图标效果显示层覆盖（默认原样渲染 / 统一文件夹 / 主文件夹区分）
    │   ├── FolderIconGlyph.svelte   # 按注册表渲染 5 种统一文件夹图标
    │   ├── DocIconGlyph.svelte      # 统一效果下列表文档用的线框文档图标
    │   ├── FolderTreeItem.svelte    # 递归目录节点（彩虹配色、缩进引导线、直接·总数计数、拖拽落点）
    │   ├── TagTreeItem.svelte       # 递归标签树节点
    │   ├── NoteListPane.svelte      # 中栏顶部工具栏 + 搜索栏 + 目录正文横幅 + 多级分组/日期分组/平铺列表
    │   ├── NoteGroupSection.svelte  # 递归多级子目录分组组件（吸顶标题、折叠、悬停打开正文/进入目录、拖拽）
    │   ├── NoteCard.svelte          # 笔记卡片（紧凑/卡片模式、标题内联字数、2行摘要、首图缩略图、待办进度、悬停快捷操作）
    │   ├── MoveToFolderDialog.svelte # 多选批量移动到指定目录的搜索弹窗
    │   └── SettingsModal.svelte     # 六分页分组化设置界面（常规 / 外观 / 导航栏 / 列表栏 / 日历与工具 / 关于；底部确定/取消操作栏、文件夹强制指定为文档配置与记录管理）
    └── tests/
        ├── mapper.test.ts           # mapper 纯函数单元测试
        └── settings.test.ts         # SettingsQueue 同步队列、diffConfigChanges 与转义单元测试（共 101 条单测）
```

---

## 二、关键技术决策与避坑记录

1. **混合目录映射（Hybrid Mapping）**：
   - 思源无独立空文件夹实体，约定「有子文档」或带有块属性 `custom-nn-folder="1"` 的文档在左栏显示为目录；选中目录时中栏顶部展示「目录文档正文」横幅以便编辑父文档自身正文。
   - 支持 `forcedDocIds` 强制指定规则：按思源唯一文档 ID（`doc.id`）匹配，优先于 `subFileCount > 0` 与 `custom-nn-folder="1"`，重命名或移动后持续生效；可在目录右键菜单快捷切换，也可在设置页搜索/粘贴 ID 添加并管理已指定记录。
2. **异步 SQLite 索引墓碑防回流与乐观状态**：
   - 思源 `/api/filetree/removeDoc` 立即删磁盘文件，但 SQLite `blocks` 表为后台异步队列更新。
   - `NavigatorStore` 使用 `deletedTombstones`（TTL 8000ms）+ `filterOutDeletedRows` 过滤未落库的旧索引，并监听 `ws-main` 中的 `removeDoc` / `databaseIndexCommit` 等事件完成增量与延迟对账刷新。
   - 同时通过 `pendingMoves`（`reconcilePendingMoves` / `buildOptimisticMoveRows`）、`pendingCreates`（`mergePendingCreates`）和 `pendingAttrOverrides`（`applyPendingAttrOverrides`）消除移动、创建和属性更新时的闪现回流；当 SQL 查询结果不完整时，由 `fetchAllDocsViaFileTree` 兜底补全。
3. **API 路径格式区分**：
   - `createDocWithMd` 的 `path` 参数传入人类可读路径 `hpath`（如 `"/目录/新建笔记"`）并可附带 `parentID`；
   - `renameDoc`、`moveDocs`、`removeDoc` 的 `path` 参数必须传入物理 `.sy` 路径（如 `"/2026...-abc.sy"`）。
4. **Vitest 与 Vite 8 并发注意事项**：
   - `vite.config.ts` 使用 `build.lib` 产出思源所需 CJS `dist/index.js`；通过独立 `vitest.config.ts` 让单元测试不受 `lib` 构建和静态拷贝插件干扰。
5. **自定义块属性清单**：
   - `custom-nn-pinned`：`"1"` 表示在书页中置顶
   - `custom-nn-folder`：`"1"` 表示显式标记为文件夹目录
   - `custom-nn-color`：十六进制颜色值，自定义文件夹图标色
6. **思源原生 `Menu` 工具栏点击穿透与二级菜单防关闭**：
   - 思源 `Menu` 默认复用全局 `#commonMenu`，且由全局 `window` 点击监听触发关闭；工具栏按钮左键点击弹出菜单时若未调用 `event.preventDefault()` 与 `event.stopPropagation()`，会导致同帧关闭菜单或子菜单（`type: "submenu"`）无法正常展开，配合 `if (menu.isOpen) return;` 即可支持再次点击收起并稳定展示二级菜单。
7. **移动端适配与丝滑跟手切换**：
   - 思源移动端 `openTab` 为空操作，`NavigatorStore.openDoc` 通过 `getFrontend()` 检测 `"mobile"` / `"browser-mobile"` 并改用 `openMobileFileById(this.plugin.app, docId)` 打开文档；
   - 单栏模式常驻挂载左右两栏并使用 GPU `translate3d` + `cubic-bezier(0.22, 1, 0.36, 1)` 配合触摸手势（`nav <-> list` 双向实时跟手、方向锁定与速度甩动判定）平滑切换且保留滚动位置。
8. **跨设备设置与排序同步**：
   - `SettingsQueue`（`src/core/settings.ts`）结合 `localStorage` 待写日志与直接调用 `/api/file/getFile` 读取 `/data/storage/petal/folio/config.json`，绕过 `Plugin.loadData` 在失败时返回旧会话缓存的问题。
   - 在 `sync-end`、`ws-main`（`syncMergeResult` / `syncFinish`）、`onDataChanged`、`visibilitychange` 与 `focus` 时触发重读与队列落盘，并同步持久化笔记本顺序与 `docOrder` 文档手动排序（`reorderNotebooks` / `reorderDocs`）。
9. **多选批量操作与文本转义**：
   - 支持 `Ctrl/Cmd` 与 `Shift` 多选文档并执行批量排序与批量移动（`resolveDocSelection`、`filterBatchMoveIds` 及 `MoveToFolderDialog.svelte`）；支持 `Ctrl/Cmd + 右键` 调出思源原生菜单（`shouldOpenNativeContextMenu` / `resolveNativeMenuItems`）。
   - 弹窗确认文案与通知消息统一经 `escapeHtml`（`src/core/escape.ts`）转义，防止文档标题中的特殊字符注入 HTML。
10. **设置页草稿编辑与确认/取消回滚**：
   - 打开设置弹窗时 `beginSettingsEdit()` 拍摄配置深拷贝快照并暂停 `syncSettings()`；编辑期间修改仅实时预览不写盘，防止窗口聚焦或同步回调覆盖草稿。
   - 点击「确定」时 `commitSettingsEdit()` 通过 `diffConfigChanges` 仅提交实际变更字段并持久化；点击「取消」或直接关闭弹窗（右上角关闭按钮、Esc、遮罩）时 `cancelSettingsEdit()` 自动回滚。
11. **思源 `/api/query/sql` 默认 `LIMIT 64` 截断与目录正文检测**：
   - 思源 `/api/query/sql` 在语句缺少显式 `LIMIT` 时会按工作区配置 `search.limit`（默认 `64`）截断结果。对 `fetchDocMetaBatchViaSql` 中所有 `GROUP BY root_id` 聚合查询（`hasContent`、`textStats`、`task`）必须显式附带 `LIMIT ${batch.length}` / `LIMIT ${chunk.length}`，且 `ensureVisibleMeta()` 需按未缓存项凑批，避免目录数或列表文档数超过上限时被误缓存为无正文或零字数。
   - Windows 环境下运行 `vitest` 5.1.2 时须使用大写盘符路径（如 `D:\weproj\siyuan-plugins\folio`），避免因 `d:` 与 `D:` 路径大小写不一致加载双份 Vitest 上下文导致测试套件初始化失败。
   - `copyCachedMetaForUpdated` 仅限存在待合并自定义属性覆盖（如置顶、改色）的文档使用；普通正文编辑或清空文档时必须让旧时间戳缓存自然失效，并在 `transactions` / `savedoc` / `databaseIndexCommit` 后通过 `markDocMetaDirty` + `invalidateDocMeta` 精准重查，避免旧的 `hasContent` 与字数滞留。

---

## 三、开发与发布命令

```bash
npm install                                      # 安装依赖
npm run dev                                      # 监听模式持续构建 dist/
npm run check                                    # svelte-check 类型与模板检查
npm run test                                     # Vitest 单元测试
npm run package                                  # 构建 dist/ 并生成 package.zip
npm run link -- --target "你的思源工作空间路径"    # 本地目录软链接调试
```

---

## 四、发布与思源官方集市（Bazaar）核对清单

**已完成项**：
1. **`plugin.json` 作者与仓库信息**：`"author"` 已设为 `"xwndo"`，`"url"` 已指向 `https://github.com/xwndo/folio`。
2. **图标与预览图资源**：`icon.png`（设计稿）与 `preview.png` 已就绪，`vite.config.ts` 已配置 `viteStaticCopy` 拷贝两者及三份 `README*.md`。
3. **Git 仓库与自动发布流程**：`folio/` 已作为独立仓库推送至 `git@github.com:xwndo/folio.git`，`.github/workflows/release.yml` 已支持推送 `v*` Tag 自动校验、测试、打包并发布（当前已至 `v1.0.0`）。

**每次发版核对清单**：
1. 同步更新 `package.json`、`package-lock.json`、`plugin.json`、`RELEASE_NOTES.md`、`README*.md` 版本徽章与本文档顶部版本号。
2. 本地执行 `npm run check`、`npm run test`、`npm run package` 验证产物。
3. 提交后推送对应 `v*` Tag 触发 GitHub Actions 发布 `package.zip`；首次提交至 `siyuan-note/bazaar` 的详细流程见工作区根目录 [SIYUAN_BAZAAR_GUIDE.md](file:///d:/weproj/siyuan-plugins/docs/SIYUAN_BAZAAR_GUIDE.md)。

---

## 五、后续可扩展方向

- **虚拟滚动（Virtual List）**：当单笔记本平铺文档超过 3000 篇时，为中栏列表引入轻量虚拟滚动保持流畅。
- **属性视图 / Frontmatter 筛选**：支持按思源自定义块属性（如阅读状态、评分）分组或过滤。
- **快捷键自定义**：在设置界面增加键盘导航快捷键映射。

---

## 六、最近交接记录

### v1.0.0（2026-12-28）— 已完成
- **右键菜单点击后自动关闭**：新增 `bindMenuAction` 包装器统一包裹 `actions.ts` 中 6 个菜单（含子菜单）的全部点击回调，先显式调用 `menu.close()` 并确保不泄露 truthy 返回值（解决 `addForcedDoc` / `removeForcedDoc` 返回 `true` 导致思源内核不关闭菜单的问题）。
- **目录树跨目录 / 跨笔记本拖拽移动与依赖修复**：新增 `resolveTreeDropAction` 与 `resolveTargetChildPath`，修复同级文档/文件夹无法拖入同级文件夹、顶层笔记本直属文档行无法接收拖入/跨目录拖放、拖动笔记本悬停在文件夹行未拦截、`filterBatchMoveIds` 误拦孙文档向上提升或子文档拖到父目录边缘、`beginLocalMove` 提前重置选区、`finishLocalMove` 兜底路径拼接未去 `.sy`、`validateSelection` 未检查 `box` 变更及 `saveFolderDrop` 忽略 `directDocs` 的问题；拖入折叠节点悬停 600ms 自动展开，跨目录排序后自动展开目标父级。
- **右键复制 / 移动与双模式弹窗**：在 `siyuan.ts` 新增 `duplicateDoc` 与 `duplicateDocTree`；在 `store.svelte.ts` 新增 `moveSpecificDocsTo` 与 `copyDocsToTarget`（含子树快照递归回退），在右键菜单与列表多选工具栏新增「移动到…」「复制到…」，将 `MoveToFolderDialog.svelte` 升级为移动/复制双模式并引入 `evaluateTransferTarget` 实时标记当前位置与不可移入目标（防循环依赖），复制模式支持一键复制到当前目录。
- **手机端体验优化**：移动端统一改用 `menu.fullscreen("bottom")` 底部抽屉菜单，隐藏分屏打开与快捷键提示；在目录树、笔记本直属文档、收藏夹子行、分组标题栏和笔记卡片增加 `⋯` 操作按钮，补充防长按选字样式；目标选择弹窗在移动端不自动聚焦搜索框以避免顶起键盘，并放大触控热区。
- **发布基线**：版本号升至 `1.0.0`，产物输出至 `dist/` 与 `package.zip`；推送 Tag `v1.0.0` 触发 GitHub Actions 自动发布。

### v0.4.16（2026-12-25）
- **移除重复的顶部目录文档横幅**：删除 `NoteListPane.svelte` 顶部的 `.nn-folder-note-banner`（「目录文档正文」横幅）以及 `SettingsModal`、外观菜单、`types.ts`、`store.svelte.ts`、`index.css` 和中英文语言包中的 `showFolderNoteBanner` / `folderNoteLabel` / `folderNoteHint` 冗余配置与样式，统一仅保留列表内「目录文档」卡片；保留 `mapper.ts` / `store.svelte.ts` 中的 `folderNote` 数据链路与左侧/分组标题栏的空目录打开入口，旧配置自动兼容忽略。
- **验证基线**：`npm run check` 0 errors / 0 warnings；`npm run test` 2 个测试文件共 101 条全部通过；`npm run package` 构建并生成 `package.zip` 通过。

### v0.4.15（2026-12-24）
- **分组标题栏交互优化**：`NoteGroupSection` 与 `NoteListPane` 根分组的折叠箭头移至最左侧，右侧新增 `+`「新建文档」按钮直接向当前分组/子文件夹内新建文档（若目标分组折叠则自动展开）。
- **新建文档不扰动导航树与根目录定位**：`createNote` 仅在 `markAsFolder === true` 时展开左侧目录树，新建普通文档保持导航树折叠态不变；`openFolderNodeContextMenu` 显式限定顶层笔记本右键新建文档落在该笔记本根目录，列表栏顶部「新建文档」按钮维持原有逻辑。
- **多选批量删除与 `Delete` 键支持**：新增 `filterTopLevelDeleteDocs`、`deleteDocuments` 与 `promptDeleteDocs`，在多选工具栏与右键菜单新增批量删除入口，列表栏与目录树支持 `Delete` 键删除并保留二次确认弹窗。
- **遵循思源新建文档排序位置**：新增 `computeInsertedDocOrder`，新建笔记与文件夹时读取 `window.siyuan.config.fileTree.createDocAtTop` 并更新同级 `docOrder`，自定义排序下精准置顶或置底，修复新建文件夹插在中间的问题。
- **验证基线**：`npm run check` 0 errors / 0 warnings；`npm run test` 2 个测试文件共 101 条全部通过；`npm run package` 构建并生成 `package.zip` 通过。

### v0.4.14（2026-12-22）
- **目录文档列表展示**：在 `fetchDocMetaBatchViaSql` 中新增分批（200 条/批）非空块检测并在 `NavigatorStore` 接入 `hasContentCache`；当目录自身文档包含正文数据时，在多级分组、日期分组与平铺视图的列表顶部展示该目录自身并带有「目录文档」前缀徽标。
- **主目录直属文档树显示**：新增 `showNotebookDocsInTree` 设置（默认开启，位于「导航栏配置 → 目录树显示」），仅在顶层笔记本（父目录）展开时以文档图标样式渲染其直属文档（支持右键菜单、同级拖拽排序与全部折叠联动），下级子目录保持仅展示子文件夹不变。
- **独立文档选中作用域**：在 `SelectionTarget` 新增 `{ kind: "doc" }` 作用域，修复目录树及收藏夹中切换文件夹后文档高亮不消失的双高亮问题；选中文档时右侧列表栏仅展示该文档自身及其子文档（含多级子分组与搜索过滤）。
- **SQL 截断与元数据加载修复**：为 `task`、`textStats`、`hasContent` 三条 `GROUP BY root_id` 查询补齐显式 `LIMIT`，并优化 `ensureVisibleMeta()` 跳过已缓存条目凑批，修复超过 64 个目录或 120 篇文档时漏检正文与字数统计的问题。
- **正文变更与手动刷新元数据实时失效**：限制 `performSingleRefresh` 中的 `copyCachedMetaForUpdated` 仅对存在待合并自定义属性覆盖的文档生效，新增 `markDocMetaDirty` / `invalidateDocMeta` 在 `transactions` / `savedoc` / `databaseIndexCommit` 后精准刷新当前编辑文档缓存，并在手动刷新时全量重查元数据，解决清空文档正文后「目录文档」与旧字数不消失的问题。
- **验证基线**：`npm run check` 0 errors / 0 warnings；`npm run test` 2 个测试文件共 99 条全部通过；`npm run package` 构建并生成 `package.zip` 通过。

### v0.4.13（2026-12-22）
- **目录与交接文档整理**：删除工作区残留 `.workbuddy/`、废弃占位图标脚本 `folio/scripts/generate-icon.mjs` 与旧本地包 `folio/package.zip`；补全 `HANDOFF.md` 与根目录 `README.md` / `.gitignore`。
- **设置页确认 / 取消与回滚**：新增底部固定操作栏与未保存提示，接入 `beginSettingsEdit` / `commitSettingsEdit` / `cancelSettingsEdit` 与 `diffConfigChanges` 差量提交，关闭弹窗或点击取消自动还原配置。
- **手动将文件夹指定为普通文档**：新增 `forcedDocIds`（按思源唯一文档 ID 识别，重命名/移动不失效）；目录树右键新增「指定为普通文档」，文档右键对已指定项显示「恢复为文件夹识别」；设置页「常规」分页新增「文件夹与文档识别」卡片，支持搜索/浏览文件夹或粘贴 ID/链接添加，并展示与管理已指定记录。
- **验证基线**：`npm run check` 0 errors / 0 warnings；`npm run test` 2 个测试文件共 92 条全部通过；`npm run package` 构建打包通过。
