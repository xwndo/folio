# Folio（书页）v0.4.11 更新说明 / Release Notes

> 版本 v0.4.11 · 适用于思源笔记 3.0.0 及以上 · 安装包：`package.zip`

---

## 简体中文

### ✨ 新增功能

**1. 列表多选与批量操作**
- **Ctrl / Cmd + 点击**逐个加减选中，**Shift + 点击**按当前可见顺序连续区域多选，**Esc** 取消选择；多选操作条显示已选数量，并提供「全选」「取消选择」。
- 选中多张卡片后，任意拖拽其中一张即可**整批拖动**：拖到另一张卡片上批量排序，拖到目录节点上批量跨文件夹移动。
- 新增「**移动到文件夹…**」：弹出带层级树与搜索的文件夹选择器，一次把选中文档整体搬走；移动成功给出数量提示并清空选择。
- 单选行为完全不变；批量移动会过滤掉目标自身、父子关系与非文档项，避免非法落点。

**2. Ctrl / Cmd + 右键调出思源原版菜单**
- **直接右键**仍显示 Folio 自己的菜单；**按住 Ctrl（macOS 为 Cmd）右键**则直接交给思源原生文档树菜单，可用思源自带的移动、删除、导出等操作。
- 原生菜单会把当前多选集合一起传入，因此多选中任意文档右键即可对整批执行原生操作。
- Folio 菜单中原有的「思源原生菜单…」项保留，并标注快捷键 `Ctrl + 右键`。
- 原 Ctrl + 左键分屏让位给多选，分屏改为 **Alt + 点击**。

**3. 新建文件夹即时完成**
- `createDocWithMd` 一返回就插入乐观行、立即选中并展开父目录，可马上继续操作；文件夹标记写入与索引对账转到后台执行，不再等待串行刷新。
- 新增的乐观创建行会一直保留到内核 SQL 真正索引到该文档才移除，杜绝"先出现又闪没"的空窗。
- 工具栏与右键菜单中的「新建文件夹文档」统一更名为「**新建文件夹**」（English: `New Folder`）。

### 🛠 优化与修复

- **修复移动文档 / 文件夹后「突然消失、刷新才出现、反复横跳」**：该问题由多处状态竞争叠加造成 —— 已提交到服务器的待移动项在对账时被跳过而未补回行、`removeDoc` 的 WebSocket 墓碑误伤正在移动的子树、子文档按新路径重建时拼接错误、以及密集事件把刷新定时器不断后推导致对账饿死。本版统一为：
  - `reconcilePendingMoves` 统一对账：待移动项剥离后，已落库的服务器行与乐观行都会补回；
  - `buildOptimisticMoveRows` 按相对路径重建**整棵子树**，移动文件夹时子文档不再错位；
  - `recentMoveIds` 保护期让近期移动过的 id 免疫 `removeDoc` 误判；
  - `refreshDeadline` 保留最早的刷新截止时间，事件风暴下也能按时完成对账。
- 新增纯函数 `resolveDocSelection` / `filterBatchMoveIds` / `shouldOpenNativeContextMenu` / `mergePendingCreates` 等，把多选、批量落点判定与状态合并逻辑集中到可测试层。
- 单元测试从 51 项扩充到 **80 项**，覆盖缩放、工具栏高度、多选、原生菜单、乐观创建、批量过滤与移动对账回归。
- 中英文界面文案完整同步（各 **316 键**）。

### ✅ 验证

`svelte-check` 0 错误 0 警告 · Vitest 80/80 通过 · Vite 构建与 `package.zip` 打包成功 · zh_CN / en_US 各 316 键一致。

### 📦 安装与升级

下载 `package.zip`，解压到思源工作空间 `data/plugins/folio/` 覆盖旧文件后在设置中重新启用插件；已保存的配置会完整保留。本次升级不改动任何设置项默认值与现有布局，仅新增交互能力：不按修饰键时的一切行为与 v0.4.10 完全一致。

---

## English

### ✨ New

- **Multi-select & batch actions in the list pane** — **Ctrl / Cmd + click** toggles individual docs, **Shift + click** selects a range, **Esc** clears the selection. A selection bar shows the count with **Select all** / **Clear selection**. Drag any selected card to carry the whole batch: drop on another card to batch-reorder, or on a folder node to batch-move. A new **"Move to folder…"** picker (hierarchical tree + search) relocates all selected docs at once and reports how many moved. Single-selection behaviour is unchanged, and invalid drop targets (the target itself, ancestors, non-docs) are filtered out.
- **Ctrl / Cmd + right-click for SiYuan's native menu** — A plain right-click still opens Folio's own menu; holding **Ctrl** (or **Cmd** on macOS) hands straight over to SiYuan's native document-tree menu for its native move / delete / export actions. The full multi-selection is passed through, so a native action applies to every selected doc. The existing "SiYuan Native Menu…" entry stays and now shows the `Ctrl + Right-click` shortcut. The old Ctrl + click split-view gesture yields to multi-select and moves to **Alt + click**.
- **Instant folder creation** — As soon as `createDocWithMd` resolves, an optimistic row is inserted, selected and its parent expanded; folder attributes and index reconciliation run in the background instead of blocking on a serial refresh. The optimistic row persists until the kernel SQL actually indexes the new doc, so a freshly created folder never blinks out. "New Folder Note" is renamed to **"New Folder"** in both the toolbar and context menus.

### 🛠 Improvements & Fixes

- **Fixed documents / folders flickering or vanishing after a move** — Four races compounded the bug: committed pending moves were skipped during reconciliation without re-adding their rows, WebSocket `removeDoc` tombstones hit documents inside a moving subtree, child paths were rebuilt incorrectly, and bursts of events kept postponing the refresh timer until reconciliation starved. This release introduces `reconcilePendingMoves` (server rows and optimistic rows are always restored), `buildOptimisticMoveRows` (rebuilds the **whole subtree** by relative paths), a `recentMoveIds` protection window against `removeDoc` tombstones, and a `refreshDeadline` that keeps the earliest pending refresh so event storms cannot starve it.
- Selection, batch-target filtering and state merging are now pure, testable functions (`resolveDocSelection`, `filterBatchMoveIds`, `shouldOpenNativeContextMenu`, `mergePendingCreates`, …).
- The unit suite grows from 51 to **80 tests**, covering scaling, toolbar height, selection, native menus, optimistic creation, batch filtering and move-reconciliation regressions.
- Full zh_CN / en_US translation coverage (**316 keys each**).

### ✅ Verification

`svelte-check`: 0 errors / 0 warnings · Vitest: 80/80 passing · Vite build and `package.zip` packaging succeeded · 316 keys matched in both locales.

### 📦 Install / Upgrade

Download `package.zip` and extract it over `data/plugins/folio/` in your SiYuan workspace, then re-enable the plugin. Existing settings are preserved. No default value or existing layout changes — without modifier keys, everything behaves exactly as in v0.4.10.
