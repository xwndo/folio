# Folio（书页）v0.4.14

## 简体中文

新增「目录文档」列表展示：当目录自身文档包含正文数据（非空文本、图片、数据库或嵌入块等）时，自动在其下方文档列表顶部显示该目录自身并标注「目录文档」前缀，同时修复思源 `/api/query/sql` 默认 `LIMIT 64` 截断导致部分目录正文状态与字数统计遗漏的问题。

设置页「导航栏配置 → 目录树显示」新增「在目录树内显示主目录下的文档」开关（默认开启）：展开顶层笔记本（主目录）时，以文档图标样式展示其直属文档（支持右键菜单与同级拖拽排序），下级子目录保持仅展示子文件夹不变。

新增独立的文档选中作用域：修复左侧目录树（含收藏夹）切换目录后文档高亮不消失的双高亮问题；选中文档时，右侧列表栏仅展示该文档自身及其包含的子文档。

修复编辑或清空文档正文后元数据缓存未及时失效导致「目录文档」与字数统计滞留的问题，手动刷新时亦会完整重查元数据缓存。

## English

Added "Folder Doc" entries in the note list: whenever a folder's own document holds body content (non-empty text, images, attribute views, embeds, etc.), it now appears at the top of that folder's list with a "Folder Doc" prefix badge. Also added explicit `LIMIT` clauses to `GROUP BY root_id` SQL queries and uncached batching to prevent SiYuan's default 64-row SQL limit from truncating folder content detection and word counts.

Added a "Show Root Notebook Documents in Tree" toggle under Settings → Navigation → Tree Display (enabled by default): expanding a top-level notebook shows its direct documents with document icons, context menus, and drag-to-reorder, while nested subfolders remain folder-only.

Added a dedicated document selection scope: fixes dual-highlight bugs when switching between documents and folders in the navigation tree or favorites, and displays only the selected document (plus its subdocuments, if any) in the note list pane.

Fixed stale metadata caching after editing or clearing document content so "Folder Doc" entries and word counts update in real time, and ensured manual refresh clears and reloads metadata caches.
