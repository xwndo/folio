# Folio（书页）v0.4.9 更新说明 / Release Notes

> 版本 v0.4.9 · 适用于思源笔记 3.0.0 及以上 · 安装包：`package.zip`

---

## 简体中文

### ✨ 新增功能

**1. 设置面板全页分组化**
「书页设置」的 6 个分页全部改为「加粗分组标题 + 圆角卡片」结构，共 14 个分组、60 个设置行：常规（布局 / 行为）、外观（图标 / 界面）、导航栏（工具栏 / 模块显示 / 外观 / 目录树显示）、列表栏（工具栏 / 排版与缩进 / 列表视图 / 列表分组 / 卡片内容）、日历与工具、关于。同类设置聚在一起，父子级关系一目了然。

**2. 图标效果新增「主文件夹区分」**
在「思源原版（不修改）」「统一文件夹」之外新增第三款效果：顶层笔记本（主文件夹）可单独指定一种文件夹图标样式，下层子文件夹沿用另一种样式；两者共用线框 / 加粗线框 / 实心 / 圆角抽屉 / 层叠 5 种样式，按钮内实时预览。仍是纯显示层效果，不写回思源图标数据。

**3. 紧凑视图改造（参考 Notebook Navigator）**
- **紧凑**成为默认列表视图；「标准卡片 / 紧凑单行」更名为「**紧凑 / 卡片**」，且紧凑在前、卡片在后；工具栏外观菜单补充分组标题与子项缩进层级。
- 新增独立「列表视图」分组：默认视图下拉，其下两个子设置——**精简项目高度**（20–40px，默认 28px，桌面与移动端生效，带数值显示与恢复默认）与**随精简高度缩放文本**开关。
- 移除旧的「列表行距」设置；紧凑卡片改为固定高度、垂直居中、标题强制单行。

**4. 导航栏外观按原版思路重做**
- 原「目录树外观」拆为「**外观**」（显示缩进参考线、树形缩进、行高、**随行高调整文字大小**、基础字号、行距）与「**目录树显示**」（彩虹配色、文档计数、区分计数）。
- 滑块统一为「数值 + 滑块 + 恢复默认圆钮」，与列表栏配置规划一致；行高范围由 24–36px 扩展到 **20–40px**。
- 新增「**随行高调整文字大小**」：降低行高时导航文字同步缩小，增大行高时略微放大（≤24px −1、≤22px −2、≥32px +1、≥36px +2，限制在 10–18px）；「导航栏字体大小」作为基础字号。缩放算法与列表栏紧凑高度共用。

### 🛠 优化与修复

- 导航行 `min-height` 的文字兜底由「字号 × 行距 + 6px」收窄到「+ 2px」，缩小行高时行高才真正生效；移动端 36px 触控保底不变。
- 设置项新增合法值校验（导航行高、树形缩进、两项文字缩放开关），旧配置缺失或越界时自动回退默认值。
- 中英文界面文案完整同步（各 294 键）。

### ✅ 验证

`svelte-check` 0 错误 0 警告 · Vitest 46/46 通过 · Vite 构建与 `package.zip` 打包成功。

### 📦 安装与升级

下载 `package.zip`，解压到思源工作空间 `data/plugins/folio/` 覆盖旧文件后在设置中重新启用插件；已保存的配置会保留，新增设置项自动使用默认值。升级请注意：**列表行距设置已移除**，紧凑视图现为默认；如需卡片视图，可在列表栏「列表视图」或工具栏外观菜单中切换。

---

## English

### ✨ New

- **Grouped settings everywhere** — All six settings tabs now use titled, rounded cards: 14 groups / 60 rows across General, Appearance, Navigation, List, Calendar & Tools, and About.
- **Third icon effect: Distinct Root Folder** — Root notebooks can use their own folder icon style while subfolders keep another; both share the 5 live-preview styles. Display-only, SiYuan icon data is never modified.
- **Notebook Navigator-style compact view** — **Compact is now the default**; "Standard Cards / Compact Single Line" renamed to **Compact / Cards** (compact first), with grouped headings and indented children in the appearance menu. A new **List View** group adds a **Compact Item Height** slider (20–40px, default 28px, with value + reset) and a **Scale Text with Compact Height** toggle. The old list line-spacing setting is removed; compact cards now use a fixed, vertically centered height.
- **Navigation Appearance group** — Split into **Appearance** (indent guides, tree indent, row height, **Scale Text with Row Height**, base font size, line spacing) and **Tree Display** (rainbow accents, counts). Sliders show their value and a reset button. Row height range widened to **20–40px**; the new toggle scales navigation text down for shorter rows and up for taller rows (≤24px −1, ≤22px −2, ≥32px +1, ≥36px +2, clamped 10–18px) using the same steps as compact list rows.

### 🛠 Improvements & Fixes

- Navigation row `min-height` fallback narrowed from `font × line-height + 6px` to `+ 2px`, so lowering row height actually compresses rows; the 36px mobile touch floor is unchanged.
- Config values are validated on load (row height, tree indent, both text-scaling toggles), with automatic fallback to defaults.
- Full zh_CN / en_US translation coverage (294 keys each).

### ✅ Verification

`svelte-check`: 0 errors / 0 warnings · Vitest: 46/46 passing · Vite build and `package.zip` packaging succeeded.

### 📦 Install / Upgrade

Download `package.zip` and extract it over `data/plugins/folio/` in your SiYuan workspace, then re-enable the plugin. Existing settings are preserved; new options use their defaults. Note: the list line-spacing setting was removed and **Compact is now the default view** — switch to Cards in List View settings or the toolbar appearance menu if you prefer cards.
