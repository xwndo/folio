import { escapeHtml } from "./escape";
import { confirm, Dialog, Menu, openDocTreeMenu, openEmoji, openInputDialog } from "siyuan";
import { mount, unmount } from "svelte";
import MoveToFolderDialog from "../components/MoveToFolderDialog.svelte";

export function scrollChildIntoView(
  container: HTMLElement | undefined,
  target: HTMLElement | null | undefined,
  options: { onlyIfOutOfView?: boolean; behavior?: ScrollBehavior } = {}
): void {
  if (!container || !target) return;
  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  if (containerRect.height <= 0 || targetRect.height <= 0) return;

  if (
    options.onlyIfOutOfView &&
    targetRect.top >= containerRect.top &&
    targetRect.bottom <= containerRect.bottom
  ) {
    return;
  }

  const targetTop =
    container.scrollTop +
    (targetRect.top - containerRect.top) -
    (containerRect.height - targetRect.height) / 2;

  const clampedTop = Math.max(0, targetTop);
  if (options.behavior === "smooth" && typeof container.scrollTo === "function") {
    container.scrollTo({ top: clampedTop, behavior: "smooth" });
  } else {
    container.scrollTop = clampedTop;
  }
}
import {
  filterTopLevelDeleteDocs,
  FOLDER_COLOR_SWATCHES,
  resolveNativeMenuItems,
  shouldOpenNativeContextMenu,
} from "./mapper";
import type { NavigatorStore } from "./store.svelte";
import type {
  DocItem,
  FolderNode,
  NavSortOrder,
  NoteGroupingMode,
  SortOrder,
  TextCountDisplay,
} from "./types";

export function promptRenameDoc(store: NavigatorStore, doc: DocItem): void {
  openInputDialog({
    title: store.t("renameTitle"),
    value: doc.title,
    confirmText: store.t("confirm"),
    onConfirm: async (value, dialog) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      const ok = await store.renameDocument(doc, trimmed);
      if (ok) {
        dialog.destroy();
      }
    },
  });
}

export function promptCreateFolder(
  store: NavigatorStore,
  explicitTarget?: { notebookId: string; parentDoc?: DocItem }
): void {
  openInputDialog({
    title: store.t("newFolder"),
    value: store.t("newFolderDefaultName"),
    confirmText: store.t("confirm"),
    onConfirm: async (value, dialog) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      dialog.destroy();
      await store.createNote(trimmed, explicitTarget, true);
    },
  });
}

export function promptDeleteDoc(
  store: NavigatorStore,
  doc: DocItem,
  forceConfirm = false
): void {
  if (!forceConfirm && !store.config.confirmBeforeDelete) {
    void store.deleteDocument(doc);
    return;
  }
  confirm(
    store.t("confirmDeleteTitle"),
    escapeHtml(store.t("confirmDeleteDesc", { title: doc.title || store.t("untitledNote") })),
    () => {
      void store.deleteDocument(doc);
    },
    undefined,
    true
  );
}

export function promptDeleteDocs(
  store: NavigatorStore,
  docs: DocItem[],
  forceConfirm = false
): void {
  const targets = filterTopLevelDeleteDocs(docs);
  if (targets.length === 0) return;
  if (targets.length === 1) {
    promptDeleteDoc(store, targets[0], forceConfirm);
    return;
  }
  if (!forceConfirm && !store.config.confirmBeforeDelete) {
    void store.deleteDocuments(targets);
    return;
  }
  const previewNames = targets
    .slice(0, 3)
    .map((d) => `「${d.title || store.t("untitledNote")}」`)
    .join("、");
  const titles = targets.length > 3 ? `${previewNames}…` : previewNames;
  confirm(
    store.t("confirmBatchDeleteTitle"),
    escapeHtml(store.t("confirmBatchDeleteDesc", { count: targets.length, titles })),
    () => {
      void store.deleteDocuments(targets);
    },
    undefined,
    true
  );
}

type IconPickerTarget =
  | { kind: "doc"; docId: string; notebookId: string }
  | { kind: "notebook"; notebookId: string };

/**
 * Open SiYuan's native emoji/icon picker and persist the selection the same
 * way the built-in file tree does (icon attribute for docs, notebook conf for
 * notebooks). The picker supports emoji, uploaded custom icons, network URLs,
 * dynamic icons, random icons and removal.
 */
function openNativeIconPicker(
  store: NavigatorStore,
  position: { x: number; y: number },
  target: IconPickerTarget
): void {
  // Older SiYuan builds do not expose the standalone picker; the native
  // doc-tree menu still contains its own "Change Icon" entry.
  if (typeof openEmoji !== "function") {
    void openDocTreeMenu({
      position,
      items:
        target.kind === "doc"
          ? [{ notebookId: target.notebookId, id: target.docId }]
          : [{ notebookId: target.notebookId }],
    });
    return;
  }

  openEmoji({
    position,
    // Dynamic icons need to be bound to the target block/notebook
    targetID: target.kind === "doc" ? target.docId : target.notebookId,
    selectedCB: (icon) => {
      if (target.kind === "doc") {
        void store.setDocIcon(target.docId, icon);
      } else {
        void store.setNotebookIcon(target.notebookId, icon);
      }
    },
  });
}

/** Open a folder picker for the current list multi-selection. */
export function openMoveToFolderDialog(store: NavigatorStore): void {
  if (store.selectedDocCount === 0) return;
  let mounted: Record<string, unknown> | null = null;
  const dialog = new Dialog({
    title: store.t("moveToFolderTitle"),
    content: '<div class="nn-move-dialog-host"></div>',
    width: store.isMobile ? "92vw" : "420px",
    height: store.isMobile ? "70vh" : "460px",
    destroyCallback: () => {
      if (mounted) {
        void unmount(mounted);
        mounted = null;
      }
    },
  });
  const host = dialog.element.querySelector(".nn-move-dialog-host") as HTMLElement | null;
  if (host) {
    mounted = mount(MoveToFolderDialog, {
      target: host,
      props: { store, onClose: () => dialog.destroy() },
    });
  }
}

/**
 * Open SiYuan's own document-tree context menu. `items` accepts several docs
 * so native batch actions (move / delete / export ...) apply to a whole
 * multi-selection. Returns a promise that resolves to false when SiYuan
 * refuses the target (e.g. a locked notebook); callers ignore it on purpose.
 */
function openNativeDocTreeMenu(
  position: { x: number; y: number },
  items: Array<{ notebookId: string; id?: string }>
): void {
  void openDocTreeMenu({ position, items });
}

export function openDocContextMenu(
  store: NavigatorStore,
  doc: DocItem,
  event: MouseEvent
): void {
  event.preventDefault();
  event.stopPropagation();

  // Ctrl/Cmd + right-click: hand straight over to SiYuan's native menu.
  // A plain right-click keeps Folio's own menu below.
  if (shouldOpenNativeContextMenu(event)) {
    openNativeDocTreeMenu(
      { x: event.clientX, y: event.clientY },
      resolveNativeMenuItems(doc.id, doc.notebookId, store.selectedDocIds, store.treeData.docById)
    );
    return;
  }

  const menu = new Menu("nn-doc-context-menu");

  if (store.selectedDocCount > 0 && store.isDocSelected(doc.id)) {
    menu.addItem({
      icon: "iconFolder",
      label: store.t("batchMoveToFolder", { count: store.selectedDocCount }),
      click: () => openMoveToFolderDialog(store),
    });
    menu.addItem({
      icon: "iconTrashcan",
      label: store.t("batchDeleteDocs", { count: store.selectedDocCount }),
      warning: true,
      click: () => promptDeleteDocs(store, store.getSelectedDocs()),
    });
    menu.addItem({
      icon: "iconClose",
      label: store.t("clearSelection"),
      click: () => store.clearDocSelection(),
    });
    menu.addSeparator();
  }

  menu.addItem({
    icon: "iconFile",
    label: store.t("openInCurrentTab"),
    click: () => store.openDoc(doc.id, false),
  });

  menu.addItem({
    icon: "iconSplitLR",
    label: store.t("openInSplitRight"),
    click: () => store.openDoc(doc.id, true),
  });

  menu.addSeparator();

  menu.addItem({
    icon: "iconPin",
    label: doc.isPinned ? store.t("unpinNote") : store.t("pinNote"),
    click: () => void store.togglePin(doc),
  });

  menu.addItem({
    icon: "iconFavorite",
    label: store.isFavorited(doc.id)
      ? store.t("removeFromFavorites")
      : store.t("addToFavorites"),
    click: () => store.toggleFavorite(doc.id),
  });

  if (store.isForcedDoc(doc.id)) {
    menu.addItem({
      icon: "iconFolder",
      label: store.t("restoreAsFolder"),
      click: () => store.removeForcedDoc(doc.id, { notify: true }),
    });
  } else {
    menu.addItem({
      icon: "iconFolder",
      label: doc.isExplicitFolder ? store.t("unmarkAsFolder") : store.t("markAsFolder"),
      click: () => void store.toggleFolderFlag(doc),
    });
  }

  menu.addItem({
    icon: "iconAdd",
    label: store.t("newSubdoc"),
    click: () =>
      void store.createNote(undefined, { notebookId: doc.notebookId, parentDoc: doc }, false),
  });

  menu.addSeparator();

  menu.addItem({
    icon: "iconEmoji",
    label: store.t("changeDocIcon"),
    click: () => {
      menu.close();
      openNativeIconPicker(
        store,
        { x: event.clientX, y: event.clientY },
        { kind: "doc", docId: doc.id, notebookId: doc.notebookId }
      );
    },
  });

  menu.addItem({
    icon: "iconEdit",
    label: store.t("rename"),
    click: () => promptRenameDoc(store, doc),
  });

  menu.addItem({
    icon: "iconTrashcan",
    label: store.t("delete"),
    warning: true,
    click: () =>
      store.selectedDocCount > 1 && store.isDocSelected(doc.id)
        ? promptDeleteDocs(store, store.getSelectedDocs())
        : promptDeleteDoc(store, doc),
  });

  menu.addSeparator();

  menu.addItem({
    icon: "iconMore",
    label: store.t("nativeDocTreeMenu"),
    accelerator: store.t("nativeMenuShortcut"),
    click: () => {
      openNativeDocTreeMenu(
        { x: event.clientX, y: event.clientY },
        resolveNativeMenuItems(doc.id, doc.notebookId, store.selectedDocIds, store.treeData.docById)
      );
    },
  });

  menu.open({ x: event.clientX, y: event.clientY });
}

export function openFolderNodeContextMenu(
  store: NavigatorStore,
  node: FolderNode,
  event: MouseEvent
): void {
  event.preventDefault();
  event.stopPropagation();

  // Ctrl/Cmd + right-click: hand straight over to SiYuan's native menu.
  // A plain right-click keeps Folio's own menu below.
  if (shouldOpenNativeContextMenu(event)) {
    openNativeDocTreeMenu(
      { x: event.clientX, y: event.clientY },
      [node.docId ? { notebookId: node.notebookId, id: node.docId } : { notebookId: node.notebookId }]
    );
    return;
  }

  const menu = new Menu("nn-folder-context-menu");
  const parentDoc =
    node.kind === "notebook"
      ? undefined
      : node.docId
        ? store.treeData.docById.get(node.docId)
        : undefined;
  const target = { notebookId: node.notebookId, parentDoc };

  menu.addItem({
    icon: "iconAdd",
    label: store.t("newNote"),
    click: () => void store.createNote(undefined, target, false),
  });

  menu.addItem({
    icon: "iconFolder",
    label: store.t("newFolder"),
    click: () => promptCreateFolder(store, target),
  });

  if (parentDoc) {
    menu.addSeparator();

    menu.addItem({
      icon: "iconFile",
      label: store.t("openFolderNote"),
      click: () => store.openDoc(parentDoc.id, false),
    });

    menu.addItem({
      icon: "iconPin",
      label: parentDoc.isPinned ? store.t("unpinNote") : store.t("pinNote"),
      click: () => void store.togglePin(parentDoc),
    });

    if (parentDoc.isExplicitFolder) {
      menu.addItem({
        icon: "iconFolder",
        label: store.t("unmarkAsFolder"),
        click: () => void store.toggleFolderFlag(parentDoc),
      });
    }

    menu.addItem({
      icon: "iconFile",
      label: store.t("treatAsDocument"),
      click: () => store.addForcedDoc(parentDoc.id, { notify: true }),
    });

    menu.addItem({
      icon: "iconTheme",
      label: store.t("folderColorMenu"),
      type: "submenu",
      submenu: [
        ...FOLDER_COLOR_SWATCHES.map((swatch) => ({
          label: swatch.name,
          iconHTML: `<span class="nn-menu-swatch" style="background:${swatch.hex}"></span>`,
          checked: parentDoc.customColor === swatch.hex,
          click: () => void store.setFolderColor(parentDoc, swatch.hex),
        })),
        {
          type: "separator" as const,
        },
        {
          label: store.t("clearColor"),
          checked: !parentDoc.customColor,
          click: () => void store.setFolderColor(parentDoc, ""),
        },
      ],
    });

    menu.addSeparator();

    menu.addItem({
      icon: "iconEdit",
      label: store.t("rename"),
      click: () => promptRenameDoc(store, parentDoc),
    });

    menu.addItem({
      icon: "iconTrashcan",
      label: store.t("delete"),
      warning: true,
      click: () => promptDeleteDoc(store, parentDoc),
    });
  }

  menu.addSeparator();

  const iconTarget: IconPickerTarget | null =
    node.kind === "notebook"
      ? { kind: "notebook", notebookId: node.notebookId }
      : node.docId
        ? { kind: "doc", docId: node.docId, notebookId: node.notebookId }
        : null;

  if (iconTarget) {
    const target: IconPickerTarget = iconTarget;
    menu.addItem({
      icon: "iconEmoji",
      label: store.t(node.kind === "notebook" ? "changeNotebookIcon" : "changeDocIcon"),
      click: () => {
        menu.close();
        openNativeIconPicker(store, { x: event.clientX, y: event.clientY }, target);
      },
    });
  }

  const favorited = store.isFavorited(node.nodeId);
  menu.addItem({
    icon: "iconFavorite",
    label: favorited ? store.t("removeFromFavorites") : store.t("addToFavorites"),
    click: () => store.toggleFavorite(node.nodeId),
  });

  const hidden = store.isNodeHidden(node.nodeId);
  menu.addItem({
    icon: "iconEyeoff",
    label: hidden ? store.t("unhideItem") : store.t("hideItem"),
    click: () => store.toggleHideNode(node.nodeId),
  });

  menu.addItem({
    icon: "iconMore",
    label: store.t("nativeDocTreeMenu"),
    accelerator: store.t("nativeMenuShortcut"),
    click: () => {
      openNativeDocTreeMenu(
        { x: event.clientX, y: event.clientY },
        [node.docId ? { notebookId: node.notebookId, id: node.docId } : { notebookId: node.notebookId }]
      );
    },
  });

  menu.open({ x: event.clientX, y: event.clientY });
}

export function promptCreateNotebook(store: NavigatorStore): void {
  openInputDialog({
    title: store.t("createNotebook"),
    value: "",
    placeholder: store.t("createNotebookPlaceholder"),
    confirmText: store.t("confirm"),
    onConfirm: async (value, dialog) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      const ok = await store.createNewNotebook(trimmed);
      if (ok) {
        dialog.destroy();
      }
    },
  });
}

export function promptImportNotebook(store: NavigatorStore): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".sy.zip,.zip";
  input.style.display = "none";
  input.onchange = () => {
    const file = input.files?.[0];
    input.remove();
    if (file) {
      void store.importNotebookFile(file);
    }
  };
  document.body.appendChild(input);
  input.click();
}

export function promptRebuildIndex(store: NavigatorStore): void {
  confirm(
    store.t("rebuildIndexConfirmTitle"),
    store.t("rebuildIndexConfirmDesc"),
    () => {
      void store.triggerRebuildIndex();
    }
  );
}

export function openNavMoreMenu(
  store: NavigatorStore,
  anchorEl: HTMLElement,
  event?: MouseEvent
): void {
  event?.preventDefault();
  event?.stopPropagation();
  const rect = anchorEl.getBoundingClientRect();
  const menu = new Menu("nn-nav-more-menu");
  if (menu.isOpen) return;

  menu.addItem({
    icon: "iconAdd",
    label: store.t("createNotebook"),
    click: () => promptCreateNotebook(store),
  });

  menu.addItem({
    icon: "iconUpload",
    label: store.t("importNotebook"),
    click: () => promptImportNotebook(store),
  });

  menu.addItem({
    icon: "iconRefresh",
    label: store.t("rebuildIndex"),
    click: () => promptRebuildIndex(store),
  });

  const navSortOptions: Array<{ value: NavSortOrder; labelKey: string }> = [
    { value: "custom", labelKey: "navSortCustom" },
    { value: "name-asc", labelKey: "navSortNameAsc" },
    { value: "name-desc", labelKey: "navSortNameDesc" },
    { value: "updated-desc", labelKey: "navSortUpdatedDesc" },
    { value: "count-desc", labelKey: "navSortCountDesc" },
  ];

  menu.addItem({
    icon: "iconSort",
    label: store.t("navSortBy"),
    type: "submenu",
    submenu: navSortOptions.map((opt) => ({
      label: store.t(opt.labelKey),
      checked: store.config.navSortBy === opt.value,
      click: () => store.setNavSortBy(opt.value),
    })),
  });

  menu.addSeparator();

  menu.addItem({
    icon: "iconRefresh",
    label: store.t("refresh"),
    click: () => void store.refresh(false),
  });

  menu.addItem({
    icon: "iconSettings",
    label: store.t("openSettings"),
    click: () => store.plugin.openSetting(),
  });

  menu.open({ x: rect.left, y: rect.bottom + 4 });
}

export function openSortMenu(
  store: NavigatorStore,
  anchorEl: HTMLElement,
  event?: MouseEvent
): void {
  event?.preventDefault();
  event?.stopPropagation();
  const rect = anchorEl.getBoundingClientRect();
  const menu = new Menu("nn-sort-menu");
  if (menu.isOpen) return;
  const options: Array<{ value: SortOrder; labelKey: string }> = [
    { value: "custom", labelKey: "sortCustom" },
    { value: "updated-desc", labelKey: "sortUpdatedDesc" },
    { value: "updated-asc", labelKey: "sortUpdatedAsc" },
    { value: "created-desc", labelKey: "sortCreatedDesc" },
    { value: "created-asc", labelKey: "sortCreatedAsc" },
    { value: "title-asc", labelKey: "sortTitleAsc" },
    { value: "title-desc", labelKey: "sortTitleDesc" },
  ];

  for (const opt of options) {
    menu.addItem({
      label: store.t(opt.labelKey),
      checked: store.config.sortBy === opt.value,
      click: () => store.setSortBy(opt.value),
    });
  }

  menu.open({ x: rect.left, y: rect.bottom + 4 });
}

/** Indent a menu item so it reads as a child of the preceding readonly group heading. */
function markMenuChild(element: HTMLElement): void {
  element.classList.add("nn-menu-child");
}

export function openViewOptionsMenu(
  store: NavigatorStore,
  anchorEl: HTMLElement,
  event?: MouseEvent
): void {
  event?.preventDefault();
  event?.stopPropagation();
  const rect = anchorEl.getBoundingClientRect();
  const menu = new Menu("nn-view-options-menu");
  if (menu.isOpen) return;

  menu.addItem({
    label: store.t("menuViewSection"),
    type: "readonly",
  });
  menu.addItem({
    icon: "iconAlignLeft",
    label: store.t("listModeCompact"),
    checked: store.config.listMode === "compact",
    bind: markMenuChild,
    click: () => store.setListMode("compact"),
  });
  menu.addItem({
    icon: "iconList",
    label: store.t("listModeStandard"),
    checked: store.config.listMode === "standard",
    bind: markMenuChild,
    click: () => store.setListMode("standard"),
  });

  menu.addSeparator();

  menu.addItem({
    label: store.t("menuGroupSection"),
    type: "readonly",
  });

  menu.addItem({
    label: store.t("groupingFolder"),
    checked: store.config.noteGrouping === "folder",
    bind: markMenuChild,
    click: () => store.setNoteGrouping("folder"),
  });
  menu.addItem({
    label: store.t("groupingDate"),
    checked: store.config.noteGrouping === "date",
    bind: markMenuChild,
    click: () => store.setNoteGrouping("date"),
  });
  menu.addItem({
    label: store.t("groupingNone"),
    checked: store.config.noteGrouping === "none",
    bind: markMenuChild,
    click: () => store.setNoteGrouping("none"),
  });

  menu.addSeparator();

  menu.addItem({
    label: store.t("menuDisplaySection"),
    type: "readonly",
  });

  const items: Array<{
    key:
      | "showPreview"
      | "showFeatureImage"
      | "showTaskProgress"
      | "showDate"
      | "showTags"
      | "showFolderNoteBanner"
      | "autoRevealActiveDoc";
    labelKey: string;
  }> = [
    { key: "showPreview", labelKey: "showPreview" },
    { key: "showFeatureImage", labelKey: "settingShowFeatureImage" },
    { key: "showTaskProgress", labelKey: "settingTaskProgress" },
    { key: "showDate", labelKey: "showDate" },
    { key: "showTags", labelKey: "showTags" },
    { key: "showFolderNoteBanner", labelKey: "showFolderNoteBanner" },
    { key: "autoRevealActiveDoc", labelKey: "autoRevealActiveDoc" },
  ];

  for (const item of items) {
    menu.addItem({
      label: store.t(item.labelKey),
      checked: store.config[item.key],
      bind: markMenuChild,
      click: () => store.toggleViewOption(item.key),
    });
  }

  menu.addSeparator();

  menu.addItem({
    icon: "iconSettings",
    label: store.t("openFullSettings"),
    click: () => store.plugin.openSetting(),
  });

  menu.open({ x: rect.left, y: rect.bottom + 4 });
}

export function openAppearanceMenu(
  store: NavigatorStore,
  anchorEl: HTMLElement,
  event?: MouseEvent
): void {
  event?.preventDefault();
  event?.stopPropagation();
  const rect = anchorEl.getBoundingClientRect();
  const menu = new Menu("nn-appearance-menu");
  if (menu.isOpen) return;
  const effective = store.effectiveAppearance;

  menu.addItem({
    icon: "iconTheme",
    label: store.t("appearanceSection"),
    type: "readonly",
  });

  menu.addItem({
    icon: "iconAlignLeft",
    label: store.t("listModeCompact"),
    checked: effective.mode === "compact",
    bind: markMenuChild,
    click: () => store.setCurrentAppearancePatch({ mode: "compact" }),
  });

  menu.addItem({
    icon: "iconList",
    label: store.t("listModeStandard"),
    checked: effective.mode === "standard",
    bind: markMenuChild,
    click: () => store.setCurrentAppearancePatch({ mode: "standard" }),
  });

  menu.addSeparator();

  menu.addItem({
    icon: "iconFile",
    label: store.t("fileDisplaySection"),
    type: "readonly",
  });

  menu.addItem({
    icon: "iconAlignLeft",
    label: `${store.t("titleRowsLabel")}: ${effective.titleRows}`,
    type: "submenu",
    bind: markMenuChild,
    submenu: ([1, 2, 3] as const).map((rows) => ({
      label: String(rows),
      checked: effective.titleRows === rows,
      click: () => store.setCurrentAppearancePatch({ titleRows: rows }),
    })),
  });

  const textCountLabelMap: Record<TextCountDisplay, string> = {
    none: store.t("textCountNone"),
    chars: store.t("textCountChars"),
    words: store.t("textCountWords"),
  };

  menu.addItem({
    icon: "iconInfo",
    label: `${store.t("textCountLabel")}: ${textCountLabelMap[effective.textCount]}`,
    type: "submenu",
    bind: markMenuChild,
    submenu: (["none", "chars", "words"] as const).map((mode) => ({
      label: textCountLabelMap[mode],
      checked: effective.textCount === mode,
      click: () => store.setCurrentAppearancePatch({ textCount: mode }),
    })),
  });

  const groupingLabelMap: Record<NoteGroupingMode, string> = {
    folder: store.t("groupingFolder"),
    date: store.t("groupingDate"),
    none: store.t("groupingNone"),
  };

  menu.addItem({
    icon: "iconList",
    label: `${store.t("settingNoteGrouping")}: ${groupingLabelMap[store.config.noteGrouping]}`,
    type: "submenu",
    bind: markMenuChild,
    submenu: (["folder", "date", "none"] as const).map((mode) => ({
      label: groupingLabelMap[mode],
      checked: store.config.noteGrouping === mode,
      click: () => store.setNoteGrouping(mode),
    })),
  });

  menu.addSeparator();

  menu.addItem({
    icon: "iconRefresh",
    label: store.t("resetAppearance"),
    click: () => store.resetCurrentAppearance(),
  });

  menu.addSeparator();

  menu.addItem({
    icon: "iconSettings",
    label: store.t("openFullSettings"),
    click: () => store.plugin.openSetting(),
  });

  menu.open({ x: rect.left, y: rect.bottom + 4 });
}
