# Folio（书页）v0.4.13

## 简体中文

设置页新增底部固定的「确定 / 取消」操作栏，编辑期间即时预览但不落盘，点击「确定」仅提交变更差量，点击「取消」或直接关闭弹窗自动还原配置。

新增手动「将文件夹指定为普通文档」功能，按思源唯一文档 ID（`doc.id`）识别，重命名或移动后仍持续生效。支持在左侧目录树右键快捷指定或恢复，也可在设置页「常规 → 文件夹与文档识别」中搜索文件夹、浏览列表或粘贴文档 ID/链接添加，并查看与管理已指定记录。

## English

Added fixed Confirm / Cancel buttons to the Settings footer with live preview and automatic revert on Cancel or dialog close. Confirm commits only changed fields via diffing.

Added manual "Treat as Document" overrides matched by SiYuan's unique document ID (`doc.id`) so rules persist across renames and moves. Available from folder and document context menus, and manageable in Settings (General → Folder & Document Recognition) by searching folders, browsing the list, or pasting a document ID/link, with a full record list for restoration.
