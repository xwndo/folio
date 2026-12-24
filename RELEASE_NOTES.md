# Folio（书页）v0.4.15

## 简体中文

优化列表栏分组与子文件夹标题栏交互：将收起/展开箭头移至标题行最左侧，并在右侧新增「新建文档」按钮，可直接在该分组或子文件夹内快速新建文档。

修复新建普通文档时自动展开左侧导航栏文件夹的问题，保持导航栏原有折叠状态；确保顶层笔记本右键「新建文档」固定创建在笔记本根目录，并保留列表栏上方工具栏原有的默认新建位置。

新增多选批量删除文档（支持多选工具栏按钮与右键菜单）及 `Delete` 键删除（支持列表栏与左侧目录树），且均保留二次确认弹窗并自动去重已包含在父文档下的子文档。

新建笔记与文件夹的插入顺序现遵循思源自身「新建文档放置在顶部」配置（`fileTree.createDocAtTop`），自定义排序下准确插入同级顶部或底部，解决此前插在列表中间的问题。

## English

Improved note list group & subfolder headers: moved the collapse chevron to the far left and added a quick "New Note" button on the right to create documents directly inside that group or subfolder.

Stopped creating regular documents from automatically expanding folders in the left navigation tree, ensured top-level notebook context-menu "New Note" always targets the notebook root, and preserved the list toolbar's default creation behavior.

Added batch delete for multi-selected documents (selection toolbar & context menu) plus `Delete` key support in both the list pane and navigation tree, always keeping the confirmation dialog and deduplicating descendants covered by selected parent docs.

Respected SiYuan's own "Create documents at top" setting (`fileTree.createDocAtTop`) when inserting newly created notes and folders under custom sorting so they land cleanly at the top or bottom instead of in the middle.
