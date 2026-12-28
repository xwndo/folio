# Folio（书页）v1.0.0

## 简体中文

- **右键菜单自动关闭**：统一包裹右键菜单及工具栏菜单的全部点击回调，执行操作前显式关闭菜单，修复点击「指定为普通文档」「恢复为文件夹识别」等选项后菜单停留在界面上的问题。
- **目录导航跨目录 / 跨笔记本拖拽移动**：支持将文档与子文件夹直接拖入同级或跨级文件夹以及其他笔记本（上下 25% 区域排序、中间 50% 区域移入），支持拖入折叠目录时悬停 600ms 自动展开，拦截循环依赖并修复跨笔记本选区同步、兜底路径拼接与直属文档排序问题。
- **右键复制 / 移动与双模式弹窗**：右键菜单与列表多选工具栏新增「移动到…」「复制到…」，将目标选择弹窗升级为移动/复制双模式，实时标记「当前位置」与「不可移入」目标，复制模式支持一键复制到当前目录；含子文档的目录优先使用 `duplicateDocTree` 并保留递归复制回退逻辑。
- **手机端体验优化**：移动端统一采用思源原生底部弹层菜单，隐藏桌面端分屏打开与快捷键提示；在目录行、直属文档行、收藏夹子行、分组标题栏和笔记卡片增加 `⋯` 快捷按钮并防止长按误选文字；目标选择弹窗在移动端取消打开时自动聚焦搜索框并放大触控热区。

## English

- **Auto-closing menus**: Wrapped all context menu and toolbar menu item callbacks (including submenus) to call `menu.close()` before running actions and prevent truthy return values from keeping menus open (fixing "Treat as Document" / "Restore as Folder" and similar actions).
- **Drag into folders & across notebooks**: Enabled dropping documents and subfolders directly into sibling or cross-level folders and other notebooks in the navigation tree (top/bottom 25% to reorder, middle 50% to move into), with 600ms hover auto-expand for collapsed targets, cycle protection, and fixes for cross-notebook selection validation, fallback child paths, and notebook direct-doc custom ordering.
- **Move & copy menus with dual-mode picker**: Added "Move to…" and "Copy to…" entries in context menus and the multi-select bar with a dual-mode folder picker that flags current/blocked targets and offers one-tap "Duplicate in current folder" in copy mode; folder copies prefer `duplicateDocTree` with a recursive fallback.
- **Mobile UX improvements**: Switched mobile menus to SiYuan's native bottom sheet (`menu.fullscreen("bottom")`), hid split-right and desktop shortcuts on mobile, added `⋯` action buttons across tree rows, favorites, group headers, and note cards with long-press selection suppression, disabled search auto-focus on mobile picker open, and enlarged touch targets.
