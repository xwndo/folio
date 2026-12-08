<div align="center">

<img src="https://raw.githubusercontent.com/xwndo/folio/main/icon.png" alt="Folio Icon" width="96" height="96" />

# 书页（Folio）— 思源笔记三分栏文件树与文档导航插件

[![Release](https://img.shields.io/badge/version-v0.4.7-1a73e8?style=flat-square)](https://github.com/xwndo/folio/releases)
[![License](https://img.shields.io/badge/license-MIT-059669?style=flat-square)](./LICENSE)
[![SiYuan](https://img.shields.io/badge/SiYuan-%3E%3D%203.0.0-6366f1?style=flat-square)](https://b3log.org/siyuan/)

**[简体中文](./README_zh_CN.md)** | **[English](./README.md)**

> 将「左栏目录树 + 中栏多级文档列表 + 右栏思源原生多页签编辑器」融为一体的传统三分栏知识库浏览体验，并完整适配手机端丝滑跟手滑动手势。

<p>
  <img src="https://raw.githubusercontent.com/xwndo/folio/main/preview.png" alt="Folio 三分栏工作区预览" width="100%" />
</p>

</div>

---

## 灵感来源与致谢

**书页（Folio）** 的核心产品形态、三分栏工作流、多级子目录分组、单目录独立外观覆盖、彩虹配色、内置日历筛选器及移动端跟手滑动交互，灵感均源于并参考了优秀的 Obsidian 插件项目：

- **灵感与架构参考**：[johansan/notebook-navigator](https://github.com/johansan/notebook-navigator)

在此基础上，Folio 针对思源笔记「无独立物理空文件夹、父文档兼作目录节点、异步 SQLite 索引、原生 Protyle 多页签编辑器及移动端抽屉交互」进行了原生重构与深度适配。特此向原作者 Johan Sanneblad 致谢！

---

## 核心功能亮点

### 1. 左侧双栏停靠面板 + 原生主编辑区融合

- **左栏（目录导航树）**：
  - **动态工作空间根节点**：自动读取并展示当前思源工作空间目录名称及全库文档总数，支持一键折叠。
  - **快捷视图与定位**：内置「全部文档」「置顶文档」「最近修改」，顶栏常驻「定位当前文档」按钮与 `⇧⌘R` 快捷键，一键展开并高亮当前正在编辑的笔记所在路径。
  - **内置迷你月历**：顶栏一键开关月历筛选器，活跃日期以小圆点标注，点击日期直接过滤当天创建或修改的文档。
  - **彩虹配色与层级辅助**：支持图标着色或左侧色条两种彩虹模式区分顶层笔记本，支持目录缩进引导线、「直接子文档 · 后代总数」分离计数以及隐藏指定目录。
  - **笔记本与标签树**：支持自定义 / 名称 / 更新时间 / 数量排序，支持嵌套多级 `#父标签/子标签` 与「未打标签」视图。
- **中栏（文档列表与多级分组）**：
  - **多级子目录分组**：进入任意笔记本或父文档目录时，当前作用域的直属笔记自动归入顶部同名文件夹分组下，下方按层次展示子文件夹吸顶分组；支持随时切换按日期分组或平铺模式。
  - **排除笔记本同名顶层占位文档**：默认隐藏位于笔记本根目录、与笔记本同名且无子文档的纯文件夹占位笔记（可在设置中关闭）。
  - **信息丰富的笔记卡片**：支持「标准卡片 / 紧凑单行」双密度、标题行数（1~3 行）、字数 / 词数内联统计、正文两行摘要（可跳过标题和代码块）、首图缩略图、待办完成进度徽章及悬停快捷操作（置顶、右侧分屏打开、目录定位）。
  - **单目录独立外观覆盖**：通过中栏外观菜单为指定笔记本或子目录单独设置紧凑/标准模式、标题行数与计数单位，并支持一键重置。
- **右栏（思源原生编辑器）**：
  - 桌面端使用 `openTab` 打开文档（支持 `Ctrl/Cmd + 点击` 右侧分屏），移动端自动切换 `openMobileFileById`，完整保留思源大纲、反向链接、块引用与插件生态。

---

## 个性化设置与便捷菜单

<p align="center">
  <img src="https://raw.githubusercontent.com/xwndo/folio/main/docs/images/settings-and-menus.png" alt="外观菜单、内置月历与四分页设置面板" width="100%" />
</p>

| 设置分页 | 核心可配置项 |
| :--- | :--- |
| **常规与布局** | 左右分栏 / 上下分栏排列方向、单栏切换像素阈值、删除文档前二次确认 |
| **导航栏外观** | 快捷视图开关、标签树与未打标签开关、彩虹配色模式、缩进引导线、直接与总数分离计数、行高（`24~36px`）、字体大小（`11~16px`）与行距（`1.1~1.8` 倍）调节、双栏背景融合方式 |
| **列表与分组** | 列表显示密度、字体大小（`11~16px`）与行距（`1.1~1.8` 倍）调节、文件夹与文档层级缩进（`0~32px`）与引导线开关、中栏分组方式（多级子目录 / 日期 / 不分组）、滚动吸顶分组标题、目录文档正文入口、排除笔记本同名顶层文档、卡片悬停快捷操作、待办进度 |
| **卡片与外观** | 标题与摘要行数（1~3 行）、摘要过滤规则、首图缩略图开关及尺寸（`48 / 64 / 80px`）、文本计数模式（字 / 词 / 关）、界面缩放（`85%~115%`）、自定义强调色与一键恢复默认 |

---

## 移动端与窄屏触控优化

<p align="center">
  <img src="https://raw.githubusercontent.com/xwndo/folio/main/docs/images/mobile-swipe.png" alt="手机端跟手滑动切换展示" width="100%" />
</p>

- **GPU 实时跟手双向滑动**：单栏模式下常驻挂载双栏容器并使用 `translate3d` 合成层动画，在笔记列表右滑可实时跟手返回目录树，在目录树左滑可实时跟手进入笔记列表，完整保留各自滚动位置。
- **角度锁定与甩动判定**：横向位移超过阈值（`22%` 宽度）或快速轻扫即可自动切页，否则顺滑回弹；竖向滑动与输入框交互自动放行不冲突。
- **移动端原生适配**：手机宽屏（`< 600px`）自动进入单栏、放大行高与按钮点击热区、设置弹窗响应式适配为顶部横向标签栏。

---

## 混合映射说明（Hybrid Mapping）

思源笔记以文档树为骨架，没有独立的“空文件夹”概念。Folio 采用混合映射机制适配这一特点：

| 文档特征 | Folio 中的表现 |
| :--- | :--- |
| **包含任意子文档的文档** | 自动升级为左栏与中栏中的目录节点，若该父文档自身包含正文，中栏顶部与分组标题悬停处均提供直接打开正文入口 |
| **带有 `custom-nn-folder="1"` 的空文档** | 在无子文档时仍显示为目录节点，方便先建目录结构再归档笔记；通过左栏右键菜单即可一键标记或取消 |
| **拖拽与思源原生菜单** | 支持从列表中拖拽笔记到左栏目录或中栏分组标题移动归档，右键「思源原生菜单...」可直接呼出图标、属性、导出等原生功能 |

---

## 安装与使用

### 方式一：思源集市安装（审核合入后）

打开思源笔记「设置 → 集市 → 插件」，搜索 **Folio** 或 **书页** 安装并启用，建议通过左栏停靠面板或快捷键 `⌥⌘N` 打开。

### 方式二：手动安装 GitHub Release

1. 前往 [Releases 页面](https://github.com/xwndo/folio/releases) 下载最新版本的 `package.zip`。
2. 解压至思源工作空间的 `data/plugins/folio/` 目录，重启思源或在插件管理中启用。

---

## 本地开发与构建

```bash
# 克隆仓库并安装依赖
git clone https://github.com/xwndo/folio.git
cd folio
npm install

# 类型与模板检查、单元测试、打包生成 dist/ 与 package.zip
npm run check
npm run test
npm run package
```

将本地构建目录链接至思源工作空间进行热调试：

```bash
npm run link -- --target "D:/path/to/SiYuan/workspace"
```

---

## 开源协议与致谢

- 本项目基于 [MIT License](./LICENSE) 开源。
- 再次感谢 [johansan/notebook-navigator](https://github.com/johansan/notebook-navigator) 为本项目提供的三分栏导航、多级分组、外观覆盖与手势交互设计灵感，以及 [siyuan-note/siyuan](https://github.com/siyuan-note/siyuan) 提供的开放插件 SDK。
