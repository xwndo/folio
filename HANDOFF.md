# Folio（书页）插件交接文档

**当前版本**：`0.4.10`  
**插件 ID / 仓库名**：`folio`  
**展示名称**：英文 `Folio` / 中文 `书页`  
**技术栈**：Svelte 5 (Runes) + TypeScript + Vite 8 + Vitest 5  

---

## 一、核心架构与模块职责

```text
folio/
├── plugin.json                      # 思源插件元数据（name/version/displayName/readme）
├── package.json                     # npm 脚本与依赖（typescript 5.9.x 适配 svelte-check）
├── RELEASE_NOTES.md                 # 当前版本发布说明（中英双语），release.yml 用 body_path 写入 Release
├── vite.config.ts                   # CJS 库构建配置，external ["siyuan"]，产物输出到 dist/
├── vitest.config.ts                 # 独立单元测试配置（与 build.lib 解耦）
├── .github/workflows/release.yml    # 推送 v* Tag 自动校验、测试、打包并发布 package.zip + 正式更新说明
├── scripts/
│   ├── generate-icon.mjs            # 纯 Node 绘制 160x160 书本+导航箭头 PNG 图标
│   ├── link-plugin.mjs              # 将 dist/ 软链接到思源工作空间 data/plugins/folio
│   └── package-zip.mjs              # 将 dist/* 打包为 package.zip
├── public/i18n/                     # zh_CN.json / en_US.json
└── src/
    ├── index.ts                     # 插件入口：注册 Dock、命令、ws-main/protyle 监听与 openSetting
    ├── index.css                    # 基于思源 --b3-* 变量的主题自适应样式
    ├── api/siyuan.ts                # 内核 HTTP API（lsNotebooks、批量 SQL、CRUD、建本、导入、重建索引）
    ├── core/
    │   ├── types.ts                 # DocItem、FolderNode、NavigatorConfig、外观覆盖等类型
    │   ├── mapper.ts                # 纯函数：混合目录树、多级分组、日期分组、首图/字数解析、墓碑过滤
    │   ├── store.svelte.ts          # Svelte 5 Runes 响应式状态库（防抖同步、乐观更新、单目录外观覆盖）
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
    │   └── SettingsModal.svelte     # 六分页分组化设置界面（常规 / 外观 / 导航栏 / 列表栏 / 日历与工具 / 关于；分组标题 + 圆角卡片）
    └── tests/mapper.test.ts         # mapper 纯函数单元测试
```

---

## 二、关键技术决策与避坑记录

1. **混合目录映射（Hybrid Mapping）**：
   - 思源无独立空文件夹实体，约定「有子文档」或带有块属性 `custom-nn-folder="1"` 的文档在左栏显示为目录；选中目录时中栏顶部展示「目录文档正文」横幅以便编辑父文档自身正文。
2. **异步 SQLite 索引墓碑防回流**：
   - 思源 `/api/filetree/removeDoc` 立即删磁盘文件，但 SQLite `blocks` 表为后台异步队列更新。
   - `NavigatorStore` 使用 `deletedTombstones`（TTL 8000ms）+ `filterOutDeletedRows` 过滤未落库的旧索引，并监听 `ws-main` 中的 `removeDoc` / `databaseIndexCommit` 等事件完成增量与延迟对账刷新。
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

---

## 三、开发与发布命令

```bash
npm install                                      # 安装依赖
node scripts/generate-icon.mjs                   # 重绘 160x160 书本箭头 icon.png
npm run check                                    # svelte-check 类型与模板检查
npm run test                                     # Vitest 单元测试
npm run package                                  # 构建 dist/ 并生成 package.zip
npm run link -- --target "你的思源工作空间路径"    # 本地目录软链接调试
```

---

## 四、上架思源官方集市（Bazaar）前待办清单

1. **完善 `plugin.json` 作者信息**：将 `"author"` 与 `"url"` 修改为您的 GitHub 用户名和公开仓库地址 `https://github.com/<你的用户名>/folio`。
2. **补充 `preview.png`**：在思源桌面端截取一张 `1024×768`（≤ 512 KiB）的三分栏运行效果截图放到 `folio/preview.png`，并在 `vite.config.ts` 的 `viteStaticCopy.targets` 中加入 `{ src: "preview.png", dest: "./" }`。
3. **初始化 Git 仓库并推送**：
   ```bash
   git init -b main
   git add .
   git commit -m "feat: folio v0.3.0"
   git remote add origin https://github.com/<你的用户名>/folio.git
   git push -u origin main
   git tag v0.3.0
   git push origin v0.3.0
   ```
4. **向 `siyuan-note/bazaar` 提 PR**：详细流程见工作区根目录 [SIYUAN_BAZAAR_GUIDE.md](file:///d:/weproj/siyuan-plugins/docs/SIYUAN_BAZAAR_GUIDE.md)。

---

## 五、后续可扩展方向

- **虚拟滚动（Virtual List）**：当单笔记本平铺文档超过 3000 篇时，为中栏列表引入轻量虚拟滚动保持流畅。
- **属性视图 / Frontmatter 筛选**：支持按思源自定义块属性（如阅读状态、评分）分组或过滤。
- **快捷键自定义**：在设置界面增加键盘导航快捷键映射。
