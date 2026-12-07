# Folio (书页) for SiYuan Note

**Folio** is a traditional 3-pane folder & note navigator plugin for [SiYuan Note](https://b3log.org/siyuan/), inspired by [johansan/notebook-navigator](https://github.com/johansan/notebook-navigator) and hosted at [xwndo/folio](https://github.com/xwndo/folio).

## Features

- **Left + Middle Dual-Pane Dock (`LeftTop`)**:
  - **Navigation Pane**: Dynamic workspace root header, Shortcuts (All Notes, Pinned, Recent), Mini Calendar filter, Notebooks & Hybrid Folder Tree with rainbow color options & indent guides, and hierarchical Tag browser.
  - **Note List Pane**: Search bar, Folder Note banner, **multi-level subfolder grouping** (including top current-scope group), Date grouping or flat mode, preview cards (excerpt, feature image thumbnail, task progress, character/word count), per-folder appearance overrides, and sorting.
- **Right Pane (Native Editor)**: Opens documents directly in SiYuan's native multi-tab editor (`openTab` on desktop, `openMobileFileById` on mobile), preserving outline, backlinks, and split panes.
- **Hybrid Folder Mapping**: Any document with sub-documents acts as a folder automatically, and empty documents can be explicitly marked as folders (`custom-nn-folder="1"`). Option to hide notebook root placeholder documents (`hideNotebookRootDoc`).
- **4-Tab Settings Modal**: Configure layout, navigation appearance, list grouping, and card density/UI scale cleanly.
- **Mobile Touch & Swipe Optimization**: Single-pane GPU-accelerated horizontal swipe navigation (`nav <-> list`), enlarged touch targets, scroll preservation, and responsive settings layout.

## Development & Installation

```bash
npm install
npm run check
npm run test
npm run package
```

Link `dist/` directly into your local SiYuan workspace for development:

```bash
npm run link -- --target "D:/path/to/SiYuan/workspace"
```

## License

[MIT](./LICENSE)
