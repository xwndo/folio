import { SettingsQueue, diffConfigChanges, readSettings } from "./settings";
import { escapeHtml } from "./escape";
import { getActiveEditor, getFrontend, openMobileFileById, openTab, showMessage as notify, type Plugin } from "siyuan";
import {
  createDocWithMd,
  createNotebook,
  duplicateDoc,
  duplicateDocTree,
  fetchAllDocsViaFileTree,
  fetchAllDocsViaSql,
  fetchDocMetaBatchViaSql,
  getBlockAttrs,
  getWindowNotebooks,
  importSYNotebook,
  listDocsByPath,
  listNotebookRootFileEntries,
  lsNotebooks,
  moveDocs,
  rebuildDataIndex,
  removeDoc,
  renameDoc,
  reorderDocs,
  reorderNotebooks,
  setBlockAttrs,
  setNotebookIconApi,
} from "../api/siyuan";
import {
  applyPendingAttrOverrides,
  buildDocItems,
  buildHybridTree,
  buildTagTree,
  computeInsertedDocOrder,
  extractSiyuanDocId,
  filterBatchMoveIds,
  filterNotebookRootDocs,
  filterOutDeletedRows,
  filterTopLevelDeleteDocs,
  findIncompleteSqlNotebooks,
  flattenVisibleGroupedNotes,
  getDateActivityMap,
  getDocClickModifier,
  getGroupedNotesForSelection,
  getNotebookTreeEntries,
  getNotesForSelection,
  getWorkspaceName,
  groupNotesByDate,
  isDocFolder,
  mergePendingCreates,
  mergeSqlAndTreeRows,
  buildOptimisticMoveRows,
  normalizeForcedDocIds,
  parseIal,
  reconcilePendingMoves,
  resolveDocSelection,
  resolveFolderAppearance,
  resolveTargetChildPath,
  setCustomDocOrder,
  updateIalAttr,
  type PendingAttrOverride,
  type PendingCreate,
} from "./mapper";
import {
  COMPACT_ITEM_HEIGHT_RANGE,
  DEFAULT_CONFIG,
  ICON_EFFECT_OPTIONS,
  NAV_ITEM_HEIGHT_RANGE,
  TOOLBAR_HEIGHT_RANGE,
  TOOLBAR_ICON_GAP_RANGE,
  TOOLBAR_ICON_SIZE_RANGE,
  type DateNoteGroup,
  type DesktopBackgroundMode,
  type DocItem,
  type DragPayload,
  type DualPaneOrientation,
  type FeatureImageSize,
  type FolderAppearanceOverride,
  type FolderIconStyle,
  type FolderNode,
  type IconEffect,
  type ListDensityMode,
  type ListToolbarButtonsConfig,
  type NavExpandMode,
  type NavRainbowMode,
  type NavSortOrder,
  type NavToolbarButtonsConfig,
  type NavigatorConfig,
  type NoteGroupingMode,
  type RawDocRow,
  type SelectionTarget,
  type SiyuanNotebook,
  type SortOrder,
  type TagNode,
  type TaskProgress,
  type TextCountDisplay,
  type TextStats,
} from "./types";
import { UNIFORM_FOLDER_ICON_STYLES } from "./toolbarIcons";

const showMessage: typeof notify = (text, ...args) => notify(escapeHtml(text), ...args);

const CONFIG_STORAGE = "config.json";

interface PendingMove {
  ids: Set<string>;
  originalRows: RawDocRow[];
  newRows: RawDocRow[] | null;
  expiresAt: number;
}

function clampSetting(value: unknown, fallback: number, min: number, max: number): number {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Number(Math.min(max, Math.max(min, parsed)).toFixed(2));
}

export class NavigatorStore {
  readonly plugin: Plugin;
  readonly isMobile: boolean;
  private readonly dockType: string;

  notebooks = $state<SiyuanNotebook[]>([]);
  rawRows = $state<RawDocRow[]>([]);
  previewCache = $state<Map<string, string>>(new Map());
  imageCache = $state<Map<string, string>>(new Map());
  taskCache = $state<Map<string, TaskProgress>>(new Map());
  textStatsCache = $state<Map<string, TextStats>>(new Map());
  hasContentCache = $state<Map<string, boolean>>(new Map());
  loading = $state<boolean>(false);
  loadingDetail = $state<string>("");
  error = $state<string | null>(null);

  selection = $state<SelectionTarget>({ kind: "all" });
  activeDocId = $state<string | null>(null);
  searchQuery = $state<string>("");
  config = $state<NavigatorConfig>({ ...DEFAULT_CONFIG });

  /** Ctrl/Cmd + click and Shift + click multi-selection in the list pane. */
  selectedDocIds = $state<string[]>([]);
  private selectionAnchorId: string | null = null;

  draggingPayload = $state<DragPayload | null>(null);
  draggingNotebookId = $state<string | null>(null);
  isCompactMode = $state<boolean>(false);
  mobileView = $state<"nav" | "list">("nav");
  workspaceCollapsed = $state<boolean>(false);
  revealPulse = $state<{ docId: string; seq: number } | null>(null);

  private refreshTimer: number | null = null;
  private refreshDeadline = 0;
  private saveConfigTimer: number | null = null;
  private previewPendingKeys = new Set<string>();
  private imagePendingKeys = new Set<string>();
  private taskPendingKeys = new Set<string>();
  private textStatsPendingKeys = new Set<string>();
  private hasContentPendingKeys = new Set<string>();
  private dirtyMetaDocIds = new Set<string>();
  private deletedTombstones = new Map<string, number>();
  private pendingMoves = new Map<string, PendingMove>();
  /** Recently moved ids kept immune from `removeDoc` tombstones longer than the pending move itself. */
  private recentMoveIds = new Map<string, number>();
  private pendingAttrOverrides = new Map<string, PendingAttrOverride>();
  private pendingAttrInFlight = new Set<string>();
  private pendingCreates = new Map<string, PendingCreate>();
  private revealSeq = 0;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private inFlightRefresh: Promise<void> | null = null;
  private queuedRefresh = false;
  private queuedRefreshSilent = true;
  private fallbackReconcileCount = 0;

  previewFlagsKey = $derived.by(
    () => `${this.config.skipHeadingsInPreview ? 1 : 0}${this.config.skipCodeBlocksInPreview ? 1 : 0}`
  );

  hiddenNodeSet = $derived.by(() => new Set(this.config.hiddenNodeIds));
  forcedDocSet = $derived.by(() => new Set(this.config.forcedDocIds));

  docs = $derived.by<DocItem[]>(() => {
    const built = buildDocItems(this.rawRows, {
      previewMap: this.previewCache,
      imageMap: this.imageCache,
      taskMap: this.taskCache,
      textStatsMap: this.textStatsCache,
      hasContentMap: this.hasContentCache,
      previewFlagsKey: this.previewFlagsKey,
    });
    return this.config.hideNotebookRootDoc
      ? filterNotebookRootDocs(built, this.notebooks, this.forcedDocSet)
      : built;
  });

  folderCandidateDocs = $derived.by<DocItem[]>(() => {
    const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
    return this.docs
      .filter(
        (doc) =>
          (doc.subFileCount > 0 || doc.isExplicitFolder) && !this.forcedDocSet.has(doc.id)
      )
      .sort((a, b) => collator.compare(a.hpath || a.title, b.hpath || b.title));
  });

  orderedNotebooks = $derived.by(() => {
    const order = new Map(this.config.notebookOrder.map((id, index) => [id, index]));
    if (!order.size) return this.notebooks;
    return this.notebooks.map(nb => ({ ...nb, sort: order.get(nb.id) ?? order.size + nb.sort }));
  });

  treeData = $derived.by(() =>
    buildHybridTree(
      this.orderedNotebooks,
      this.docs,
      this.config.navSortBy,
      this.hiddenNodeSet,
      this.config.showHiddenItems,
      this.forcedDocSet
    )
  );

  dateActivityMap = $derived.by(() => getDateActivityMap(this.docs));

  currentScopeKey = $derived.by<string | null>(() => {
    const sel = this.selection;
    if (sel.kind === "notebook") return `nb:${sel.notebookId}`;
    if (sel.kind === "folder" || sel.kind === "doc") return sel.docId;
    return null;
  });

  currentScopeNode = $derived.by<FolderNode | null>(() =>
    this.currentScopeKey
      ? this.treeData.folderNodeById.get(this.currentScopeKey) ?? null
      : null
  );

  directGroupCollapseId = $derived.by<string | null>(() =>
    this.currentScopeKey
      ? `root:${this.currentScopeKey}`
      : this.selection.kind === "favorites"
        ? "root:favorites"
        : null
  );

  favoriteSet = $derived.by(() => new Set(this.config.favoriteIds));

  favoriteItems = $derived.by(() => {
    const result: Array<
      | { id: string; kind: "notebook" | "folder"; name: string; node: FolderNode }
      | { id: string; kind: "doc"; name: string; doc: DocItem }
    > = [];
    const seen = new Set<string>();
    for (const id of this.config.favoriteIds) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (id.startsWith("nb:")) {
        const node = this.treeData.folderNodeById.get(id);
        if (node) {
          result.push({ id, kind: "notebook", name: node.name, node });
        }
        continue;
      }
      const doc = this.treeData.docById.get(id);
      if (!doc) continue;
      if (isDocFolder(doc, this.forcedDocSet)) {
        const node = this.treeData.folderNodeById.get(doc.id);
        if (node) {
          result.push({ id, kind: "folder", name: node.name, node });
          continue;
        }
      }
      result.push({ id, kind: "doc", name: doc.title, doc });
    }
    return result;
  });

  favoriteCount = $derived.by(() => this.favoriteItems.length);

  effectiveAppearance = $derived.by(() =>
    resolveFolderAppearance(this.config, this.currentScopeKey)
  );

  isSinglePaneActive = $derived.by(() => this.isCompactMode || !this.config.dualPane);

  tagTree = $derived.by<TagNode[]>(() => buildTagTree(this.docs));

  filteredResult = $derived.by(() =>
    getNotesForSelection(this.docs, this.selection, {
      includeSubdocs: this.config.includeSubdocs,
      searchQuery: this.searchQuery,
      sortBy: this.config.sortBy,
      favoriteIds: this.favoriteSet,
    })
  );

  isGroupedView = $derived.by(
    () =>
      (this.selection.kind === "all" ||
        this.selection.kind === "workspace" ||
        this.selection.kind === "favorites" ||
        this.selection.kind === "notebook" ||
        this.selection.kind === "folder" ||
        this.selection.kind === "doc") &&
      this.config.noteGrouping === "folder"
  );

  isDateGroupedView = $derived.by(
    () => this.config.noteGrouping === "date" && this.selection.kind !== "recent"
  );

  dateGroups = $derived.by<DateNoteGroup[]>(() => {
    if (!this.isDateGroupedView) return [];
    return groupNotesByDate(this.filteredResult.notes, this.config.sortBy, new Date(), {
      pinned: this.t("dateGroupPinned"),
      today: this.t("today"),
      yesterday: this.t("yesterday"),
      last7Days: this.t("dateGroupLast7Days"),
      last30Days: this.t("dateGroupLast30Days"),
    });
  });

  groupedResult = $derived.by(() => {
    if (!this.isGroupedView) return null;
    return getGroupedNotesForSelection(this.docs, this.selection, {
      searchQuery: this.searchQuery,
      sortBy: this.config.sortBy,
      notebooks: this.orderedNotebooks,
      navSortBy: this.config.navSortBy,
      hiddenNodeIds: this.hiddenNodeSet,
      showHiddenItems: this.config.showHiddenItems,
      favoriteIds: this.config.favoriteIds,
      forcedDocIds: this.forcedDocSet,
    });
  });

  collapsedListGroupSet = $derived.by(
    () => new Set(this.config.collapsedListGroupIds)
  );

  visibleListNotes = $derived.by<DocItem[]>(() => {
    if (this.isGroupedView && this.groupedResult) {
      return flattenVisibleGroupedNotes(
        this.groupedResult.directNotes,
        this.groupedResult.groups,
        this.collapsedListGroupSet,
        Boolean(this.searchQuery.trim()),
        this.directGroupCollapseId ?? undefined,
        this.groupedResult.rootFolderDoc
      );
    }
    if (this.isDateGroupedView) {
      const notes = this.dateGroups.flatMap((g) => g.notes);
      return this.filteredResult.folderDoc ? [this.filteredResult.folderDoc, ...notes] : notes;
    }
    return this.filteredResult.folderDoc
      ? [this.filteredResult.folderDoc, ...this.filteredResult.notes]
      : this.filteredResult.notes;
  });

  selectedDocCount = $derived.by(() => this.selectedDocIds.length);

  visibleHeaderCount = $derived.by(() => {
    if (this.isGroupedView && this.groupedResult) {
      return this.groupedResult.totalCount;
    }
    return this.filteredResult.notes.length + (this.filteredResult.folderDoc ? 1 : 0);
  });

  pinnedCount = $derived.by(() => {
    let count = 0;
    for (const doc of this.docs) {
      if (doc.isPinned) count++;
    }
    return count;
  });

  untaggedCount = $derived.by(() => {
    let count = 0;
    for (const doc of this.docs) {
      if (doc.tags.length === 0) count++;
    }
    return count;
  });

  totalDocCount = $derived.by(() => this.docs.length);

  workspaceName = $derived.by(() =>
    getWorkspaceName(
      window.siyuan?.config?.system?.workspaceDir,
      this.t("notebooks")
    )
  );

  collapsedSet = $derived.by(() => new Set(this.config.collapsedIds));

  currentScopeTitle = $derived.by(() => {
    const sel = this.selection;
    const i18n = this.plugin.i18n;
    switch (sel.kind) {
      case "all":
        return i18n.allNotes || "All Notes";
      case "workspace":
        return this.workspaceName;
      case "pinned":
        return i18n.pinnedNotes || "Pinned";
      case "recent":
        return i18n.recentNotes || "Recent";
      case "favorites":
        return i18n.favorites || "Favorites";
      case "untagged":
        return i18n.untagged || "Untagged";
      case "date":
        return sel.dateKey;
      case "notebook":
        return (
          this.notebooks.find((n) => n.id === sel.notebookId)?.name ||
          i18n.notebooks ||
          "Notebook"
        );
      case "folder":
        return (
          this.treeData.docById.get(sel.docId)?.title ||
          i18n.untitledNote ||
          "Folder"
        );
      case "doc":
        return (
          this.treeData.docById.get(sel.docId)?.title ||
          i18n.untitledNote ||
          "Document"
        );
      case "tag":
        return `#${sel.tag}`;
    }
  });

  private settings: SettingsQueue;
  private settingsEditSnapshot = $state<NavigatorConfig | null>(null);
  private disposed = false;
  private retryTimer?: number;

  hasPendingSettingsChanges = $derived.by(
    () =>
      this.settingsEditSnapshot !== null &&
      Object.keys(diffConfigChanges(this.settingsEditSnapshot, this.config)).length > 0
  );

  beginSettingsEdit(): void {
    this.settingsEditSnapshot = JSON.parse(JSON.stringify(this.config)) as NavigatorConfig;
  }

  commitSettingsEdit(): void {
    const snapshot = this.settingsEditSnapshot;
    if (!snapshot) return;
    const patch = diffConfigChanges(snapshot, this.config);
    this.settingsEditSnapshot = null;
    if (Object.keys(patch).length === 0) return;
    if (this.saveConfigTimer !== null) {
      window.clearTimeout(this.saveConfigTimer);
      this.saveConfigTimer = null;
    }
    this.settings.stage(patch);
    void this.syncSettings();
  }

  cancelSettingsEdit(): void {
    const snapshot = this.settingsEditSnapshot;
    if (!snapshot) return;
    this.settingsEditSnapshot = null;
    this.config = snapshot;
    setCustomDocOrder(this.config.docOrder);
    if (!this.disposed && this.rawRows.length) void this.ensureVisibleMeta();
  }

  syncSettings = async () => {
    if (this.disposed || this.settingsEditSnapshot !== null) return;
    window.clearTimeout(this.retryTimer);
    try {
      await this.settings.sync();
    } catch (error) {
      console.warn("[Folio] Settings sync failed", error);
      if (!this.disposed) {
        window.clearTimeout(this.retryTimer);
        this.retryTimer = window.setTimeout(this.syncSettings, 15000);
      }
    }
  };

  private handleVisibility = () => {
    if (!document.hidden || this.settings.dirty) void this.syncSettings();
  };

  constructor(plugin: Plugin, dockType = "") {
    this.plugin = plugin;
    this.settings = new SettingsQueue(
      "folio:pending:" + window.siyuan?.config?.system?.workspaceDir,
      readSettings,
      config => plugin.saveData(CONFIG_STORAGE, config),
      saved => {
        this.applySavedConfig(saved);
        return this.config;
      },
    );
    this.dockType = dockType;
    const frontend = typeof getFrontend === "function" ? getFrontend() : "desktop";
    this.isMobile = frontend === "mobile" || frontend === "browser-mobile";
    this.isCompactMode = this.isMobile;
  }

  t(key: string, params?: Record<string, string | number>): string {
    let text = this.plugin.i18n?.[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{${k}}`, () => String(v));
      }
    }
    return text;
  }

  private applySavedConfig(saved: unknown): void {
    if (!saved || typeof saved !== "object") return;
    const raw = saved as Partial<NavigatorConfig> & { groupBySubfolder?: boolean };
    const merged: NavigatorConfig = {
      ...DEFAULT_CONFIG,
      ...raw,
      hiddenNodeIds: Array.isArray(raw.hiddenNodeIds) ? raw.hiddenNodeIds : [],
      folderAppearances:
        raw.folderAppearances && typeof raw.folderAppearances === "object"
          ? raw.folderAppearances
          : {},
      collapsedIds: Array.isArray(raw.collapsedIds) ? raw.collapsedIds : [],
      collapsedListGroupIds: Array.isArray(raw.collapsedListGroupIds)
        ? raw.collapsedListGroupIds
        : [],
      favoriteIds: Array.isArray(raw.favoriteIds) ? raw.favoriteIds : [],
      navExpandMode: raw.navExpandMode === "click" ? "click" : "doubleClick",
      calendarPosition:
        raw.calendarPosition === "bottom" ? "bottom" : DEFAULT_CONFIG.calendarPosition,
      calendarViewMode:
        raw.calendarViewMode === "month" ? "month" : DEFAULT_CONFIG.calendarViewMode,
      calendarShowWeekNumber:
        typeof raw.calendarShowWeekNumber === "boolean"
          ? raw.calendarShowWeekNumber
          : DEFAULT_CONFIG.calendarShowWeekNumber,
      calendarShowQuarterNumber:
        typeof raw.calendarShowQuarterNumber === "boolean"
          ? raw.calendarShowQuarterNumber
          : DEFAULT_CONFIG.calendarShowQuarterNumber,
      iconEffect: ICON_EFFECT_OPTIONS.some((option) => option.value === raw.iconEffect)
        ? (raw.iconEffect as IconEffect)
        : DEFAULT_CONFIG.iconEffect,
      uniformFolderIconStyle: UNIFORM_FOLDER_ICON_STYLES.some(
        (style) => style.value === raw.uniformFolderIconStyle
      )
        ? (raw.uniformFolderIconStyle as FolderIconStyle)
        : DEFAULT_CONFIG.uniformFolderIconStyle,
      rootFolderIconStyle: UNIFORM_FOLDER_ICON_STYLES.some(
        (style) => style.value === raw.rootFolderIconStyle
      )
        ? (raw.rootFolderIconStyle as FolderIconStyle)
        : DEFAULT_CONFIG.rootFolderIconStyle,
      showDocIcons:
        typeof raw.showDocIcons === "boolean"
          ? raw.showDocIcons
          : DEFAULT_CONFIG.showDocIcons,
      docOrder:
        raw.docOrder && typeof raw.docOrder === "object" && !Array.isArray(raw.docOrder)
          ? raw.docOrder
          : DEFAULT_CONFIG.docOrder,
      forcedDocIds: normalizeForcedDocIds(raw.forcedDocIds),
      showShortcutAll:
        typeof raw.showShortcutAll === "boolean"
          ? raw.showShortcutAll
          : DEFAULT_CONFIG.showShortcutAll,
      showShortcutPinned:
        typeof raw.showShortcutPinned === "boolean"
          ? raw.showShortcutPinned
          : DEFAULT_CONFIG.showShortcutPinned,
      showShortcutRecent:
        typeof raw.showShortcutRecent === "boolean"
          ? raw.showShortcutRecent
          : DEFAULT_CONFIG.showShortcutRecent,
      showShortcutFavorites:
        typeof raw.showShortcutFavorites === "boolean"
          ? raw.showShortcutFavorites
          : DEFAULT_CONFIG.showShortcutFavorites,
      showNotebookSection:
        typeof raw.showNotebookSection === "boolean"
          ? raw.showNotebookSection
          : DEFAULT_CONFIG.showNotebookSection,
      showNotebookDocsInTree:
        typeof raw.showNotebookDocsInTree === "boolean"
          ? raw.showNotebookDocsInTree
          : DEFAULT_CONFIG.showNotebookDocsInTree,
      navFontSize: clampSetting(raw.navFontSize, DEFAULT_CONFIG.navFontSize, 11, 16),
      navLineHeight: clampSetting(raw.navLineHeight, DEFAULT_CONFIG.navLineHeight, 1.1, 1.8),
      navItemHeight: clampSetting(
        raw.navItemHeight,
        DEFAULT_CONFIG.navItemHeight,
        NAV_ITEM_HEIGHT_RANGE.min,
        NAV_ITEM_HEIGHT_RANGE.max
      ),
      navItemHeightScaleText:
        typeof raw.navItemHeightScaleText === "boolean"
          ? raw.navItemHeightScaleText
          : DEFAULT_CONFIG.navItemHeightScaleText,
      navIndent: clampSetting(raw.navIndent, DEFAULT_CONFIG.navIndent, 10, 22),
      navToolbarIconSize: clampSetting(
        raw.navToolbarIconSize,
        DEFAULT_CONFIG.navToolbarIconSize,
        TOOLBAR_ICON_SIZE_RANGE.min,
        TOOLBAR_ICON_SIZE_RANGE.max
      ),
      navToolbarIconGap: clampSetting(
        raw.navToolbarIconGap,
        DEFAULT_CONFIG.navToolbarIconGap,
        TOOLBAR_ICON_GAP_RANGE.min,
        TOOLBAR_ICON_GAP_RANGE.max
      ),
      listToolbarIconSize: clampSetting(
        raw.listToolbarIconSize,
        DEFAULT_CONFIG.listToolbarIconSize,
        TOOLBAR_ICON_SIZE_RANGE.min,
        TOOLBAR_ICON_SIZE_RANGE.max
      ),
      listToolbarIconGap: clampSetting(
        raw.listToolbarIconGap,
        DEFAULT_CONFIG.listToolbarIconGap,
        TOOLBAR_ICON_GAP_RANGE.min,
        TOOLBAR_ICON_GAP_RANGE.max
      ),
      navToolbarHeight: clampSetting(
        raw.navToolbarHeight,
        DEFAULT_CONFIG.navToolbarHeight,
        TOOLBAR_HEIGHT_RANGE.min,
        TOOLBAR_HEIGHT_RANGE.max
      ),
      listToolbarHeight: clampSetting(
        raw.listToolbarHeight,
        DEFAULT_CONFIG.listToolbarHeight,
        TOOLBAR_HEIGHT_RANGE.min,
        TOOLBAR_HEIGHT_RANGE.max
      ),
      listFontSize: clampSetting(raw.listFontSize, DEFAULT_CONFIG.listFontSize, 11, 16),
      compactItemHeight: clampSetting(
        raw.compactItemHeight,
        DEFAULT_CONFIG.compactItemHeight,
        COMPACT_ITEM_HEIGHT_RANGE.min,
        COMPACT_ITEM_HEIGHT_RANGE.max
      ),
      compactItemHeightScaleText:
        typeof raw.compactItemHeightScaleText === "boolean"
          ? raw.compactItemHeightScaleText
          : DEFAULT_CONFIG.compactItemHeightScaleText,
      listIndent: clampSetting(raw.listIndent, DEFAULT_CONFIG.listIndent, 0, 32),
      listShowIndentGuides:
        typeof raw.listShowIndentGuides === "boolean"
          ? raw.listShowIndentGuides
          : DEFAULT_CONFIG.listShowIndentGuides,
      navToolbarButtons: {
        ...DEFAULT_CONFIG.navToolbarButtons,
        ...(raw.navToolbarButtons && typeof raw.navToolbarButtons === "object"
          ? raw.navToolbarButtons
          : {}),
      },
      listToolbarButtons: {
        ...DEFAULT_CONFIG.listToolbarButtons,
        ...(raw.listToolbarButtons && typeof raw.listToolbarButtons === "object"
          ? raw.listToolbarButtons
          : {}),
      },
    };
    if (raw.noteGrouping === undefined && raw.groupBySubfolder === false) {
      merged.noteGrouping = "none";
    }
    if (JSON.stringify(this.config) === JSON.stringify(merged)) return;
    this.config = merged;
    setCustomDocOrder(this.config.docOrder);
    if (!this.disposed && this.rawRows.length) void this.ensureVisibleMeta();
  }

  async init(): Promise<void> {
    if (this.initPromise) {
      return this.initPromise;
    }
    if (this.initialized) return;
    this.initialized = true;

    const instantNotebooks = getWindowNotebooks();
    if (instantNotebooks.length > 0 && this.notebooks.length === 0) {
      this.notebooks = instantNotebooks;
    }

    this.initPromise = (async () => {
      document.addEventListener("visibilitychange", this.handleVisibility);
      window.addEventListener("focus", this.syncSettings);
      window.addEventListener("pagehide", this.handleVisibility);
      await Promise.all([this.syncSettings(), this.refresh(false)]);
    })().finally(() => {
      this.initPromise = null;
    });

    return this.initPromise;
  }

  ensureLoaded(): void {
    if (!this.initialized) {
      void this.init();
      return;
    }
    if (this.rawRows.length === 0 && !this.loading && !this.inFlightRefresh) {
      void this.refresh(false);
    }
  }

  async destroy(): Promise<void> {
    document.removeEventListener("visibilitychange", this.handleVisibility);
    window.removeEventListener("focus", this.syncSettings);
    window.removeEventListener("pagehide", this.handleVisibility);
    window.clearTimeout(this.retryTimer);
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    if (this.saveConfigTimer !== null) {
      window.clearTimeout(this.saveConfigTimer);
      this.saveConfigTimer = null;
    }
    this.disposed = true;
    if (this.settings.dirty) {
      await this.settings.sync().catch(error => console.warn("[Folio] Pending settings retained", error));
    }
  }

  scheduleRefresh(delayMs = 280): void {
    const effectiveDelay = this.inFlightRefresh ? Math.max(delayMs, 600) : delayMs;
    const now = Date.now();
    const deadline = now + effectiveDelay;
    // A burst of ws events must not postpone the reconcile forever. Keep the
    // earliest pending deadline instead of resetting the timer on every event.
    if (this.refreshTimer !== null && this.refreshDeadline <= deadline) return;
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    this.refreshDeadline = deadline;
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      this.refreshDeadline = 0;
      void this.refresh(true);
    }, effectiveDelay);
  }

  private getActiveDeletedIds(): Set<string> {
    const now = Date.now();
    const active = new Set<string>();
    const protectedIds = this.getProtectedMoveIds();
    for (const [id, expiresAt] of this.deletedTombstones.entries()) {
      if (protectedIds.has(id)) {
        // A stale tombstone for a moved id would strip the relocated rows
        // (and, via ancestorIds, the whole subtree) before reconciliation.
        this.deletedTombstones.delete(id);
      } else if (expiresAt > now) {
        active.add(id);
      } else {
        this.deletedTombstones.delete(id);
      }
    }
    return active;
  }

  private getActivePendingMoves(): Array<[string, PendingMove]> {
    const now = Date.now();
    const active: Array<[string, PendingMove]> = [];
    for (const [key, pending] of this.pendingMoves.entries()) {
      if (pending.expiresAt <= now) {
        this.pendingMoves.delete(key);
      } else {
        active.push([key, pending]);
      }
    }
    return active;
  }

  private applyPendingMoves(rows: RawDocRow[]): RawDocRow[] {
    const active = this.getActivePendingMoves();
    if (active.length === 0) return rows;
    const result = reconcilePendingMoves(rows, active);
    for (const key of result.reconciledKeys) this.pendingMoves.delete(key);
    return result.rows;
  }

  /** Ids owned by an in-flight or recently finished local move (must not be tombstoned). */
  private getProtectedMoveIds(): Set<string> {
    const ids = new Set<string>();
    for (const [, pending] of this.getActivePendingMoves()) {
      for (const id of pending.ids) ids.add(id);
    }
    const now = Date.now();
    for (const [id, expiresAt] of this.recentMoveIds) {
      if (expiresAt > now) ids.add(id);
      else this.recentMoveIds.delete(id);
    }
    return ids;
  }

  /** Hide the dragged doc and its descendants immediately, before the kernel call resolves. */
  beginLocalMove(docId: string): void {
    const root = this.rawRows.find((row) => row.id === docId);
    if (!root) return;
    const oldDir = root.path.replace(/\.sy$/i, "");
    const ids = new Set<string>();
    const originalRows: RawDocRow[] = [];
    for (const row of this.rawRows) {
      if (row.id === docId || (row.box === root.box && row.path.startsWith(`${oldDir}/`))) {
        ids.add(row.id);
        originalRows.push(row);
      }
    }
    const now = Date.now();
    this.pendingMoves.set(docId, {
      ids,
      originalRows,
      newRows: null,
      expiresAt: now + 15000,
    });
    // Keep the subtree immune from `removeDoc` tombstones a bit longer than the
    // pending move itself, so a late ws event cannot delete the relocated rows.
    for (const id of ids) this.recentMoveIds.set(id, now + 20000);
    this.rawRows = this.rawRows.filter((row) => !ids.has(row.id));
  }

  /** Put the moved doc back at its real destination using the file-tree API (no SQLite lag). */
  finishLocalMove(
    docId: string,
    notebookId: string,
    targetPath: string,
    parentHpath: string,
    files: Array<{ id: string; path: string }>
  ): void {
    const pending = this.pendingMoves.get(docId);
    if (!pending) return;
    const pathById = new Map(files.map((file) => [file.id, file.path]));
    const rootRow = pending.originalRows.find((row) => row.id === docId);
    const rootFileName = rootRow?.path.split("/").pop() ?? `${docId}.sy`;
    const rootNewPath =
      pathById.get(docId) ?? resolveTargetChildPath(targetPath, rootFileName);
    const newRows = buildOptimisticMoveRows(
      pending.originalRows,
      docId,
      rootNewPath,
      notebookId,
      parentHpath
    );
    pending.newRows = newRows;
    // A refresh between begin/finish may have restored the pre-move rows;
    // drop them first so the optimistic rows never appear twice.
    this.rawRows = [...this.rawRows.filter((row) => !pending.ids.has(row.id)), ...newRows];
    this.validateSelection(this.notebooks, this.rawRows);
  }

  rollbackLocalMove(docId: string): void {
    const pending = this.pendingMoves.get(docId);
    this.pendingMoves.delete(docId);
    if (!pending) return;
    this.rawRows = [
      ...this.rawRows.filter((row) => !pending.ids.has(row.id)),
      ...pending.originalRows,
    ];
    this.validateSelection(this.notebooks, this.rawRows);
  }

  handleExternalRemoveDocs(ids: string[]): void {
    const protectedIds = this.getProtectedMoveIds();
    // SiYuan broadcasts a `removeDoc` for the *old* path while a local move is
    // still in flight. Those ids belong to a pending move (already hidden by
    // beginLocalMove), so tombstoning them would delete the freshly relocated
    // rows again for 8s and make the document blink out until a manual refresh.
    const cleanIds = ids.filter((id) => Boolean(id) && !protectedIds.has(id));
    if (cleanIds.length === 0) return;

    // Drop any tombstone previously created for an id that is now protected.
    for (const id of protectedIds) {
      this.deletedTombstones.delete(id);
    }

    const expiresAt = Date.now() + 8000;
    for (const id of cleanIds) {
      this.deletedTombstones.set(id, expiresAt);
    }

    const removedSet = new Set(cleanIds);
    const nextRows = filterOutDeletedRows(this.rawRows, removedSet);
    if (nextRows.length !== this.rawRows.length) {
      this.rawRows = nextRows;
      if (this.activeDocId && !nextRows.some((r) => r.id === this.activeDocId)) {
        this.activeDocId = null;
      }
      this.validateSelection(this.notebooks, nextRows);
    }

    // Reconcile after SiYuan finishes asynchronous SQLite index commit
    this.scheduleRefresh(800);
  }

  async refresh(silent = false): Promise<void> {
    if (this.inFlightRefresh) {
      this.queuedRefresh = true;
      if (!silent) {
        this.queuedRefreshSilent = false;
        if (this.rawRows.length === 0) {
          this.loading = true;
        }
      }
      return this.inFlightRefresh;
    }

    const run = this.executeRefreshLoop(silent).finally(() => {
      this.inFlightRefresh = null;
    });
    this.inFlightRefresh = run;
    return run;
  }

  private async executeRefreshLoop(initialSilent: boolean): Promise<void> {
    let nextSilent = initialSilent;
    while (true) {
      this.queuedRefresh = false;
      this.queuedRefreshSilent = true;
      await this.performSingleRefresh(nextSilent);
      if (!this.queuedRefresh) {
        break;
      }
      nextSilent = this.queuedRefreshSilent;
    }
  }

  private async performSingleRefresh(silent: boolean): Promise<void> {
    if (!silent) {
      this.loading = true;
    }
    this.error = null;

    if (this.notebooks.length === 0) {
      const instantNotebooks = getWindowNotebooks();
      if (instantNotebooks.length > 0) {
        this.notebooks = instantNotebooks;
      }
    }

    try {
      if (!silent) {
        this.loadingDetail = this.t("loadingStepNotebooks");
      }
      const nbs = await lsNotebooks();
      this.notebooks = nbs;

      if (nbs.length === 0) {
        this.rawRows = [];
        return;
      }

      if (!silent) {
        this.loadingDetail = this.t("loadingStepSql");
      }
      let sqlRows: RawDocRow[] = [];
      let sqlError: unknown = null;

      const [sqlOutcome, rootEntries] = await Promise.all([
        fetchAllDocsViaSql(nbs.map((n) => n.id)).catch((err) => {
          sqlError = err;
          return [] as RawDocRow[];
        }),
        listNotebookRootFileEntries(nbs),
      ]);
      sqlRows = sqlOutcome;

      let rawFetched = sqlRows;
      let usedTreeFallback = false;
      const incompleteNotebooks = sqlError
        ? nbs
        : findIncompleteSqlNotebooks(nbs, sqlRows, rootEntries);

      if (incompleteNotebooks.length > 0) {
        if (!silent) {
          this.loadingDetail = this.t("loadingStepTreeFallback", { count: 0 });
        }
        try {
          const treeRows = await fetchAllDocsViaFileTree(incompleteNotebooks, {
            maxDocs: 10000,
            seedRootEntries: rootEntries,
            onProgress: (count) => {
              if (!silent && this.loading) {
                this.loadingDetail = this.t("loadingStepTreeFallback", { count });
              }
            },
          });
          if (treeRows.length > 0 || !sqlError) {
            rawFetched = mergeSqlAndTreeRows(sqlRows, treeRows);
            usedTreeFallback = treeRows.length > 0;
            sqlError = null;
          }
        } catch (treeErr) {
          if (!sqlError && rawFetched.length === 0) {
            sqlError = treeErr;
          }
        }
      }

      if (sqlError && rawFetched.length === 0) {
        throw sqlError;
      }

      if (usedTreeFallback) {
        if (this.fallbackReconcileCount < 2) {
          this.fallbackReconcileCount++;
          this.scheduleRefresh(3500);
        }
      } else {
        this.fallbackReconcileCount = 0;
      }

      const prevUpdatedById = new Map<string, string>();
      for (const prevRow of this.rawRows) {
        const prevTs = parseIal(prevRow.ial).updated || prevRow.updated || "";
        if (prevRow.id && prevTs) {
          prevUpdatedById.set(prevRow.id, prevTs);
        }
      }

      const rows = this.applyPendingMoves(
        filterOutDeletedRows(rawFetched, this.getActiveDeletedIds())
      );
      const reconciledDocIds = new Set(sqlRows.map((r) => r.id));
      const overriddenRows = applyPendingAttrOverrides(rows, this.pendingAttrOverrides, {
        canReconcileSql: !sqlError,
        reconciledDocIds,
      });
      // A createDocWithMd call resolves before the SQL index commits; keep the
      // optimistic row until the real one shows up so the new folder never blinks out.
      const nextRows = mergePendingCreates(overriddenRows, this.pendingCreates, {
        reconciledDocIds,
      });

      for (const row of nextRows) {
        const prevTs = prevUpdatedById.get(row.id);
        const nextTs = parseIal(row.ial).updated || row.updated || "";
        if (prevTs && nextTs && prevTs !== nextTs && this.hasPendingAttrForDoc(row.id)) {
          this.copyCachedMetaForUpdated(row.id, prevTs, nextTs);
        }
      }

      this.rawRows = nextRows;

      // Validate against the merged rows so an optimistic (not yet indexed) folder
      // does not get deselected by the background reconcile.
      this.validateSelection(nbs, nextRows);

      // SiYuan indexes creates/moves asynchronously; retry until SQL reports
      // them so the optimistic entries can be dropped without blinking out.
      if (this.pendingCreates.size > 0 || this.pendingMoves.size > 0) {
        this.scheduleRefresh(1200);
      }

      if (!silent) {
        this.dirtyMetaDocIds.clear();
        this.invalidateDocMeta();
      } else if (this.dirtyMetaDocIds.size > 0) {
        const dirty = Array.from(this.dirtyMetaDocIds);
        this.dirtyMetaDocIds.clear();
        this.invalidateDocMeta(dirty);
      }

      // Load previews, feature images, and task counts for currently visible notes
      void this.ensureVisibleMeta();
    } catch (err) {
      this.error = err instanceof Error ? err.message : String(err);
    } finally {
      this.loading = false;
      this.loadingDetail = "";
    }
  }

  private validateSelection(nbs: SiyuanNotebook[], rows: RawDocRow[]): void {
    const sel = this.selection;
    if (sel.kind === "notebook") {
      if (!nbs.some((n) => n.id === sel.notebookId)) {
        this.selection = { kind: "all" };
      }
    } else if (sel.kind === "folder" || sel.kind === "doc") {
      const found = rows.find((r) => r.id === sel.docId);
      if (!found) {
        if (nbs.some((n) => n.id === sel.notebookId)) {
          this.selection = { kind: "notebook", notebookId: sel.notebookId };
        } else {
          this.selection = { kind: "all" };
        }
      } else if (found.path !== sel.path || found.box !== sel.notebookId) {
        this.selection = {
          kind: sel.kind,
          notebookId: found.box,
          docId: found.id,
          path: found.path,
        };
      }
    }
  }

  async ensureVisibleMeta(): Promise<void> {
    const app = this.effectiveAppearance;
    const needPreview = this.config.showPreview;
    const needImage = this.config.showFeatureImage && app.mode === "standard";
    const needTask = this.config.showTaskProgress;
    const needTextStats = app.textCount !== "none";

    const activeFolderNote =
      this.isGroupedView && this.groupedResult
        ? this.groupedResult.folderNote
        : this.filteredResult.folderNote;

    const visibleFolderDocs: DocItem[] = [];
    const seenFolderDocIds = new Set<string>();
    const addFolderDoc = (doc: DocItem | null | undefined) => {
      if (!doc || !doc.id || doc.id.startsWith("nb:") || seenFolderDocIds.has(doc.id)) return;
      seenFolderDocIds.add(doc.id);
      visibleFolderDocs.push(doc);
    };
    addFolderDoc(activeFolderNote);
    if (this.isGroupedView && this.groupedResult) {
      const forceExpand = Boolean(this.searchQuery.trim());
      const walkGroups = (groups: typeof this.groupedResult.groups) => {
        for (const group of groups) {
          addFolderDoc(group.folder);
          if (forceExpand || !this.collapsedListGroupSet.has(group.folder.id)) {
            walkGroups(group.subgroups);
          }
        }
      };
      walkGroups(this.groupedResult.groups);
    }

    if (!needPreview && !needImage && !needTask && !needTextStats && visibleFolderDocs.length === 0) {
      return;
    }

    const candidates: DocItem[] = [];
    const seenCandidateIds = new Set<string>();
    const addCandidate = (doc: DocItem | null | undefined) => {
      if (!doc || !doc.id || seenCandidateIds.has(doc.id)) return;
      seenCandidateIds.add(doc.id);
      candidates.push(doc);
    };
    addCandidate(activeFolderNote);
    for (const note of this.visibleListNotes) {
      addCandidate(note);
    }

    const previewIds: string[] = [];
    const previewKeyById = new Map<string, string>();
    const imageIds: string[] = [];
    const imageKeyById = new Map<string, string>();
    const taskIds: string[] = [];
    const taskKeyById = new Map<string, string>();
    const textStatsIds: string[] = [];
    const textStatsKeyById = new Map<string, string>();
    const hasContentIds: string[] = [];
    const hasContentKeyById = new Map<string, string>();

    const flags = this.previewFlagsKey;

    for (const doc of visibleFolderDocs) {
      const baseKey = `${doc.id}:${doc.updated}`;
      if (!this.hasContentCache.has(baseKey) && !this.hasContentPendingKeys.has(baseKey)) {
        this.hasContentPendingKeys.add(baseKey);
        hasContentIds.push(doc.id);
        hasContentKeyById.set(doc.id, baseKey);
      }
    }

    for (const doc of candidates) {
      const baseKey = `${doc.id}:${doc.updated}`;
      if (needPreview && previewIds.length < 120) {
        const pKey = `${baseKey}:${flags}`;
        if (!this.previewCache.has(pKey) && !this.previewPendingKeys.has(pKey)) {
          this.previewPendingKeys.add(pKey);
          previewIds.push(doc.id);
          previewKeyById.set(doc.id, pKey);
        }
      }
      if (needImage && !doc.titleImgUrl && imageIds.length < 120) {
        if (!this.imageCache.has(baseKey) && !this.imagePendingKeys.has(baseKey)) {
          this.imagePendingKeys.add(baseKey);
          imageIds.push(doc.id);
          imageKeyById.set(doc.id, baseKey);
        }
      }
      if (needTask && taskIds.length < 120) {
        if (!this.taskCache.has(baseKey) && !this.taskPendingKeys.has(baseKey)) {
          this.taskPendingKeys.add(baseKey);
          taskIds.push(doc.id);
          taskKeyById.set(doc.id, baseKey);
        }
      }
      if (needTextStats && textStatsIds.length < 120) {
        if (!this.textStatsCache.has(baseKey) && !this.textStatsPendingKeys.has(baseKey)) {
          this.textStatsPendingKeys.add(baseKey);
          textStatsIds.push(doc.id);
          textStatsKeyById.set(doc.id, baseKey);
        }
      }
      if (
        (!needPreview || previewIds.length >= 120) &&
        (!needImage || imageIds.length >= 120) &&
        (!needTask || taskIds.length >= 120) &&
        (!needTextStats || textStatsIds.length >= 120)
      ) {
        break;
      }
    }

    if (
      previewIds.length === 0 &&
      imageIds.length === 0 &&
      taskIds.length === 0 &&
      textStatsIds.length === 0 &&
      hasContentIds.length === 0
    ) {
      return;
    }

    let discoveredFolderWithContent = false;
    try {
      const fetched = await fetchDocMetaBatchViaSql({
        previewDocIds: previewIds,
        skipHeadings: this.config.skipHeadingsInPreview,
        skipCodeBlocks: this.config.skipCodeBlocksInPreview,
        imageDocIds: imageIds,
        taskDocIds: taskIds,
        textStatsDocIds: textStatsIds,
        hasContentDocIds: hasContentIds,
      });

      if (previewIds.length > 0) {
        const nextPreviews = new Map(this.previewCache);
        for (const id of previewIds) {
          const key = previewKeyById.get(id)!;
          nextPreviews.set(key, fetched.previews.get(id) ?? "");
          this.previewPendingKeys.delete(key);
        }
        this.previewCache = nextPreviews;
      }

      if (imageIds.length > 0) {
        const nextImages = new Map(this.imageCache);
        for (const id of imageIds) {
          const key = imageKeyById.get(id)!;
          nextImages.set(key, fetched.images.get(id) ?? "");
          this.imagePendingKeys.delete(key);
        }
        this.imageCache = nextImages;
      }

      if (taskIds.length > 0) {
        const nextTasks = new Map(this.taskCache);
        for (const id of taskIds) {
          const key = taskKeyById.get(id)!;
          const progress = fetched.tasks.get(id);
          if (progress) {
            nextTasks.set(key, progress);
          }
          this.taskPendingKeys.delete(key);
        }
        this.taskCache = nextTasks;
      }

      if (textStatsIds.length > 0) {
        const nextStats = new Map(this.textStatsCache);
        for (const id of textStatsIds) {
          const key = textStatsKeyById.get(id)!;
          nextStats.set(key, fetched.textStats.get(id) ?? { chars: 0, words: 0 });
          this.textStatsPendingKeys.delete(key);
        }
        this.textStatsCache = nextStats;
      }

      if (hasContentIds.length > 0) {
        const nextHasContent = new Map(this.hasContentCache);
        let updated = false;
        for (const id of hasContentIds) {
          const key = hasContentKeyById.get(id)!;
          if (fetched.hasContent.has(id)) {
            const val = fetched.hasContent.get(id)!;
            nextHasContent.set(key, val);
            updated = true;
            if (val) discoveredFolderWithContent = true;
          }
          this.hasContentPendingKeys.delete(key);
        }
        if (updated) {
          this.hasContentCache = nextHasContent;
        }
      }
    } catch {
      for (const key of previewKeyById.values()) this.previewPendingKeys.delete(key);
      for (const key of imageKeyById.values()) this.imagePendingKeys.delete(key);
      for (const key of taskKeyById.values()) this.taskPendingKeys.delete(key);
      for (const key of textStatsKeyById.values()) this.textStatsPendingKeys.delete(key);
      for (const key of hasContentKeyById.values()) this.hasContentPendingKeys.delete(key);
    }

    if (
      discoveredFolderWithContent &&
      (needPreview || needImage || needTask || needTextStats)
    ) {
      void this.ensureVisibleMeta();
    }
  }

  selectTarget(target: SelectionTarget): void {
    this.selection = target;
    // Changing scope dismisses a list multi-selection.
    this.clearDocSelection();
    if (this.isSinglePaneActive) {
      this.mobileView = "list";
    }
    void this.ensureVisibleMeta();
  }

  isDocSelected(docId: string): boolean {
    return this.selectedDocIds.includes(docId);
  }

  clearDocSelection(): void {
    this.selectedDocIds = [];
    this.selectionAnchorId = null;
  }

  selectAllVisibleDocs(): void {
    const ids = this.visibleListNotes.map((doc) => doc.id);
    this.selectedDocIds = ids;
    this.selectionAnchorId = ids[0] ?? null;
  }

  /**
   * Handle a list-card click. Returns true when the click was consumed by
   * multi-selection (the caller must NOT open the document).
   * Ctrl/Cmd toggles one item, Shift selects an inclusive visible range,
   * Alt opens in a split (the old Ctrl behaviour), a plain click opens the doc.
   */
  handleDocClick(docId: string, event: MouseEvent): boolean {
    const modifier = getDocClickModifier(event);
    const next = resolveDocSelection(
      { selectedIds: this.selectedDocIds, anchorId: this.selectionAnchorId },
      docId,
      this.visibleListNotes.map((doc) => doc.id),
      modifier
    );
    this.selectedDocIds = next.selectedIds;
    this.selectionAnchorId = next.anchorId;
    if (modifier === "split") {
      this.openDoc(docId, true);
      return true;
    }
    return modifier !== "single";
  }

  /** All doc ids that should travel together when dragging this card. */
  getDragDocIds(docId: string): string[] {
    if (this.selectedDocIds.length > 1 && this.selectedDocIds.includes(docId)) {
      return [...this.selectedDocIds];
    }
    return [docId];
  }

  openDoc(docId: string, splitRight = false): void {
    this.activeDocId = docId;
    if (this.isMobile) {
      const notebookId =
        this.treeData.docById.get(docId)?.notebookId ??
        this.rawRows.find((r) => r.id === docId)?.box;
      openMobileFileById(this.plugin.app, docId, undefined, undefined, notebookId);
      return;
    }
    void openTab({
      app: this.plugin.app,
      doc: { id: docId },
      position: splitRight ? "right" : undefined,
    });
  }

  onActiveDocChanged(docId?: string | null): void {
    if (!docId || this.activeDocId === docId) return;
    this.activeDocId = docId;

    if (this.config.autoRevealActiveDoc && !this.searchQuery.trim()) {
      this.revealDoc(docId, false);
    }
  }

  revealDoc(docId: string, switchCompactToList = true): void {
    const doc = this.treeData.docById.get(docId);
    if (!doc) return;

    this.workspaceCollapsed = false;
    const nextCollapsed = new Set(this.config.collapsedIds);
    nextCollapsed.delete(`nb:${doc.notebookId}`);
    for (const ancId of doc.ancestorIds) {
      nextCollapsed.delete(ancId);
    }

    const scopeCollapseKey = doc.parentDocId
      ? `root:${doc.parentDocId}`
      : `root:nb:${doc.notebookId}`;
    const patch: Partial<NavigatorConfig> = {};
    if (nextCollapsed.size !== this.config.collapsedIds.length) {
      patch.collapsedIds = Array.from(nextCollapsed);
    }
    if (this.config.collapsedListGroupIds.includes(scopeCollapseKey)) {
      patch.collapsedListGroupIds = this.config.collapsedListGroupIds.filter(
        (id) => id !== scopeCollapseKey
      );
    }
    if (Object.keys(patch).length > 0) {
      this.updateConfig(patch);
    }

    let targetFolder: DocItem | undefined;
    for (let i = doc.ancestorIds.length - 1; i >= 0; i--) {
      const ancId = doc.ancestorIds[i];
      if (!this.treeData.folderNodeById.has(ancId)) continue;
      const ancDoc = this.treeData.docById.get(ancId);
      if (ancDoc) {
        targetFolder = ancDoc;
        break;
      }
    }
    if (targetFolder) {
      this.selection = {
        kind: "folder",
        notebookId: targetFolder.notebookId,
        docId: targetFolder.id,
        path: targetFolder.path,
      };
    } else if (this.config.showNotebookDocsInTree) {
      const rootDocId = doc.ancestorIds[0] ?? doc.id;
      const rootDoc = this.treeData.docById.get(rootDocId) ?? doc;
      if (!isDocFolder(rootDoc, this.forcedDocSet)) {
        this.selection = {
          kind: "doc",
          notebookId: rootDoc.notebookId,
          docId: rootDoc.id,
          path: rootDoc.path,
        };
      } else {
        this.selection = { kind: "notebook", notebookId: doc.notebookId };
      }
    } else {
      this.selection = { kind: "notebook", notebookId: doc.notebookId };
    }

    this.activeDocId = docId;
    if (this.isSinglePaneActive && switchCompactToList) {
      this.mobileView = "list";
    }
    this.revealPulse = { docId, seq: ++this.revealSeq };
    void this.ensureVisibleMeta();
  }

  revealCurrentActiveDoc(): void {
    const docId =
      getActiveEditor(false)?.protyle?.block?.rootID ||
      this.activeDocId ||
      "";
    if (!docId) {
      showMessage(this.t("noActiveDoc"), 2500, "info");
      return;
    }
    if (
      this.searchQuery.trim() &&
      !this.filteredResult.notes.some((n) => n.id === docId)
    ) {
      this.searchQuery = "";
    }
    this.revealDoc(docId, true);
  }

  isCollapsed(nodeId: string): boolean {
    return this.collapsedSet.has(nodeId);
  }

  toggleCollapse(nodeId: string): void {
    const next = new Set(this.config.collapsedIds);
    if (next.has(nodeId)) {
      next.delete(nodeId);
    } else {
      next.add(nodeId);
    }
    this.updateConfig({ collapsedIds: Array.from(next) });
  }

  expandNode(nodeId: string): void {
    if (!this.collapsedSet.has(nodeId)) return;
    const next = this.config.collapsedIds.filter((id) => id !== nodeId);
    this.updateConfig({ collapsedIds: next });
  }

  private hasExpandableChildren(n: FolderNode): boolean {
    return (
      n.children.length > 0 ||
      (this.config.showNotebookDocsInTree &&
        n.kind === "notebook" &&
        (n.directDocs?.length ?? 0) > 0)
    );
  }

  collapseAll(): void {
    const ids: string[] = [];
    const visit = (nodes: FolderNode[]) => {
      for (const n of nodes) {
        if (this.hasExpandableChildren(n)) {
          ids.push(n.nodeId);
          visit(n.children);
        }
      }
    };
    visit(this.treeData.notebookNodes);
    this.updateConfig({ collapsedIds: ids });
  }

  toggleWorkspaceCollapsed(): void {
    this.workspaceCollapsed = !this.workspaceCollapsed;
  }

  hasExpandedTreeNodes(): boolean {
    if (this.workspaceCollapsed) return false;
    const visit = (nodes: FolderNode[]): boolean => {
      for (const n of nodes) {
        if (this.hasExpandableChildren(n)) {
          if (!this.collapsedSet.has(n.nodeId)) return true;
          if (visit(n.children)) return true;
        }
      }
      return false;
    };
    return visit(this.treeData.notebookNodes);
  }

  toggleExpandCollapseAll(): void {
    if (this.hasExpandedTreeNodes()) {
      this.collapseAll();
    } else {
      this.workspaceCollapsed = false;
      this.updateConfig({ collapsedIds: [] });
    }
  }

  toggleDualPane(): void {
    const next = !this.config.dualPane;
    this.updateConfig({ dualPane: next });
    if (!next) {
      this.mobileView = "nav";
    }
  }

  toggleShowHiddenItems(): void {
    this.updateConfig({ showHiddenItems: !this.config.showHiddenItems });
  }

  isNodeHidden(nodeId: string): boolean {
    return this.hiddenNodeSet.has(nodeId);
  }

  isFavorited(id: string): boolean {
    return this.favoriteSet.has(id);
  }

  toggleFavorite(id: string): void {
    if (!id) return;
    const exists = this.favoriteSet.has(id);
    const next = exists
      ? this.config.favoriteIds.filter((item) => item !== id)
      : [...this.config.favoriteIds, id];
    this.updateConfig({ favoriteIds: next });
  }

  toggleHideNode(nodeId: string): void {
    const next = new Set(this.config.hiddenNodeIds);
    if (next.has(nodeId)) {
      next.delete(nodeId);
    } else {
      next.add(nodeId);
    }
    this.updateConfig({ hiddenNodeIds: Array.from(next) });
  }

  toggleCalendar(): void {
    this.updateConfig({ showCalendar: !this.config.showCalendar });
  }

  toggleSearchBar(): void {
    const next = !this.config.showSearchBar;
    this.updateConfig({ showSearchBar: next });
    if (!next) {
      this.searchQuery = "";
    }
  }

  setCurrentAppearancePatch(patch: Partial<FolderAppearanceOverride>): void {
    const globalPatch: Partial<NavigatorConfig> = {};
    if (patch.mode !== undefined) globalPatch.listMode = patch.mode;
    if (patch.titleRows !== undefined) globalPatch.fileNameRows = patch.titleRows;
    if (patch.previewRows !== undefined) globalPatch.previewRows = patch.previewRows;
    if (patch.textCount !== undefined) globalPatch.textCountDisplay = patch.textCount;
    if (Object.keys(this.config.folderAppearances).length > 0) {
      globalPatch.folderAppearances = {};
    }
    this.updateConfig(globalPatch);
    void this.ensureVisibleMeta();
  }

  resetCurrentAppearance(): void {
    this.updateConfig({
      listMode: DEFAULT_CONFIG.listMode,
      fileNameRows: DEFAULT_CONFIG.fileNameRows,
      previewRows: DEFAULT_CONFIG.previewRows,
      textCountDisplay: DEFAULT_CONFIG.textCountDisplay,
      folderAppearances: {},
    });
    void this.ensureVisibleMeta();
  }

  resetSubfolderAppearances(): void {
    if (Object.keys(this.config.folderAppearances).length > 0) {
      this.updateConfig({ folderAppearances: {} });
      void this.ensureVisibleMeta();
    }
  }

  setTextCountDisplay(textCountDisplay: TextCountDisplay): void {
    this.updateConfig({ textCountDisplay });
    if (textCountDisplay !== "none") {
      void this.ensureVisibleMeta();
    }
  }

  setLeftPaneWidth(width: number): void {
    const clamped = Math.max(140, Math.min(420, Math.round(width)));
    this.updateConfig({ leftPaneWidth: clamped });
  }

  setTopPaneHeight(height: number): void {
    const clamped = Math.max(120, Math.min(520, Math.round(height)));
    this.updateConfig({ topPaneHeight: clamped });
  }

  setSortBy(sortBy: SortOrder): void {
    this.updateConfig({ sortBy });
  }

  setNavSortBy(navSortBy: NavSortOrder): void {
    this.updateConfig({ navSortBy });
  }

  setNoteGrouping(noteGrouping: NoteGroupingMode): void {
    this.updateConfig({
      noteGrouping,
      groupBySubfolder: noteGrouping === "folder",
    });
    void this.ensureVisibleMeta();
  }

  setListMode(listMode: ListDensityMode): void {
    this.updateConfig({ listMode });
    if (listMode === "standard") {
      void this.ensureVisibleMeta();
    }
  }

  setDualPaneOrientation(dualPaneOrientation: DualPaneOrientation): void {
    this.updateConfig({ dualPaneOrientation });
  }

  setDesktopBackground(desktopBackground: DesktopBackgroundMode): void {
    this.updateConfig({ desktopBackground });
  }

  setNavRainbowMode(navRainbowMode: NavRainbowMode): void {
    this.updateConfig({ navRainbowMode });
  }

  setNavExpandMode(navExpandMode: NavExpandMode): void {
    this.updateConfig({ navExpandMode });
  }

  setFeatureImageSize(featureImageSize: FeatureImageSize): void {
    this.updateConfig({ featureImageSize });
  }

  toggleNavToolbarButton(key: keyof NavToolbarButtonsConfig): void {
    this.updateConfig({
      navToolbarButtons: {
        ...this.config.navToolbarButtons,
        [key]: !this.config.navToolbarButtons[key],
      },
    });
  }

  toggleListToolbarButton(key: keyof ListToolbarButtonsConfig): void {
    this.updateConfig({
      listToolbarButtons: {
        ...this.config.listToolbarButtons,
        [key]: !this.config.listToolbarButtons[key],
      },
    });
  }

  resetConfig(): void {
    this.updateConfig({
      ...DEFAULT_CONFIG,
      navToolbarButtons: { ...DEFAULT_CONFIG.navToolbarButtons },
      listToolbarButtons: { ...DEFAULT_CONFIG.listToolbarButtons },
      collapsedIds: this.config.collapsedIds,
      collapsedListGroupIds: this.config.collapsedListGroupIds,
    });
    void this.ensureVisibleMeta();
  }

  minimizeDock(): void {
    const leftDock = window.siyuan?.layout?.leftDock;
    if (!leftDock) return;
    if (this.dockType) {
      leftDock.toggleModel(this.dockType, false);
    } else {
      leftDock.hideDock();
    }
  }

  async createNewNotebook(name: string): Promise<boolean> {
    const clean = name.trim();
    if (!clean) return false;
    try {
      const nb = await createNotebook(clean);
      showMessage(this.t("createNotebookSuccess", { name: nb.name || clean }), 2500, "info");
      await this.refresh(true);
      this.selectTarget({ kind: "notebook", notebookId: nb.id });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("createNotebookFailed", { msg }), 5000, "error");
      return false;
    }
  }

  async importNotebookFile(file: File): Promise<boolean> {
    try {
      await importSYNotebook(file);
      showMessage(this.t("importNotebookSuccess"), 2500, "info");
      await this.refresh(true);
      this.scheduleRefresh(1000);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("importNotebookFailed", { msg }), 5000, "error");
      return false;
    }
  }

  async triggerRebuildIndex(): Promise<void> {
    try {
      await rebuildDataIndex();
      showMessage(this.t("rebuildIndexStarted"), 3000, "info");
      this.scheduleRefresh(1200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("rebuildIndexFailed", { msg }), 5000, "error");
    }
  }

  toggleIncludeSubdocs(): void {
    this.updateConfig({ includeSubdocs: !this.config.includeSubdocs });
    void this.ensureVisibleMeta();
  }

  toggleGroupBySubfolder(): void {
    const nextGrouping: NoteGroupingMode =
      this.config.noteGrouping === "folder" ? "none" : "folder";
    this.setNoteGrouping(nextGrouping);
  }

  isListGroupCollapsed(docId: string): boolean {
    return this.collapsedListGroupSet.has(docId);
  }

  toggleListGroupCollapse(docId: string): void {
    const next = new Set(this.config.collapsedListGroupIds);
    const expanding = next.has(docId);
    if (expanding) {
      next.delete(docId);
    } else {
      next.add(docId);
    }
    this.updateConfig({ collapsedListGroupIds: Array.from(next) });
    if (expanding) {
      void this.ensureVisibleMeta();
    }
  }

  toggleViewOption(
    key:
      | "showPreview"
      | "showDate"
      | "showTags"
      | "hideNotebookRootDoc"
      | "autoRevealActiveDoc"
      | "showFeatureImage"
      | "showTaskProgress"
      | "showQuickActions"
      | "stickyGroupHeaders"
      | "skipHeadingsInPreview"
      | "skipCodeBlocksInPreview"
      | "showIndentGuides"
      | "listShowIndentGuides"
      | "showNoteCount"
      | "separateNoteCounts"
      | "showNotebookDocsInTree"
      | "showShortcutsSection"
      | "showShortcutAll"
      | "showShortcutPinned"
      | "showShortcutRecent"
      | "showShortcutFavorites"
      | "showNotebookSection"
      | "showTagsSection"
      | "showUntagged"
      | "confirmBeforeDelete"
  ): void {
    const nextVal = !this.config[key];
    this.updateConfig({ [key]: nextVal });
    if (
      key === "showPreview" ||
      key === "showFeatureImage" ||
      key === "showTaskProgress" ||
      key === "skipHeadingsInPreview" ||
      key === "skipCodeBlocksInPreview"
    ) {
      void this.ensureVisibleMeta();
    }
  }

  isForcedDoc(docId: string): boolean {
    return this.forcedDocSet.has(docId);
  }

  addForcedDoc(rawInput: string, options?: { notify?: boolean }): boolean {
    const id = extractSiyuanDocId(rawInput);
    if (!id) return false;
    if (this.forcedDocSet.has(id)) return false;

    const currentDoc = this.treeData.docById.get(id);
    this.updateConfig({
      forcedDocIds: [...this.config.forcedDocIds, id],
    });

    if (this.selection.kind === "folder" && this.selection.docId === id) {
      let fallbackFolder: DocItem | undefined;
      if (currentDoc) {
        for (let i = currentDoc.ancestorIds.length - 1; i >= 0; i--) {
          const ancId = currentDoc.ancestorIds[i];
          if (ancId === id || !this.treeData.folderNodeById.has(ancId)) continue;
          const ancDoc = this.treeData.docById.get(ancId);
          if (ancDoc) {
            fallbackFolder = ancDoc;
            break;
          }
        }
      }
      if (fallbackFolder) {
        this.selection = {
          kind: "folder",
          notebookId: fallbackFolder.notebookId,
          docId: fallbackFolder.id,
          path: fallbackFolder.path,
        };
      } else {
        this.selection = { kind: "notebook", notebookId: this.selection.notebookId };
      }
    }

    if (options?.notify) {
      const title = currentDoc?.title || id;
      showMessage(this.t("treatedAsDocumentToast", { title }), 2500, "info");
    }
    return true;
  }

  removeForcedDoc(docId: string, options?: { notify?: boolean }): boolean {
    if (!this.forcedDocSet.has(docId)) return false;
    const next = this.config.forcedDocIds.filter((id) => id !== docId);
    this.updateConfig({ forcedDocIds: next });
    const doc = this.treeData.docById.get(docId);
    if (
      this.selection.kind === "doc" &&
      this.selection.docId === docId &&
      doc &&
      (doc.subFileCount > 0 || doc.isExplicitFolder)
    ) {
      this.selection = {
        kind: "folder",
        notebookId: doc.notebookId,
        docId: doc.id,
        path: doc.path,
      };
    }
    if (options?.notify) {
      const title = doc?.title || docId;
      showMessage(this.t("restoredAsFolderToast", { title }), 2500, "info");
    }
    return true;
  }

  updateConfig(patch: Partial<NavigatorConfig>): void {
    this.config = { ...this.config, ...patch };
    if (patch.docOrder !== undefined) setCustomDocOrder(this.config.docOrder);
    if (this.settingsEditSnapshot !== null) return;
    this.settings.stage(patch);
    if (this.saveConfigTimer !== null) {
      window.clearTimeout(this.saveConfigTimer);
    }
    this.saveConfigTimer = window.setTimeout(() => {
      this.saveConfigTimer = null;
      void this.syncSettings();
    }, 150);
  }

  resolveCreateTarget(): { notebookId: string; parentDoc?: DocItem } | null {
    const sel = this.selection;
    if (sel.kind === "folder" || sel.kind === "doc") {
      const parentDoc = this.treeData.docById.get(sel.docId);
      if (parentDoc) {
        return { notebookId: sel.notebookId, parentDoc };
      }
    }
    if (sel.kind === "notebook") {
      return { notebookId: sel.notebookId };
    }
    if (this.activeDocId) {
      const active = this.treeData.docById.get(this.activeDocId);
      if (active) {
        return { notebookId: active.notebookId };
      }
    }
    const firstNb = this.notebooks[0];
    return firstNb ? { notebookId: firstNb.id } : null;
  }

  private isCreateDocAtTop(): boolean {
    const ft = (
      window as unknown as {
        siyuan?: { config?: { fileTree?: { createDocAtTop?: boolean } } };
      }
    ).siyuan?.config?.fileTree;
    return Boolean(ft?.createDocAtTop);
  }

  async createNote(
    title?: string,
    explicitTarget?: { notebookId: string; parentDoc?: DocItem },
    markAsFolder = false
  ): Promise<string | null> {
    const target = explicitTarget ?? this.resolveCreateTarget();
    if (!target) {
      showMessage(this.t("noOpenNotebooks"), 4000, "error");
      return null;
    }

    const baseTitle =
      (title ?? "").trim() ||
      (markAsFolder ? this.t("newFolderDefaultName") : this.t("newNoteDefaultName"));
    const rawParentHpath = target.parentDoc ? target.parentDoc.hpath.replace(/\/+$/, "") : "";
    const parentHpath =
      rawParentHpath && !rawParentHpath.startsWith("/") ? `/${rawParentHpath}` : rawParentHpath;
    const targetHpath = `${parentHpath}/${baseTitle}`;

    try {
      const newDocId = await createDocWithMd(
        target.notebookId,
        targetHpath,
        "",
        target.parentDoc?.id
      );

      // Compute sibling order before inserting the optimistic row so newly
      // created docs/folders land cleanly at top or bottom per SiYuan config.
      const parentId = target.parentDoc?.id ?? null;
      const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
      const siblings = this.docs
        .filter(
          (d) =>
            d.notebookId === target.notebookId &&
            d.parentDocId === parentId &&
            d.id !== newDocId
        )
        .sort((a, b) => {
          const ao = this.config.docOrder[a.id];
          const bo = this.config.docOrder[b.id];
          if (ao !== undefined && bo !== undefined) return ao - bo;
          if (ao !== undefined) return -1;
          if (bo !== undefined) return 1;
          return collator.compare(a.title, b.title);
        });
      const nextDocOrder = computeInsertedDocOrder(
        this.config.docOrder,
        siblings.map((d) => d.id),
        newDocId,
        this.isCreateDocAtTop()
      );
      this.updateConfig({ docOrder: nextDocOrder });

      // Show the new node immediately. A full refresh (SQL + possible file-tree
      // fallback) can take seconds, so it must never be awaited before the tree
      // updates. Build an optimistic row from values we already know.
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const ts =
        `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
        `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const docPath = target.parentDoc
        ? `${target.parentDoc.path.replace(/\.sy$/i, "")}/${newDocId}.sy`
        : `/${newDocId}.sy`;
      const optimisticRow: RawDocRow = {
        id: newDocId,
        box: target.notebookId,
        path: docPath,
        hpath: targetHpath,
        content: baseTitle,
        created: ts,
        updated: ts,
        ial: markAsFolder ? `{: id="${newDocId}" custom-nn-folder="1"}` : `{: id="${newDocId}"}`,
      };

      if (!this.rawRows.some((r) => r.id === newDocId)) {
        this.rawRows = [optimisticRow, ...this.rawRows];
      }
      this.pendingCreates.set(newDocId, {
        docId: newDocId,
        row: optimisticRow,
        expiresAt: Date.now() + 20000,
      });

      // Only expand left-tree parent nodes when creating a folder; creating a
      // regular document must not disturb the navigation tree collapse state.
      if (markAsFolder) {
        if (target.parentDoc) {
          this.expandNode(`nb:${target.notebookId}`);
          this.expandNode(target.parentDoc.id);
        } else {
          this.expandNode(`nb:${target.notebookId}`);
        }
      }

      // Select / open immediately instead of waiting for kernel round-trips.
      if (markAsFolder) {
        const created = this.treeData.docById.get(newDocId);
        this.selectTarget({
          kind: "folder",
          notebookId: created?.notebookId ?? target.notebookId,
          docId: newDocId,
          path: created?.path ?? docPath,
        });
      } else {
        this.openDoc(newDocId);
      }

      // Persist the folder flag in the background. The optimistic row already
      // carries it, and a pending override keeps it applied until the SQL index
      // reflects the attribute (otherwise a fast refresh could turn the folder
      // back into a plain document for a moment).
      if (markAsFolder) {
        this.pendingAttrOverrides.set(`${newDocId}:custom-nn-folder`, {
          docId: newDocId,
          key: "custom-nn-folder",
          value: "1",
          expiresAt: Date.now() + 20000,
        });
        void setBlockAttrs(newDocId, { "custom-nn-folder": "1" }).catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          showMessage(msg, 4000, "error");
        });
      }

      // Reconcile with the kernel later, without blocking the UI.
      this.scheduleRefresh(800);

      return newDocId;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("createFailed", { msg }), 5000, "error");
      return null;
    }
  }

  async renameDocument(doc: DocItem, newTitle: string): Promise<boolean> {
    const clean = newTitle.trim();
    if (!clean || clean === doc.title) return false;
    try {
      await renameDoc(doc.notebookId, doc.path, clean);
      this.rawRows = this.rawRows.map((r) => {
        if (r.id !== doc.id) return r;
        const slashIdx = r.hpath.lastIndexOf("/");
        const nextHpath = slashIdx >= 0 ? `${r.hpath.slice(0, slashIdx + 1)}${clean}` : `/${clean}`;
        return { ...r, content: clean, hpath: nextHpath };
      });
      this.scheduleRefresh(600);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("renameFailed", { msg }), 5000, "error");
      return false;
    }
  }

  getSelectedDocs(): DocItem[] {
    return this.selectedDocIds
      .map((id) => this.treeData.docById.get(id))
      .filter((d): d is DocItem => Boolean(d));
  }

  async deleteDocument(doc: DocItem): Promise<boolean> {
    try {
      await removeDoc(doc.notebookId, doc.path);
      this.handleExternalRemoveDocs([doc.id]);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("deleteFailed", { msg }), 5000, "error");
      return false;
    }
  }

  async deleteDocuments(docs: DocItem[]): Promise<number> {
    const targets = filterTopLevelDeleteDocs(docs);
    if (targets.length === 0) return 0;

    const deletedIds: string[] = [];
    let firstError: string | null = null;
    for (const doc of targets) {
      try {
        await removeDoc(doc.notebookId, doc.path);
        deletedIds.push(doc.id);
      } catch (err) {
        if (!firstError) {
          firstError = err instanceof Error ? err.message : String(err);
        }
      }
    }

    if (deletedIds.length > 0) {
      this.clearDocSelection();
      this.handleExternalRemoveDocs(deletedIds);
      if (targets.length > 1) {
        showMessage(this.t("batchDeleteSuccess", { count: deletedIds.length }), 2500, "info");
      }
    }
    if (firstError) {
      showMessage(this.t("deleteFailed", { msg: firstError }), 5000, "error");
    }
    return deletedIds.length;
  }

  markDocMetaDirty(docId?: string | null): void {
    const activeEditorRootId = getActiveEditor(false)?.protyle?.block?.rootID;
    for (const id of [docId, this.activeDocId, activeEditorRootId]) {
      if (typeof id === "string" && id) {
        this.dirtyMetaDocIds.add(id);
      }
    }
  }

  private hasPendingAttrForDoc(docId: string): boolean {
    for (const entry of this.pendingAttrOverrides.values()) {
      if (entry.docId === docId) return true;
    }
    return false;
  }

  private invalidateDocMeta(docIds?: Iterable<string>): void {
    if (!docIds) {
      if (this.previewCache.size > 0) this.previewCache = new Map();
      if (this.imageCache.size > 0) this.imageCache = new Map();
      if (this.taskCache.size > 0) this.taskCache = new Map();
      if (this.textStatsCache.size > 0) this.textStatsCache = new Map();
      if (this.hasContentCache.size > 0) this.hasContentCache = new Map();
      return;
    }

    const prefixes = Array.from(new Set(docIds))
      .filter(Boolean)
      .map((id) => `${id}:`);
    if (prefixes.length === 0) return;

    const prune = <T>(cache: Map<string, T>): Map<string, T> => {
      let next: Map<string, T> | null = null;
      for (const key of cache.keys()) {
        if (prefixes.some((p) => key.startsWith(p))) {
          if (!next) next = new Map(cache);
          next.delete(key);
        }
      }
      return next ?? cache;
    };

    const nextPreview = prune(this.previewCache);
    if (nextPreview !== this.previewCache) this.previewCache = nextPreview;
    const nextImage = prune(this.imageCache);
    if (nextImage !== this.imageCache) this.imageCache = nextImage;
    const nextTask = prune(this.taskCache);
    if (nextTask !== this.taskCache) this.taskCache = nextTask;
    const nextStats = prune(this.textStatsCache);
    if (nextStats !== this.textStatsCache) this.textStatsCache = nextStats;
    const nextHasContent = prune(this.hasContentCache);
    if (nextHasContent !== this.hasContentCache) this.hasContentCache = nextHasContent;
  }

  private copyCachedMetaForUpdated(docId: string, oldUpdated: string, newUpdated: string): void {
    if (!oldUpdated || !newUpdated || oldUpdated === newUpdated) return;
    const oldBase = `${docId}:${oldUpdated}`;
    const newBase = `${docId}:${newUpdated}`;

    const oldPreviewKey = `${oldBase}:${this.previewFlagsKey}`;
    const newPreviewKey = `${newBase}:${this.previewFlagsKey}`;
    const cachedPreview = this.previewCache.get(oldPreviewKey);
    if (cachedPreview !== undefined && !this.previewCache.has(newPreviewKey)) {
      const next = new Map(this.previewCache);
      next.set(newPreviewKey, cachedPreview);
      this.previewCache = next;
    }

    const cachedImage = this.imageCache.get(oldBase);
    if (cachedImage !== undefined && !this.imageCache.has(newBase)) {
      const next = new Map(this.imageCache);
      next.set(newBase, cachedImage);
      this.imageCache = next;
    }

    const cachedTask = this.taskCache.get(oldBase);
    if (cachedTask !== undefined && !this.taskCache.has(newBase)) {
      const next = new Map(this.taskCache);
      next.set(newBase, cachedTask);
      this.taskCache = next;
    }

    const cachedStats = this.textStatsCache.get(oldBase);
    if (cachedStats !== undefined && !this.textStatsCache.has(newBase)) {
      const next = new Map(this.textStatsCache);
      next.set(newBase, cachedStats);
      this.textStatsCache = next;
    }

    const cachedHasContent = this.hasContentCache.get(oldBase);
    if (cachedHasContent !== undefined && !this.hasContentCache.has(newBase)) {
      const next = new Map(this.hasContentCache);
      next.set(newBase, cachedHasContent);
      this.hasContentCache = next;
    }
  }

  private async setCustomDocAttr(docId: string, key: string, value: string): Promise<void> {
    const lockKey = `${docId}:${key}`;
    if (this.pendingAttrInFlight.has(lockKey)) return;
    this.pendingAttrInFlight.add(lockKey);

    try {
      await setBlockAttrs(docId, { [key]: value });
      const latestAttrs = await getBlockAttrs(docId).catch(() => null);
      const nextUpdated =
        latestAttrs?.updated && typeof latestAttrs.updated === "string"
          ? latestAttrs.updated
          : undefined;

      this.pendingAttrOverrides.set(lockKey, {
        docId,
        key,
        value,
        updated: nextUpdated,
        expiresAt: Date.now() + 8000,
      });

      this.rawRows = this.rawRows.map((r) => {
        if (r.id !== docId) return r;
        const prevUpdated = parseIal(r.ial).updated || r.updated || "";
        let nextIal = updateIalAttr(r.ial, key, value);
        let rowUpdated = r.updated;
        if (nextUpdated && nextUpdated > prevUpdated) {
          nextIal = updateIalAttr(nextIal, "updated", nextUpdated);
          rowUpdated = nextUpdated;
          this.copyCachedMetaForUpdated(docId, prevUpdated, nextUpdated);
        }
        return { ...r, ial: nextIal, updated: rowUpdated };
      });
      this.scheduleRefresh(1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(msg, 4000, "error");
    } finally {
      this.pendingAttrInFlight.delete(lockKey);
    }
  }

  async togglePin(doc: DocItem): Promise<void> {
    await this.setCustomDocAttr(doc.id, "custom-nn-pinned", doc.isPinned ? "" : "1");
  }

  async toggleFolderFlag(doc: DocItem): Promise<void> {
    if (!doc.isExplicitFolder && this.isForcedDoc(doc.id)) {
      this.removeForcedDoc(doc.id);
    }
    await this.setCustomDocAttr(doc.id, "custom-nn-folder", doc.isExplicitFolder ? "" : "1");
  }

  async setFolderColor(doc: DocItem, hexColor: string): Promise<void> {
    await this.setCustomDocAttr(doc.id, "custom-nn-color", hexColor);
  }

  /** Write the native `icon` attribute and update the UI optimistically. */
  async setDocIcon(docId: string, icon: string): Promise<void> {
    await this.setCustomDocAttr(docId, "icon", icon);
  }

  /** Notebook icons come from lsNotebooks rather than document IAL. */
  async setNotebookIcon(notebookId: string, icon: string): Promise<void> {
    try {
      await setNotebookIconApi(notebookId, icon);
      this.notebooks = this.notebooks.map((nb) =>
        nb.id === notebookId ? { ...nb, icon } : nb
      );
      this.scheduleRefresh(800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(msg, 4000, "error");
    }
  }

  private saveFolderDrop(target: DocItem, sources: string[], position: "before" | "after") {
    // Keep the drop even when the kernel cannot immediately list the reordered directory.
    const parent = this.treeData.folderNodeById.get(target.parentDocId ?? "nb:" + target.notebookId);
    if (!parent) return;
    const sourceSet = new Set(sources);
    const entries = getNotebookTreeEntries(
      parent,
      this.config.navSortBy,
      this.config.showNotebookDocsInTree
    );
    const ids = entries.flatMap((entry) => {
      const id = entry.kind === "folder" ? entry.node.docId : entry.doc.id;
      return id && !sourceSet.has(id) ? [id] : [];
    });
    const index = ids.indexOf(target.id);
    if (index < 0) return;
    ids.splice(index + Number(position === "after"), 0, ...sources);
    const docOrder = { ...this.config.docOrder };
    ids.forEach((id, rank) => { docOrder[id] = rank; });
    this.updateConfig({ docOrder, navSortBy: "custom" });
  }

  private async captureDocOrder(
    notebookId: string,
    parentPath: string
  ): Promise<Array<{ id: string; path: string }>> {
    try {
      const data = await listDocsByPath(notebookId, parentPath);
      const order: Record<string, number> = { ...this.config.docOrder };
      data.files.forEach((file, index) => {
        order[file.id] = index;
      });
      this.updateConfig({ docOrder: order });
      return data.files;
    } catch {
      // Order capture is best-effort; the kernel order is already persisted
      return [];
    }
  }

  async reorderDocToTarget(
    payload: DragPayload,
    targetDocId: string,
    position: "before" | "after",
    fromTree = false
  ): Promise<void> {
    if (payload.docId === targetDocId) return;
    const draggedDoc = this.treeData.docById.get(payload.docId);
    const targetDoc = this.treeData.docById.get(targetDocId);
    if (!targetDoc || !draggedDoc) return;
    if (targetDoc.ancestorIds.includes(draggedDoc.id)) return;

    const sameParent =
      draggedDoc.notebookId === targetDoc.notebookId &&
      draggedDoc.parentDocId === targetDoc.parentDocId;
    const targetParent = targetDoc.parentDocId
      ? this.treeData.docById.get(targetDoc.parentDocId)
      : undefined;
    const targetFolderPath = targetParent ? targetParent.path : "/";
    const needsRelocate = !sameParent;
    if (needsRelocate) this.beginLocalMove(payload.docId);

    try {
      if (sameParent) {
        await reorderDocs([payload.docId], targetDocId, position);
      } else {
        await moveDocs([draggedDoc.path], targetDoc.notebookId, targetFolderPath);
        await reorderDocs([payload.docId], targetDocId, position);
      }
      if (fromTree) this.saveFolderDrop(targetDoc, [payload.docId], position);
      const files = await this.captureDocOrder(targetDoc.notebookId, targetFolderPath);
      if (needsRelocate) {
        this.expandNode(`nb:${targetDoc.notebookId}`);
        if (targetDoc.parentDocId) this.expandNode(targetDoc.parentDocId);
        this.finishLocalMove(
          payload.docId,
          targetDoc.notebookId,
          targetFolderPath,
          targetParent?.hpath ?? "",
          files
        );
      }
      this.updateConfig(fromTree ? { navSortBy: "custom" } : { sortBy: "custom" });
      showMessage(this.t("moveSuccess", { title: draggedDoc.title }), 2500, "info");
      this.scheduleRefresh(800);
    } catch (err) {
      if (needsRelocate) this.rollbackLocalMove(payload.docId);
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("moveFailed", { msg }), 5000, "error");
    }
  }

  async reorderNotebookToTarget(
    sourceNotebookId: string,
    targetNotebookId: string,
    position: "before" | "after"
  ): Promise<void> {
    if (sourceNotebookId === targetNotebookId) return;
    try {
      const ids = [...this.orderedNotebooks].sort((a,b) => a.sort - b.sort).map(nb => nb.id);
      if (!ids.includes(sourceNotebookId) || !ids.includes(targetNotebookId)) return;
      ids.splice(ids.indexOf(sourceNotebookId), 1);
      ids.splice(ids.indexOf(targetNotebookId) + Number(position === "after"), 0, sourceNotebookId);
      await reorderNotebooks([sourceNotebookId], targetNotebookId, position);
      this.updateConfig({ notebookOrder: ids, navSortBy: "custom" });
      await this.refresh(true);
      this.scheduleRefresh(800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("moveFailed", { msg }), 5000, "error");
    }
  }

  async moveDocumentToTarget(
    payload: DragPayload,
    targetNotebookId: string,
    targetPath: string,
    targetDocId?: string
  ): Promise<void> {
    // Prevent moving into itself or its own descendant
    if (targetDocId) {
      if (payload.docId === targetDocId) return;
      const targetDoc = this.treeData.docById.get(targetDocId);
      if (targetDoc && targetDoc.ancestorIds.includes(payload.docId)) {
        return;
      }
    }

    const draggedDoc = this.treeData.docById.get(payload.docId);
    if (!draggedDoc) return;
    if (draggedDoc.notebookId === targetNotebookId &&
        draggedDoc.parentDocId === (targetDocId ?? null)) return;

    this.beginLocalMove(payload.docId);
    try {
      await moveDocs([draggedDoc.path], targetNotebookId, targetPath);
      this.expandNode(`nb:${targetNotebookId}`);
      if (targetDocId) {
        this.expandNode(targetDocId);
      }
      const parentHpath = targetDocId
        ? this.docs.find((doc) => doc.id === targetDocId)?.hpath ?? ""
        : "";
      const files = await this.captureDocOrder(targetNotebookId, targetPath);
      this.finishLocalMove(payload.docId, targetNotebookId, targetPath, parentHpath, files);
      showMessage(this.t("moveSuccess", { title: draggedDoc.title }), 2500, "info");
      this.scheduleRefresh(800);
    } catch (err) {
      this.rollbackLocalMove(payload.docId);
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("moveFailed", { msg }), 5000, "error");
    }
  }

  private collectDragDocIds(payload: DragPayload): string[] {
    return [payload.docId, ...(Array.isArray(payload.extraDocIds) ? payload.extraDocIds : [])].filter(Boolean);
  }

  private getAncestorsMap(): Map<string, string[]> {
    const map = new Map<string, string[]>();
    for (const doc of this.docs) map.set(doc.id, doc.ancestorIds);
    return map;
  }

  /** Resolve every doc carried by a batch drag, dropping invalid destinations. */
  private resolveBatchSources(payload: DragPayload, targetDocId?: string): DocItem[] {
    const ids = filterBatchMoveIds(
      this.collectDragDocIds(payload),
      targetDocId,
      this.getAncestorsMap()
    );
    const sources: DocItem[] = [];
    for (const id of ids) {
      const doc = this.treeData.docById.get(id);
      if (doc) sources.push(doc);
    }
    // Moving a folder already moves its descendants; keep only top-level sources
    // so a Shift range that spans a parent and its child is handled once.
    const sourceIds = new Set(sources.map((doc) => doc.id));
    return sources.filter((doc) => !doc.ancestorIds.some((ancId) => sourceIds.has(ancId)));
  }

  /** Batch reorder (drag onto a card). A single source delegates to the original. */
  async reorderDocsToTarget(
    payload: DragPayload,
    targetDocId: string,
    position: "before" | "after",
    fromTree = false
  ): Promise<void> {
    if (this.collectDragDocIds(payload).length <= 1) {
      return this.reorderDocToTarget(payload, targetDocId, position, fromTree);
    }
    const targetDoc = this.treeData.docById.get(targetDocId);
    if (!targetDoc) return;
    const sources = this.resolveBatchSources(payload, targetDocId);
    if (sources.length === 0) return;

    const targetParent = targetDoc.parentDocId
      ? this.treeData.docById.get(targetDoc.parentDocId)
      : undefined;
    const targetFolderPath = targetParent ? targetParent.path : "/";
    const relocate = sources.filter(
      (doc) =>
        doc.notebookId !== targetDoc.notebookId || doc.parentDocId !== targetDoc.parentDocId
    );

    for (const doc of relocate) this.beginLocalMove(doc.id);
    try {
      if (relocate.length > 0) {
        await moveDocs(relocate.map((doc) => doc.path), targetDoc.notebookId, targetFolderPath);
      }
      await reorderDocs(sources.map((doc) => doc.id), targetDocId, position);
      if (fromTree) this.saveFolderDrop(targetDoc, sources.map(doc => doc.id), position);
      const files = await this.captureDocOrder(targetDoc.notebookId, targetFolderPath);
      if (relocate.length > 0) {
        this.expandNode(`nb:${targetDoc.notebookId}`);
        if (targetDoc.parentDocId) this.expandNode(targetDoc.parentDocId);
        const parentHpath = targetParent?.hpath ?? "";
        for (const doc of relocate) {
          this.finishLocalMove(
            doc.id,
            targetDoc.notebookId,
            targetFolderPath,
            parentHpath,
            files
          );
        }
      }
      this.updateConfig(fromTree ? { navSortBy: "custom" } : { sortBy: "custom" });
      showMessage(this.t("batchMoveSuccess", { count: sources.length }), 2500, "info");
      this.clearDocSelection();
      this.scheduleRefresh(800);
    } catch (err) {
      for (const doc of relocate) this.rollbackLocalMove(doc.id);
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("moveFailed", { msg }), 5000, "error");
    }
  }

  /** Batch move into a folder. A single source delegates to the original. */
  async moveDocsToTarget(
    payload: DragPayload,
    targetNotebookId: string,
    targetPath: string,
    targetDocId?: string
  ): Promise<void> {
    if (this.collectDragDocIds(payload).length <= 1) {
      return this.moveDocumentToTarget(payload, targetNotebookId, targetPath, targetDocId);
    }
    const sources = this.resolveBatchSources(payload, targetDocId);
    const movable = sources.filter((doc) => {
      const alreadyDirectChild =
        doc.notebookId === targetNotebookId &&
        ((targetDocId && doc.parentDocId === targetDocId) ||
          (!targetDocId && doc.parentDocId === null));
      return !alreadyDirectChild;
    });
    if (movable.length === 0) return;

    for (const doc of movable) this.beginLocalMove(doc.id);
    try {
      await moveDocs(movable.map((doc) => doc.path), targetNotebookId, targetPath);
      this.expandNode(`nb:${targetNotebookId}`);
      if (targetDocId) this.expandNode(targetDocId);
      const parentHpath = targetDocId
        ? this.docs.find((doc) => doc.id === targetDocId)?.hpath ?? ""
        : "";
      const files = await this.captureDocOrder(targetNotebookId, targetPath);
      for (const doc of movable) {
        this.finishLocalMove(doc.id, targetNotebookId, targetPath, parentHpath, files);
      }
      showMessage(this.t("batchMoveSuccess", { count: movable.length }), 2500, "info");
      this.clearDocSelection();
      this.scheduleRefresh(800);
    } catch (err) {
      for (const doc of movable) this.rollbackLocalMove(doc.id);
      const msg = err instanceof Error ? err.message : String(err);
      showMessage(this.t("moveFailed", { msg }), 5000, "error");
    }
  }

  /** Move explicit documents (from context menu or picker) into a folder or notebook root. */
  async moveSpecificDocsTo(
    docs: DocItem[],
    notebookId: string,
    targetPath: string,
    targetDocId?: string
  ): Promise<void> {
    const uniqueIds = Array.from(new Set(docs.map((doc) => doc.id).filter(Boolean)));
    const primary = uniqueIds.length ? this.treeData.docById.get(uniqueIds[0]) : undefined;
    if (!primary) return;
    const payload: DragPayload = {
      kind: "doc",
      docId: primary.id,
      notebookId: primary.notebookId,
      path: primary.path,
      title: primary.title || this.t("untitledNote"),
      extraDocIds: uniqueIds.length > 1 ? uniqueIds.slice(1) : undefined,
    };
    const touchesSelection = uniqueIds.some((id) => this.selectedDocIds.includes(id));
    await this.moveDocsToTarget(payload, notebookId, targetPath, targetDocId);
    if (touchesSelection && this.selectedDocIds.length > 0) {
      this.clearDocSelection();
    }
  }

  /** Move the current multi-selection into a folder chosen in the picker dialog. */
  async moveSelectedDocsTo(
    notebookId: string,
    targetPath: string,
    targetDocId?: string
  ): Promise<void> {
    await this.moveSpecificDocsTo(this.getSelectedDocs(), notebookId, targetPath, targetDocId);
  }

  /** Copy one or more documents (with subtrees) into a target folder or notebook root. */
  async copyDocsToTarget(
    docs: DocItem[],
    targetNotebookId: string,
    targetPath: string,
    targetDocId?: string
  ): Promise<number> {
    const sources = filterTopLevelDeleteDocs(docs);
    if (sources.length === 0) return 0;

    // Snapshot existing parent->children relations before creating duplicates so
    // the recursive fallback never traverses freshly created copies.
    const childrenByParentId = new Map<string, DocItem[]>();
    for (const doc of this.docs) {
      if (!doc.parentDocId) continue;
      const list = childrenByParentId.get(doc.parentDocId);
      if (list) {
        list.push(doc);
      } else {
        childrenByParentId.set(doc.parentDocId, [doc]);
      }
    }

    const destParentId = targetDocId ?? null;
    const destParentHpath = targetDocId
      ? (this.treeData.docById.get(targetDocId)?.hpath ?? "").replace(/\/+$/, "")
      : "";

    const copySubtreeFallback = async (
      src: DocItem,
      destNb: string,
      destPath: string,
      parentId: string | null
    ): Promise<{ id: string; notebook: string; path: string; hPath: string }> => {
      const dup = await duplicateDoc(src.id);
      const needsMove = !(src.notebookId === destNb && src.parentDocId === parentId);
      let finalPath = dup.path;
      if (needsMove) {
        await moveDocs([dup.path], destNb, destPath);
        finalPath = resolveTargetChildPath(destPath, `${dup.id}.sy`);
      }
      const children = childrenByParentId.get(src.id) ?? [];
      for (const child of children) {
        await copySubtreeFallback(child, destNb, finalPath, dup.id);
      }
      return { id: dup.id, notebook: destNb, path: finalPath, hPath: dup.hPath };
    };

    const pad = (n: number) => String(n).padStart(2, "0");
    const now = new Date();
    const ts =
      `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
      `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

    let copiedCount = 0;
    let firstError: string | null = null;
    const optimisticRows: RawDocRow[] = [];

    for (const src of sources) {
      try {
        const needsMove = !(
          src.notebookId === targetNotebookId && src.parentDocId === destParentId
        );
        let result: { id: string; notebook: string; path: string; hPath: string };

        if (src.subFileCount > 0) {
          try {
            const dup = await duplicateDocTree(src.id);
            let finalPath = dup.path;
            if (needsMove) {
              await moveDocs([dup.path], targetNotebookId, targetPath);
              finalPath = resolveTargetChildPath(targetPath, `${dup.id}.sy`);
            }
            result = { id: dup.id, notebook: targetNotebookId, path: finalPath, hPath: dup.hPath };
          } catch {
            result = await copySubtreeFallback(
              src,
              targetNotebookId,
              targetPath,
              destParentId
            );
          }
        } else {
          const dup = await duplicateDoc(src.id);
          let finalPath = dup.path;
          if (needsMove) {
            await moveDocs([dup.path], targetNotebookId, targetPath);
            finalPath = resolveTargetChildPath(targetPath, `${dup.id}.sy`);
          }
          result = { id: dup.id, notebook: targetNotebookId, path: finalPath, hPath: dup.hPath };
        }

        const dupTitle =
          (result.hPath || "").split("/").filter(Boolean).pop() || src.title;
        const dupHpath = `${destParentHpath}/${dupTitle}`;
        const ialParts = [`id="${result.id}"`];
        if (src.isExplicitFolder) ialParts.push('custom-nn-folder="1"');
        const optimisticRow: RawDocRow = {
          id: result.id,
          box: targetNotebookId,
          path: result.path,
          hpath: dupHpath,
          content: dupTitle,
          created: ts,
          updated: ts,
          ial: `{: ${ialParts.join(" ")}}`,
        };
        optimisticRows.push(optimisticRow);
        this.pendingCreates.set(result.id, {
          docId: result.id,
          row: optimisticRow,
          expiresAt: Date.now() + 20000,
        });
        copiedCount++;
      } catch (err) {
        if (!firstError) {
          firstError = err instanceof Error ? err.message : String(err);
        }
      }
    }

    if (optimisticRows.length > 0) {
      const existingIds = new Set(this.rawRows.map((r) => r.id));
      const added = optimisticRows.filter((r) => !existingIds.has(r.id));
      if (added.length > 0) {
        this.rawRows = [...added, ...this.rawRows];
      }
    }

    if (copiedCount > 0) {
      this.expandNode(`nb:${targetNotebookId}`);
      if (targetDocId) this.expandNode(targetDocId);
      if (sources.some((s) => this.selectedDocIds.includes(s.id))) {
        this.clearDocSelection();
      }
      if (sources.length === 1) {
        showMessage(
          this.t("copySuccess", { title: sources[0].title || this.t("untitledNote") }),
          2500,
          "info"
        );
      } else {
        showMessage(this.t("batchCopySuccess", { count: copiedCount }), 2500, "info");
      }
      void this.refresh(true);
      this.scheduleRefresh(900);
    }

    if (firstError) {
      showMessage(this.t("copyFailed", { msg: firstError }), 5000, "error");
    }

    return copiedCount;
  }
}
