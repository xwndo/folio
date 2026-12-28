<div align="center">

<img src="https://raw.githubusercontent.com/xwndo/folio/main/icon.png" alt="Folio Icon" width="96" height="96" />

# Folio (书页) — 3-Pane Folder & Note Navigator for SiYuan Note

[![Release](https://img.shields.io/badge/version-v1.0.0-1a73e8?style=flat-square)](https://github.com/xwndo/folio/releases)
[![License](https://img.shields.io/badge/license-MIT-059669?style=flat-square)](./LICENSE)
[![SiYuan](https://img.shields.io/badge/SiYuan-%3E%3D%203.0.0-6366f1?style=flat-square)](https://b3log.org/siyuan/)

**[English](./README_en.md)** | **[简体中文](./README.md)**

> A traditional 3-pane workspace navigator ("Folders + Grouped Note Cards + SiYuan Native Multi-Tab Editor") built with Svelte 5, featuring mobile GPU-accelerated swipe transitions.

<p>
  <img src="https://raw.githubusercontent.com/xwndo/folio/main/preview.png" alt="Folio 3-Pane Showcase" width="100%" />
</p>

</div>

---

## Inspiration & Credits

**Folio** is deeply inspired by and references the design, UX architecture, multi-level folder grouping, per-folder appearance overrides, rainbow styling, mini calendar filter, and mobile single-pane swipe navigation of:

- **[johansan/notebook-navigator](https://github.com/johansan/notebook-navigator)** (Notebook Navigator for Obsidian)

While inspired by Notebook Navigator, Folio is built natively for SiYuan Note's block-and-document model (hybrid parent-doc folder mapping, asynchronous SQLite tombstone filtering, native Protyle tabs, and `openMobileFileById` mobile navigation). Special thanks to Johan Sanneblad for creating Notebook Navigator.

---

## Key Features

### 1. Dual-Pane Left Dock + Native SiYuan Editor

- **Navigation Pane (Left Column)**:
  - **Dynamic Workspace Root**: Automatically extracts and displays your active SiYuan workspace folder name alongside total workspace document count.
  - **Shortcuts & Active Reveal**: Built-in `All Notes`, `Pinned`, and `Recent` shortcuts, plus a permanent toolbar **Reveal Active Document** button (`⇧⌘R`) to locate and expand the currently open note immediately.
  - **Mini Calendar Filter**: Toggleable calendar with a compact week view (single row of dates) and a full month view; highlights dates with created/updated notes for single-click date filtering. The calendar is pinned outside the scrolling tree, at either the top or bottom of the navigation pane.
  - **Rainbow Colors & Indent Guides**: Optional rainbow coloring (icon or left bar) across top-level notebooks, indent guide lines, `direct · total` split counts, hidden folders toggle, and natural/updated/count sorting.
  - **Native Document Icons**: Right-click any doc, folder or notebook and pick **Change Document Icon** / **Change Notebook Icon** to open SiYuan's own icon picker (emoji, uploaded custom icons, network URLs, dynamic icons, random and remove). It writes the same `icon` attribute as the built-in file tree, updates Folio instantly, and renders custom/network/dynamic image icons too.
  - **Hierarchical Tags**: Nested `#parent/child` tag browser and `Untagged` shortcut.
- **Note List Pane (Middle Column)**:
  - **Multi-Level Subfolder Grouping**: Entering a notebook or parent folder groups direct notes into a matching collapsible header at the top followed by nested subfolder groups with sticky headers; switch anytime to Date grouping or Flat list.
  - **Hide Notebook Root Placeholder Doc**: Automatically excludes top-level leaf notes whose title matches their notebook name (`hideNotebookRootDoc`, enabled by default and toggleable in Settings).
  - **Rich Note Cards**: Standard vs. Compact density modes, 1–3 title rows, inline word/character counts, 2-line excerpts (with heading/code filtering), feature image thumbnails, task progress badges, and hover quick actions (pin, split right, reveal).
  - **Per-Folder Appearance Overrides**: Customize list density, title rows, text count mode, or grouping directly from the middle toolbar's Appearance menu and reset per folder or across subfolders.
- **Native Editor Pane (Right Column)**:
  - Opens notes via `openTab` on desktop (`Ctrl/Cmd + click` for split right) and `openMobileFileById` on mobile, preserving outline, backlinks, and native SiYuan workflows.

---

## Settings Modal, Appearance Menu & Calendar

<p align="center">
  <img src="https://raw.githubusercontent.com/xwndo/folio/main/docs/images/settings-and-menus.png" alt="Folio Settings, Appearance Submenus, and Mini Calendar" width="100%" />
</p>

| Settings Tab | Configurable Options |
| :--- | :--- |
| **General & Layout** | Horizontal/Vertical split orientation, single-pane narrow breakpoint, delete confirmation prompt |
| **Module Visibility** | Independently toggle shortcuts section and its All / Pinned / Recent / Favorites items, notebook section, and tag tree section |
| **Drag & Reorder** | Drag notebooks to reorder, drag tree docs to reorder among siblings or move into folders; drag list cards to reorder or move across folders |
| **Top Toolbars** | Independent **Icon Size** (`12–24px`, default 16px) and **Icon Gap** (`0–12px`, default 5px) for each pane, plus a per-pane **Toolbar Height** (Auto = icon size + 20px, or a fixed `0–64px` value); larger 18px navigation chevrons with aligned indent guides |
| **Navigation Appearance** | Grouped **Appearance** card: indent guides, tree indent (`10–22px`), row height (`20–40px`) with optional **scale text with row height**, base font size (`11–16px`) & line spacing (`1.1–1.8x`); a separate **Tree Display** card for rainbow modes and counts; background merge style |
| **List & Grouping** | Dedicated **List View** group with **Compact (default) / Cards** views, compact item height (`20–40px`) with optional **scale text with height**, font size (`11–16px`), folder/note hierarchy indent (`0–32px`) with guide toggle, note grouping (`folder` / `date` / `none`), sticky headers, folder note banner, exclude notebook root placeholder doc, hover quick actions, task progress |
| **Cards & Appearance** | Title & preview row limits (1–3), preview heading/code skip, feature image toggle & size (`48 / 64 / 80px`), character/word stats, UI scale (`85%–115%`), custom accent color, reset defaults |
| **Icons (Appearance tab)** | Display-only icon effects (`SiYuan Original` / `Uniform Folder` / `Distinct Root Folder`, which gives root notebooks their own style), 5 folder styles with live preview, show/hide document icons in the list pane; original SiYuan icon data is never modified |
| **Calendar & Tools** | Week or full-month view, top/bottom dock position, today-only highlight, optional ISO week numbers & quarter badges, toolbar button visibility |

---

## Release Notes

- **v1.0.0** — Major release: fixed context and toolbar menus staying open after click; enabled dragging docs/subfolders into sibling or cross-level folders and other notebooks with hover auto-expand and cycle protection; added "Move to…" / "Copy to…" menus and a dual-mode transfer picker; polished mobile UX with bottom sheet menus, `⋯` action buttons, and enlarged touch targets.
- **v0.4.16** — Remove the duplicate top "Folder Note" banner and its obsolete setting/menu entries, keeping only the unified in-list "Folder Doc" card.
- **v0.4.15** — Move list group collapse chevrons to the left and add a direct "New Note" button on group/subfolder headers; stop regular note creation from expanding left navigation folders; add multi-select batch delete and `Delete` key support with confirmation dialogs; lock top-level notebook context-menu note creation to notebook root; respect SiYuan's `createDocAtTop` setting for top/bottom insertion under custom sort.
- **v0.4.14** — Display non-empty folder documents at the top of their note list with a "Folder Doc" prefix; add a Settings toggle (default on) to show top-level notebook direct documents as document rows in the folder tree without changing subfolders; introduce a dedicated document selection scope fixing dual-highlight bugs and showing only the selected document and its subdocuments in the list pane; fix SiYuan's default 64-row SQL limit truncating grouped metadata queries and stale metadata caching after editing/clearing content or manual refresh.
- **v0.4.13** — Added Confirm / Cancel footer buttons with automatic revert on cancel or close in Settings; added manual "Treat as Document" overrides matched by SiYuan's unique document ID (available from folder context menus and managed with records in Settings).
- **v0.4.12** — Fixed folder drops and batch sorting, saved notebook order and settings, and reloaded preferences after sync or on return to the foreground. Hardened drag path handling and escaped dialog text.
- **v0.4.11** — Instant folder creation; Ctrl/Cmd + Shift multi-select with batch reorder / move and a folder picker; Ctrl/Cmd + right-click for SiYuan's native menu; fixes documents and folders flickering or disappearing after a move.
- **v0.4.10** — Independent toolbar icon size / gap settings for each pane, a per-pane toolbar height that follows the icon size in Auto mode (or a fixed value), and larger, bolder navigation chevrons with aligned indent guides.
- **v0.4.9** — All settings pages regrouped into titled cards; a third icon effect (distinct root folder style); Compact as the default view with a compact item height slider and optional text scaling; a Notebook Navigator-style navigation **Appearance** group with row-height-linked text scaling; compact/card naming and menu hierarchy cleanup.
- **v0.4.8** — Module visibility toggles, drag-to-reorder / move, calendar week + month views with today-only highlight & week/quarter numbers, SiYuan's native icon picker, grouped icon effects with 5 folder styles & a document icon switch, instant document moves, and UI polish.
- Full changelog: [v1.0.0 Release](https://github.com/xwndo/folio/releases/tag/v1.0.0) · [RELEASE_NOTES.md](./RELEASE_NOTES.md) · [All releases](https://github.com/xwndo/folio/releases)

---

## Mobile & Narrow-Pane Swipe Navigation

<p align="center">
  <img src="https://raw.githubusercontent.com/xwndo/folio/main/docs/images/mobile-swipe.png" alt="Folio Mobile Real-Time Swipe Transitions" width="100%" />
</p>

- **Finger-Following GPU Transitions**: Keeps both panes mounted in a single-pane CSS Grid using `translate3d` and `opacity` with a `260ms cubic-bezier(0.22, 1, 0.36, 1)` spring release, preserving scroll position across switches.
- **Directional Gesture Locking**: Swipe right on the note list to glide back to folders; swipe left on folders to advance to notes; smart axis-locking yields cleanly to vertical scrolling and text inputs.
- **Mobile Ergonomics**: Smartphones (`< 600px`) automatically enter single-pane mode with enlarged touch targets, responsive top-tabbed settings dialog, and native `openMobileFileById` document opening.

---

## Installation

### SiYuan Community Bazaar (Once Approved)

Open **Settings → Marketplace → Plugins** inside SiYuan Note, search for **Folio** (or **书页**), and click **Install**. Toggle the dock via the sidebar book-with-arrow icon or `⌥⌘N`.

### Manual Installation from GitHub Releases

1. Download `package.zip` from the [GitHub Releases](https://github.com/xwndo/folio/releases) page.
2. Extract its contents into `<SiYuan Workspace>/data/plugins/folio/` and restart SiYuan Note.

---

## Syncing settings and folder order

Folio saves settings and manual notebook and document order in `data/storage/petal/folio/config.json`. Install the same version on both devices and sync the same SiYuan workspace, including this file.

After dragging folders on desktop, finish syncing there first, then sync on mobile. Folio reloads settings after sync and when the app returns to the foreground. Use Custom sorting for manual order. Narrow screens still use a single pane.

If both devices edit settings offline, SiYuan may keep just one copy. Sync before switching devices.

## Development

```bash
git clone https://github.com/xwndo/folio.git
cd folio
npm install

npm run check    # svelte-check type and template validation
npm run test     # Vitest unit tests
npm run package  # Build dist/ and package.zip
```

To symlink `dist/` into a local SiYuan workspace for live debugging:

```bash
npm run link -- --target "D:/path/to/SiYuan/workspace"
```

---

## License & Acknowledgments

- Licensed under the [MIT License](./LICENSE).
- Thanks again to [johansan/notebook-navigator](https://github.com/johansan/notebook-navigator) for inspiring the 3-pane navigation architecture, folder grouping, appearance controls, and mobile swipe interaction, and to [siyuan-note/siyuan](https://github.com/siyuan-note/siyuan) for the extensible plugin SDK.
