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
}

export interface TagNode {
  name: string;
  fullPath: string;
  count: number;
  children: TagNode[];
}

export interface NoteFolderGroup {
  folder: DocItem;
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
  | { kind: "tag"; tag: string };

export type SortOrder =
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
export type NoteGroupingMode = "folder" | "date" | "none";
export type DualPaneOrientation = "horizontal" | "vertical";
export type DesktopBackgroundMode = "separate" | "unified";
export type NavRainbowMode = "none" | "icon" | "bar";
export type NavExpandMode = "doubleClick" | "click";
export type FeatureImageSize = 48 | 64 | 80;
export type TextCountDisplay = "none" | "chars" | "words";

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
  listLineHeight: number;
  listIndent: number;
  listShowIndentGuides: boolean;
  sortBy: SortOrder;
  navSortBy: NavSortOrder;
  showShortcutsSection: boolean;
  showTagsSection: boolean;
  showUntagged: boolean;
  showHiddenItems: boolean;
  hiddenNodeIds: string[];
  showCalendar: boolean;
  showSearchBar: boolean;
  navRainbowMode: NavRainbowMode;
  navExpandMode: NavExpandMode;
  showIndentGuides: boolean;
  showNoteCount: boolean;
  separateNoteCounts: boolean;
  navItemHeight: number;
  navIndent: number;
  navFontSize: number;
  navLineHeight: number;
  desktopBackground: DesktopBackgroundMode;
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
  navToolbarButtons: NavToolbarButtonsConfig;
  listToolbarButtons: ListToolbarButtonsConfig;
}

export interface DragPayload {
  kind: "doc";
  docId: string;
  notebookId: string;
  path: string;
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
  listMode: "standard",
  listFontSize: 13,
  listLineHeight: 1.4,
  listIndent: 16,
  listShowIndentGuides: true,
  sortBy: "updated-desc",
  navSortBy: "custom",
  showShortcutsSection: true,
  showTagsSection: true,
  showUntagged: true,
  showHiddenItems: false,
  hiddenNodeIds: [],
  showCalendar: false,
  showSearchBar: true,
  navRainbowMode: "none",
  navExpandMode: "doubleClick",
  showIndentGuides: false,
  showNoteCount: true,
  separateNoteCounts: true,
  navItemHeight: 28,
  navIndent: 14,
  navFontSize: 14,
  navLineHeight: 1.35,
  desktopBackground: "separate",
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
