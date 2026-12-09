# Folio（书页）v0.4.10 更新说明 / Release Notes

> 版本 v0.4.10 · 适用于思源笔记 3.0.0 及以上 · 安装包：`package.zip`

---

## 简体中文

### ✨ 新增功能

**1. 顶部工具栏图标大小 / 间距独立配置**
导航栏与列表栏各有一套独立设置，互不干扰：
- **图标大小**：12–24px，默认 16px；按钮框随图标同步放大，大图标不会被裁切。
- **图标间距**：0–12px，默认 5px。

设置位于各分页的「工具栏」分组，滑块带数值显示与恢复默认按钮。文件树节点图标、设置页按钮芯片与卡片悬浮操作保持原尺寸，不受影响。

**2. 工具栏高度随图标大小联动（并可手动指定）**
每栏新增独立的「工具栏高度」设置：默认「**自动**」时高度 = 图标大小 + 20px（默认 16px 图标对应原来的 36px，图标调到 24px 时自动变为 44px）；也可手动指定 0–64px 固定高度。即使手动设得偏小，也会保底 `图标 + 12px` 避免按钮被裁切；移动端保留 42px 触控下限并同样跟随图标变化。

### 🛠 优化与修复

- **导航栏目录箭头明显放大加粗**：展开 / 折叠箭头从 12px 提升到 **18px**，改为圆头描边线（`stroke-width: 2`）。导航页 4 处箭头（笔记本树、标签树、工作区、标签分区）统一生效；按钮框、子级缩进引导线与收藏夹层级同步放宽对齐，放大后不会错位。列表栏分组箭头保持原样。
- 新增的图标与高度配置均做合法值校验，旧配置缺失或越界时自动回退默认值。
- 中英文界面文案完整同步（各 304 键）。

### ✅ 验证

`svelte-check` 0 错误 0 警告 · Vitest 51/51 通过 · Vite 构建与 `package.zip` 打包成功。

### 📦 安装与升级

下载 `package.zip`，解压到思源工作空间 `data/plugins/folio/` 覆盖旧文件后在设置中重新启用插件；已保存的配置会保留，新增设置项自动使用默认值（图标 16px / 间距 5px / 高度「自动」）。本次升级不改变默认界面布局，仅在主动调整新设置后生效。

---

## English

### ✨ New

- **Independent toolbar icon size & gap per pane** — The navigation and list panes each get their own **Icon Size** (12–24px, default 16px) and **Icon Gap** (0–12px, default 5px) sliders in the Toolbar group. Button boxes scale with the glyph so large icons are never clipped. Tree node icons, settings chips and card hover actions keep their original size.
- **Toolbar height that follows the icon size** — Each pane also gets its own **Toolbar Height** setting. Auto (the default) resolves to icon size + 20px (16px → the original 36px bar; 24px → 44px); a manual 0–64px value overrides it. A CSS floor of icon + 12px prevents clipping, and mobile keeps its 42px touch target while still following the icon.

### 🛠 Improvements & Fixes

- **Larger, bolder navigation chevrons** — All four navigation chevrons (notebook tree, tag tree, workspace and tag section) grow from 12px to **18px** with a round-capped 2px stroke. The button box, indent guides and favorites indentation were widened in sync, so hierarchy alignment stays correct. List-pane group chevrons are unchanged.
- New icon and height settings are validated on load, with automatic fallback to defaults for missing or out-of-range values.
- Full zh_CN / en_US translation coverage (304 keys each).

### ✅ Verification

`svelte-check`: 0 errors / 0 warnings · Vitest: 51/51 passing · Vite build and `package.zip` packaging succeeded.

### 📦 Install / Upgrade

Download `package.zip` and extract it over `data/plugins/folio/` in your SiYuan workspace, then re-enable the plugin. Existing settings are preserved; new options use their defaults (16px icons / 5px gap / Auto height). This release does not change the default layout — the new settings only take effect when you adjust them.
