# Folio（书页）v0.4.8 更新说明 / Release Notes

> 版本 v0.4.8 · 适用于思源笔记 3.0.0 及以上 · 安装包：`package.zip`

---

## 简体中文

### ✨ 新增功能

**1. 导航栏模块显隐**
设置中可独立控制「快捷视图」整体及其中的「全部 / 置顶 / 最近 / 收藏」单项，以及「笔记本模块」「标签模块」的显示与隐藏，按自己的使用习惯精简导航栏。

**2. 拖拽排序与跨目录移动**
- 导航栏：笔记本可拖动调整顺序；文档可拖动同级排序，或拖入其他文件夹完成移动。
- 列表栏：文档卡片可拖动排序，也可跨文件夹移动，落点带有插入位置指示线。
- 排序结果通过思源原生 `reorderDocs` / `reorderNotebooks` 写入，并自动切换到「自定义」排序。

**3. 日历全面升级**
- 双视图：新增紧凑**周视图**（只显示一行日期），同时保留完整**月视图**，随时切换。
- 位置可选顶部或底部；置于底部时固定贴底，不随目录树滚动。
- 高亮收敛：只有**今天**使用强调色实心高亮，去掉选中日期与有笔记日期的背景色；有笔记日期仍以底部小圆点标记。
- 可选显示 **ISO 周号（W50）** 与 **季号（Q4）**，默认关闭。
- 日期数字改用等宽数字对齐，读数更整齐。

**4. 原生图标修改**
右键文档、文件夹或笔记本，选择「修改文档图标 / 修改笔记本图标」，直接呼出**思源原生图标面板**（Emoji、自定义上传、网络链接、动态图标、随机、移除）。写入与原生文件树相同的 `icon` 属性，插件内即时生效；自定义、网络与动态图片图标均可正常显示。旧版思源自动降级到原生文件树菜单。

**5. 外观设置：图标效果（可扩展）**
外观页改为思源原生的「分组标题 + 圆角卡片」样式，新增「图标」分组：
- **图标效果**：`思源原版（不修改）`（默认）与 `统一文件夹`（所有文件夹统一为同一个图标）。纯显示层覆盖，**不写回思源图标数据**，切回默认立即恢复。
- **文件夹图标样式**：线框 / 加粗线框 / 实心 / 圆角抽屉 / 层叠共 5 种，按钮内实时预览，结构已预留后续扩展。
- **显示文档图标**：控制列表栏文档行是否显示图标；开启「统一文件夹」效果时，文档行配套显示统一的线框文档图标，线宽跟随所选文件夹样式。

### 🛠 优化与修复

- **移动不再迟疑**：拖动文档到其他目录后，原位置立即消失（乐观更新），并防止思源 SQLite 索引延迟导致旧数据回流；失败自动回滚。
- **收藏夹层级对齐**：移除收藏夹行多余的展开箭头占位，与「置顶文档 / 最近修改」保持同一层级；整行点击 / 双击仍可展开。
- **定位文档图标**改回思源原版准星样式，并移除笔记本右键菜单中重复的「定位文档」项（工具栏按钮与常用工具配置中仍保留）。
- **图标尺寸与间距**：工具栏与文件树图标统一放大到原生 16px；工具按钮间距 2px → 5px，日历导航 2px → 4px；窄侧栏下按钮组可横向滚动，不再被裁切。
- **设置归类与文案**：「显示 / 隐藏搜索框」归入列表栏配置；「关于」页仓库链接改为 GitHub 图标 + 文字；右键「插件设置」更名为「书页设置」。
- 中英文界面文案完整同步。

### ✅ 验证

`svelte-check` 0 错误 0 警告 · Vitest 37/37 通过 · Vite 构建与 `package.zip` 打包成功。

### 📦 安装与升级

下载 `package.zip`，解压到思源工作空间 `data/plugins/folio/` 覆盖旧文件后在设置中重新启用插件；已保存的配置会保留，新增设置项自动使用默认值。

---

## English

### ✨ New

- **Module visibility** — Independently toggle the shortcuts section (plus All / Pinned / Recent / Favorites items), notebook section and tag tree.
- **Drag & reorder** — Reorder notebooks and tree docs, move docs between folders, and reorder / move list cards; results are persisted via SiYuan's native `reorderDocs` / `reorderNotebooks` and switch the list to Custom order.
- **Calendar** — New compact **week view** alongside the full **month view**; top or bottom placement with the bottom dock pinned outside the scrolling tree; **today only** gets the solid accent highlight while note dots remain; optional **ISO week numbers (W50)** and **quarter badges (Q4)**.
- **Native icon picker** — Right-click a doc, folder or notebook to open SiYuan's own emoji panel (emoji, uploaded, URL, dynamic, random, remove). Writes the same `icon` attribute as the built-in file tree and renders all icon kinds. Falls back to the native tree menu on older SiYuan versions.
- **Icon effects (Appearance → Icons)** — Grouped settings card with `SiYuan Original` (default, untouched) and `Uniform Folder` display-only effects; **5 folder styles** (outline, bold, solid, rounded, stacked) with live previews; and a **Show Document Icons** switch that also enables a matching outline document glyph in the uniform effect. No SiYuan icon data is ever modified.

### 🛠 Improvements & Fixes

- Moved documents disappear instantly with optimistic updates and protection against stale SQL index results; failures roll back automatically.
- Favorites shortcut now aligns with other shortcuts (same indentation / hierarchy) while keeping expand & collapse.
- "Reveal document" button restored to SiYuan's native crosshair glyph; duplicate context-menu entry removed.
- Toolbar / tree icons enlarged to 16px with wider spacing (2px → 5px) and horizontal scrolling fallback for narrow panes.
- Search bar toggle moved to the list settings tab; repository link now shows a GitHub icon; "Plugin Settings" renamed to "Folio Settings".
- Full zh_CN / en_US translation coverage.

### ✅ Verification

`svelte-check`: 0 errors / 0 warnings · Vitest: 37/37 passing · Vite build and `package.zip` packaging succeeded.

### 📦 Install / Upgrade

Download `package.zip` and extract it over `data/plugins/folio/` in your SiYuan workspace, then re-enable the plugin. Existing settings are preserved; new options use their defaults.
