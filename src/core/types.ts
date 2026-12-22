export interface SiyuanNotebook {
  id: string;
  name: string;
  icon: string;
  sort: number;
  closed: boolean;
}

export interface RawDocRow {
  id: string;
  box: string;
  path: string;
  hpath: string;
  content: string;
  tag?: string;
  created: string;
  updated: string;
  ial?: string;
}

export interface DocIcon {
  type: "emoji" | "image" | "none";
  value: string;
}

export interface TaskProgress {
  done: number;
  total: number;
}

export interface TextStats {
  chars: number;
  words: number;
}

export interface DocItem {
  id: string;
  notebookId: string;
  /** Physical .sy path inside notebook, e.g. /2024...-abc/2024...-def.sy */
  path: string;
  /** Human readable path, e.g. /Folder/Subdoc */
  hpath: string;
  title: string;
  parentDocId: string | null;
  ancestorIds: string[];
  depth: number;
  tags: string[];
  created: string;
  updated: string;
  icon: DocIcon;
  isPinned: boolean;
  isExplicitFolder: boolean;
  customColor?: string;
  titleImgUrl?: string;
  featureImageUrl?: string;
  taskProgress?: TaskProgress;
  textStats?: TextStats;
  subFileCount: number;
  preview?: string;
  hasContent?: boolean;
}

export interface FolderNode {
  kind: "notebook" | "folder";
  /** Unique tree node ID: `nb:<id>` for notebooks, or `<docId>` for folders */
  nodeId: string;
  notebookId: string;
  docId?: string;
  /** Physical directory/target path used by moveDocs, e.g. `/` or `/A/B.sy` */
  path: string;
  hpath: string;
  name: string;
  icon: DocIcon;
  isExplicitFolder: boolean;
  customColor?: string;
  directNoteCount: number;
  totalNoteCount: number;
  directLeafCount: number;
  totalLeafCount: number;
  latestUpdated: string;
  children: FolderNode[];
  /** Direct non-folder documents, populated only for top-level notebook nodes. */
  directDocs?: DocItem[];
}

export interface TagNode {
  name: string;
  fullPath: string;
  count: number;
  children: TagNode[];
}

export interface NoteFolderGroup {
  folder: DocItem;
  folderDoc?: DocItem | null;
  notes: DocItem[];
  subgroups: NoteFolderGroup[];
  totalNoteCount: number;
}

export interface DateNoteGroup {
  key: string;
  label: string;
  notes: DocItem[];
}

export type SelectionTarget =
  | { kind: "all" }
  | { kind: "workspace" }
  | { kind: "pinned" }
  | { kind: "recent" }
  | { kind: "favorites" }
  | { kind: "untagged" }
  | { kind: "date"; dateKey: string }
  | { kind: "notebook"; notebookId: string }
  | { kind: "folder"; notebookId: string; docId: string; path: string }
  | { kind: "doc"; notebookId: string; docId: string; path: string }
  | { kind: "tag"; tag: string };

export type SortOrder =
  | "custom"
  | "updated-desc"
  | "updated-asc"
  | "created-desc"
  | "created-asc"
  | "title-asc"
  | "title-desc";

export type NavSortOrder =
  | "custom"
  | "name-asc"
  | "name-desc"
  | "updated-desc"
  | "count-desc";

export type ListDensityMode = "standard" | "compact";

/** Bounds for the compact item height slider (px). */
export const COMPACT_ITEM_HEIGHT_RANGE = { min: 20, max: 40, step: 1 } as const;
/** Bounds for the navigation row height slider (px). */
export const NAV_ITEM_HEIGHT_RANGE = { min: 20, max: 40, step: 1 } as const;
/** Bounds for the top-toolbar icon size slider (px). */
export const TOOLBAR_ICON_SIZE_RANGE = { min: 12, max: 24, step: 1 } as const;
/** Bounds for the top-toolbar icon gap slider (px). */
export const TOOLBAR_ICON_GAP_RANGE = { min: 0, max: 12, step: 1 } as const;
/** Bounds for the top-toolbar height slider (px); 0 means "follow icon size". */
export const TOOLBAR_HEIGHT_RANGE = { min: 0, max: 64, step: 1 } as const;
export type NoteGroupingMode = "folder" | "date" | "none";
export type DualPaneOrientation = "horizontal" | "vertical";
export type DesktopBackgroundMode = "separate" | "unified";
export type NavRainbowMode = "none" | "icon" | "bar";
export type NavExpandMode = "doubleClick" | "click";
export type FeatureImageSize = 48 | 64 | 80;
export type TextCountDisplay = "none" | "chars" | "words";

/** Display-only icon effects. Never writes back to SiYuan's icon attributes. */
export type IconEffect = "default" | "uniformFolder" | "distinctRoot";

export interface IconEffectOption {
  value: IconEffect;
  labelKey: string;
  descKey: string;
}

/** Visual variants available for the "uniformFolder" display-only effect. */
export type FolderIconStyle = "outline" | "bold" | "solid" | "rounded" | "stacked";

export interface FolderIconStyleDefinition {
  value: FolderIconStyle;
  labelKey: string;
  path: string;
  mode: "stroke" | "fill";
  strokeWidth?: number;
}

/**
 * Registry of icon effects shown in Appearance settings. Adding a new effect
 * later only requires one entry here plus a render branch in IconEffect.svelte.
 */
export const ICON_EFFECT_OPTIONS: readonly IconEffectOption[] = [
  {
    value: "default",
    labelKey: "iconEffectDefault",
    descKey: "iconEffectDefaultDesc",
  },
  {
    value: "uniformFolder",
    labelKey: "iconEffectUniformFolder",
    descKey: "iconEffectUniformFolderDesc",
  },
  {
    value: "distinctRoot",
    labelKey: "iconEffectDistinctRoot",
    descKey: "iconEffectDistinctRootDesc",
  },
];

export interface FolderAppearanceOverride {
  mode?: ListDensityMode;
  titleRows?: 1 | 2 | 3;
  previewRows?: 1 | 2 | 3;
  textCount?: TextCountDisplay;
}

export interface NavToolbarButtonsConfig {
  dualPane: boolean;
  reveal: boolean;
  expandCollapse: boolean;
  hiddenItems: boolean;
  calendar: boolean;
  newFolder: boolean;
  refresh: boolean;
}

export interface ListToolbarButtonsConfig {
  search: boolean;
  groupBySubfolder: boolean;
  sort: boolean;
  appearance: boolean;
  newNote: boolean;
  minimizeDock: boolean;
}

export interface NavigatorConfig {
  leftPaneWidth: number;
  topPaneHeight: number;
  dualPane: boolean;
  dualPaneOrientation: DualPaneOrientation;
  narrowBreakpoint: number;
  confirmBeforeDelete: boolean;
  includeSubdocs: boolean;
  groupBySubfolder: boolean;
  noteGrouping: NoteGroupingMode;
  stickyGroupHeaders: boolean;
  listMode: ListDensityMode;
  listFontSize: number;
  /** Height in px of a compact (single-line) list item; mirrors Notebook Navigator's compactItemHeight. */
  compactItemHeight: number;
  /** Whether the compact font size scales together with compactItemHeight. */
  compactItemHeightScaleText: boolean;
  listIndent: number;
  listShowIndentGuides: boolean;
  sortBy: SortOrder;
  /** docId -> order index, captured from file-tree order after drag sort */
  notebookOrder: string[];
  docOrder: Record<string, number>;
  /** SiYuan document IDs forced to render as regular documents even if they have subdocs or folder flag. */
  forcedDocIds: string[];
  navSortBy: NavSortOrder;
  showShortcutsSection: boolean;
  showShortcutAll: boolean;
  showShortcutPinned: boolean;
  showShortcutRecent: boolean;
  showShortcutFavorites: boolean;
  showNotebookSection: boolean;
  showTagsSection: boolean;
  showUntagged: boolean;
  showHiddenItems: boolean;
  hiddenNodeIds: string[];
  showCalendar: boolean;
  calendarPosition: "top" | "bottom";
  calendarViewMode: "week" | "month";
  calendarShowWeekNumber: boolean;
  calendarShowQuarterNumber: boolean;
  showSearchBar: boolean;
  navRainbowMode: NavRainbowMode;
  navExpandMode: NavExpandMode;
  showIndentGuides: boolean;
  showNoteCount: boolean;
  separateNoteCounts: boolean;
  showNotebookDocsInTree: boolean;
  navItemHeight: number;
  /** Whether the navigation font size scales together with navItemHeight. */
  navItemHeightScaleText: boolean;
  navIndent: number;
  navFontSize: number;
  navLineHeight: number;
  desktopBackground: DesktopBackgroundMode;
  iconEffect: IconEffect;
  /** Style used by subfolders (and by every folder in the uniform effect). */
  uniformFolderIconStyle: FolderIconStyle;
  /** Style used only by root notebooks in the "distinctRoot" effect. */
  rootFolderIconStyle: FolderIconStyle;
  /** Whether list-pane document rows render an icon at all. */
  showDocIcons: boolean;
  showQuickActions: boolean;
  showTaskProgress: boolean;
  fileNameRows: 1 | 2 | 3;
  textCountDisplay: TextCountDisplay;
  showPreview: boolean;
  previewRows: 1 | 2 | 3;
  skipHeadingsInPreview: boolean;
  skipCodeBlocksInPreview: boolean;
  showFeatureImage: boolean;
  featureImageSize: FeatureImageSize;
  showDate: boolean;
  showTags: boolean;
  showFolderNoteBanner: boolean;
  hideNotebookRootDoc: boolean;
  autoRevealActiveDoc: boolean;
  uiScale: number;
  accentColor: string;
  folderAppearances: Record<string, FolderAppearanceOverride>;
  collapsedIds: string[];
  collapsedListGroupIds: string[];
  favoriteIds: string[];
  /** Top-toolbar icon metrics, configured independently for each pane. */
  navToolbarIconSize: number;
  navToolbarIconGap: number;
  listToolbarIconSize: number;
  listToolbarIconGap: number;
  /** Toolbar height (px); 0 = auto (follows this pane's icon size). */
  navToolbarHeight: number;
  listToolbarHeight: number;
  navToolbarButtons: NavToolbarButtonsConfig;
  listToolbarButtons: ListToolbarButtonsConfig;
}

export interface DragPayload {
  kind: "doc";
  docId: string;
  notebookId: string;
  path: string;
  title: string;
  /** Other selected docs dragged together (excludes docId itself). */
  extraDocIds?: string[];
}

export interface NotebookDragPayload {
  kind: "notebook";
  notebookId: string;
  title: string;
}

export const DEFAULT_CONFIG: NavigatorConfig = {
  leftPaneWidth: 215,
  topPaneHeight: 240,
  dualPane: true,
  dualPaneOrientation: "horizontal",
  narrowBreakpoint: 380,
  confirmBeforeDelete: true,
  includeSubdocs: false,
  groupBySubfolder: true,
  noteGrouping: "folder",
  stickyGroupHeaders: true,
  listMode: "compact",
  listFontSize: 13,
  compactItemHeight: 28,
  compactItemHeightScaleText: true,
  listIndent: 16,
  listShowIndentGuides: true,
  sortBy: "updated-desc",
  notebookOrder: [],
  docOrder: {},
  forcedDocIds: [],
  navSortBy: "custom",
  showShortcutsSection: true,
  showShortcutAll: true,
  showShortcutPinned: true,
  showShortcutRecent: true,
  showShortcutFavorites: true,
  showNotebookSection: true,
  showTagsSection: true,
  showUntagged: true,
  showHiddenItems: false,
  hiddenNodeIds: [],
  showCalendar: false,
  calendarPosition: "top",
  calendarViewMode: "week",
  calendarShowWeekNumber: false,
  calendarShowQuarterNumber: false,
  showSearchBar: true,
  navRainbowMode: "none",
  navExpandMode: "doubleClick",
  showIndentGuides: false,
  showNoteCount: true,
  separateNoteCounts: true,
  showNotebookDocsInTree: true,
  navItemHeight: 28,
  navItemHeightScaleText: true,
  navIndent: 14,
  navFontSize: 14,
  navLineHeight: 1.35,
  desktopBackground: "separate",
  iconEffect: "default",
  uniformFolderIconStyle: "outline",
  rootFolderIconStyle: "solid",
  showDocIcons: true,
  showQuickActions: true,
  showTaskProgress: true,
  fileNameRows: 1,
  textCountDisplay: "chars",
  showPreview: true,
  previewRows: 2,
  skipHeadingsInPreview: true,
  skipCodeBlocksInPreview: true,
  showFeatureImage: true,
  featureImageSize: 64,
  showDate: true,
  showTags: true,
  showFolderNoteBanner: true,
  hideNotebookRootDoc: true,
  autoRevealActiveDoc: true,
  uiScale: 100,
  accentColor: "",
  folderAppearances: {},
  collapsedIds: [],
  collapsedListGroupIds: [],
  favoriteIds: [],
  navToolbarIconSize: 16,
  navToolbarIconGap: 5,
  listToolbarIconSize: 16,
  listToolbarIconGap: 5,
  navToolbarHeight: 0,
  listToolbarHeight: 0,
  navToolbarButtons: {
    dualPane: true,
    reveal: true,
    expandCollapse: true,
    hiddenItems: true,
    calendar: true,
    newFolder: true,
    refresh: true,
  },
  listToolbarButtons: {
    search: true,
    groupBySubfolder: true,
    sort: true,
    appearance: true,
    newNote: true,
    minimizeDock: true,
  },
};
