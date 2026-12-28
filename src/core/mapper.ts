import type {
  DateNoteGroup,
  DocIcon,
  DocItem,
  FolderNode,
  ListDensityMode,
  NavSortOrder,
  NavigatorConfig,
  NoteFolderGroup,
  RawDocRow,
  SelectionTarget,
  SiyuanNotebook,
  SortOrder,
  TagNode,
  TaskProgress,
  TextCountDisplay,
  TextStats,
} from "./types";

export const RAINBOW_PALETTE = [
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#06b6d4",
  "#6366f1",
] as const;

export const FOLDER_COLOR_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: "Cobalt", hex: "#3b82f6" },
  { name: "Violet", hex: "#8b5cf6" },
  { name: "Rose", hex: "#ec4899" },
  { name: "Coral", hex: "#ef4444" },
  { name: "Amber", hex: "#f59e0b" },
  { name: "Emerald", hex: "#10b981" },
  { name: "Teal", hex: "#06b6d4" },
  { name: "Slate", hex: "#64748b" },
];

const ATTR_PAIR_REGEX = /([a-zA-Z0-9_-]+)="([^"]*)"/g;

export function parseIal(ial?: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (!ial) return attrs;

  let match: RegExpExecArray | null;
  ATTR_PAIR_REGEX.lastIndex = 0;
  while ((match = ATTR_PAIR_REGEX.exec(ial)) !== null) {
    attrs[match[1]] = match[2];
  }
  return attrs;
}

const DYNAMIC_ICON_PREFIX = "api/icon/getDynamicIcon";

/** Resolve a SiYuan `icon` attribute into something the UI can render directly. */
export function formatSiyuanIcon(icon?: string): DocIcon {
  if (!icon || !icon.trim()) {
    return { type: "none", value: "" };
  }
  // IAL values may contain HTML-escaped ampersands (dynamic icon query strings)
  const trimmed = icon.trim().replaceAll("&amp;", "&");

  // Network image icons (the "link" tab of the native emoji picker)
  try {
    const url = new URL(trimmed);
    if ((url.protocol === "http:" || url.protocol === "https:") && url.host) {
      return { type: "image", value: url.href };
    }
  } catch {
    // Not an absolute URL; fall through
  }

  // Dynamic icons are kernel endpoints; keep the query string intact
  if (trimmed.startsWith(DYNAMIC_ICON_PREFIX)) {
    return { type: "image", value: `/${trimmed.replace(/^\/+/, "")}` };
  }

  // Uploaded custom icons are served from /emojis/
  if (trimmed.includes(".") || trimmed.includes("/")) {
    const relative = trimmed.replace(/^\/+/, "").replace(/^emojis\//, "");
    return { type: "image", value: `/emojis/${relative}` };
  }

  // Hex Unicode codepoint(s) like "1f4c1" or "1f468-200d-1f4bb"
  if (/^[0-9a-fA-F]{4,6}(-[0-9a-fA-F]{4,6})*$/.test(trimmed)) {
    try {
      const emoji = trimmed
        .split("-")
        .map((hex) => String.fromCodePoint(parseInt(hex, 16)))
        .join("");
      return { type: "emoji", value: emoji };
    } catch {
      return { type: "none", value: "" };
    }
  }

  // Direct emoji literal
  return { type: "emoji", value: trimmed };
}

export function parseDocPath(docPath?: string | null): {
  docId: string;
  parentDocId: string | null;
  depth: number;
  ancestorIds: string[];
} {
  const clean = (docPath ?? "").replace(/^\/+/, "").replace(/\.sy$/i, "");
  if (!clean) {
    return { docId: "", parentDocId: null, depth: 0, ancestorIds: [] };
  }
  const parts = clean.split("/").filter(Boolean);
  const docId = parts[parts.length - 1] ?? "";
  const ancestorIds = parts.slice(0, -1);
  const parentDocId = ancestorIds.length > 0 ? ancestorIds[ancestorIds.length - 1] : null;

  return {
    docId,
    parentDocId,
    depth: parts.length - 1,
    ancestorIds,
  };
}

export function parseTags(tagField?: string): string[] {
  if (!tagField) return [];
  const tags: string[] = [];
  const seen = new Set<string>();
  const regex = /#([^#\s]+(?:\s+[^#\s]+)*)#/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(tagField)) !== null) {
    const clean = match[1].trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      tags.push(clean);
    }
  }
  return tags;
}

export function stripMarkdownForPreview(text: string, maxLen = 120): string {
  if (!text) return "";
  let cleaned = text
    // Block references ((id "alias")) or ((id 'alias')) -> alias
    .replace(/\(\([0-9a-zA-Z-]+\s+["']([^"']+)["']\)\)/g, "$1")
    // Markdown images ![alt](url) -> [图片] or alt
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, (_, alt: string) => (alt ? `[${alt}]` : ""))
    // Markdown links [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    // Headings / blockquotes / list markers
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s+|[-*+]\s+(?:\[[ xX]\]\s+)?|\d+\.\s+)/gm, "")
    // Inline formatting & code
    .replace(/[`*~_]{1,3}/g, "")
    // SiYuan inline tag markers #tag# -> #tag
    .replace(/#([^#\s]+)#/g, "#$1")
    // Collapse whitespace
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length > maxLen) {
    cleaned = cleaned.slice(0, maxLen).trimEnd() + "…";
  }
  return cleaned;
}

export function extractTitleImgUrl(ial?: string): string | null {
  const attrs = parseIal(ial);
  const raw = attrs["title-img"];
  if (!raw) return null;
  const decoded = raw
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
  const match = decoded.match(/url\((?:["']?)([^"')]+)(?:["']?)\)/i);
  if (!match) return null;
  const url = match[1].trim();
  if (!url || url.startsWith("data:image/svg")) return null;
  return url;
}

export function extractFirstMarkdownImage(markdown: string): string | null {
  if (!markdown) return null;
  const match = markdown.match(/!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/);
  if (!match) return null;
  const url = match[1].trim();
  if (!url || url.startsWith("data:")) return null;
  return url;
}

export function buildDocItems(
  rows: RawDocRow[],
  meta?: {
    previewMap?: Map<string, string>;
    imageMap?: Map<string, string>;
    taskMap?: Map<string, TaskProgress>;
    textStatsMap?: Map<string, TextStats>;
    hasContentMap?: Map<string, boolean>;
    previewFlagsKey?: string;
  }
): DocItem[] {
  const uniqueRows: RawDocRow[] = [];
  const seenRowIds = new Set<string>();
  const directChildCounts = new Map<string, number>();

  for (const row of rows) {
    if (!row || !row.id || seenRowIds.has(row.id)) continue;
    seenRowIds.add(row.id);
    uniqueRows.push(row);
    const { parentDocId } = parseDocPath(row.path);
    if (parentDocId) {
      directChildCounts.set(parentDocId, (directChildCounts.get(parentDocId) ?? 0) + 1);
    }
  }

  const previewFlags = meta?.previewFlagsKey ?? "11";

  return uniqueRows.map((row) => {
    const attrs = parseIal(row.ial);
    const parsedPath = parseDocPath(row.path);
    const updated = attrs.updated || row.updated || "";
    const created = row.created || "";
    const cacheKey = `${row.id}:${updated}`;
    const previewKey = `${cacheKey}:${previewFlags}`;
    const titleImgUrl = extractTitleImgUrl(row.ial) ?? undefined;
    const featureImageUrl = titleImgUrl || meta?.imageMap?.get(cacheKey);
    const cachedHasContent = meta?.hasContentMap?.get(cacheKey);
    const textStats = meta?.textStatsMap?.get(cacheKey);
    const preview = meta?.previewMap?.get(previewKey);
    const hasContent =
      cachedHasContent !== undefined
        ? cachedHasContent
        : (textStats && textStats.chars > 0) || Boolean(preview)
          ? true
          : undefined;

    return {
      id: row.id,
      notebookId: row.box,
      path: row.path,
      hpath: row.hpath || `/${row.content || ""}`,
      title: row.content || attrs.title || "",
      parentDocId: parsedPath.parentDocId,
      ancestorIds: parsedPath.ancestorIds,
      depth: parsedPath.depth,
      tags: parseTags(row.tag),
      created,
      updated,
      icon: formatSiyuanIcon(attrs.icon),
      isPinned: attrs["custom-nn-pinned"] === "1",
      isExplicitFolder: attrs["custom-nn-folder"] === "1",
      customColor: attrs["custom-nn-color"] || undefined,
      titleImgUrl,
      featureImageUrl,
      taskProgress: meta?.taskMap?.get(cacheKey),
      textStats,
      subFileCount: directChildCounts.get(row.id) ?? 0,
      preview,
      hasContent,
    };
  });
}

export function isDocFolder(
  doc: DocItem,
  forcedDocIds?: ReadonlySet<string>
): boolean {
  if (forcedDocIds?.has(doc.id)) return false;
  return doc.subFileCount > 0 || doc.isExplicitFolder;
}

export function normalizeForcedDocIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of ids) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

const SIYUAN_DOC_ID_PATTERN = /\d{14}-[a-z0-9]{7}/i;

export function extractSiyuanDocId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const match = trimmed.match(SIYUAN_DOC_ID_PATTERN);
  return match ? match[0] : trimmed;
}

export function buildHybridTree(
  notebooks: SiyuanNotebook[],
  docs: DocItem[],
  navSortBy: NavSortOrder = "custom",
  hiddenNodeIds?: Set<string>,
  showHiddenItems = true,
  forcedDocIds?: ReadonlySet<string>
): {
  notebookNodes: FolderNode[];
  docById: Map<string, DocItem>;
  folderNodeById: Map<string, FolderNode>;
} {
  const docById = new Map<string, DocItem>();
  const folderNodeById = new Map<string, FolderNode>();

  for (const doc of docs) {
    if (!doc.id || docById.has(doc.id)) continue;
    docById.set(doc.id, doc);
  }

  // Group docs by notebookId and parentDocId
  const childrenDocsByParent = new Map<string, DocItem[]>();
  for (const doc of docById.values()) {
    const key = doc.parentDocId ? `doc:${doc.parentDocId}` : `nb:${doc.notebookId}`;
    const list = childrenDocsByParent.get(key);
    if (list) {
      list.push(doc);
    } else {
      childrenDocsByParent.set(key, [doc]);
    }
  }

  // Compute descendant counts and latest updated timestamp for every doc
  const descendantCountCache = new Map<string, number>();
  const leafCountCache = new Map<string, number>();
  const latestUpdatedCache = new Map<string, string>();

  function getTotalDescendants(docId: string): number {
    const cached = descendantCountCache.get(docId);
    if (cached !== undefined) return cached;
    const direct = childrenDocsByParent.get(`doc:${docId}`) ?? [];
    let total = direct.length;
    for (const child of direct) {
      total += getTotalDescendants(child.id);
    }
    descendantCountCache.set(docId, total);
    return total;
  }

  function getTotalLeafCount(parentKey: string): number {
    const cached = leafCountCache.get(parentKey);
    if (cached !== undefined) return cached;
    const direct = childrenDocsByParent.get(parentKey) ?? [];
    let total = 0;
    for (const child of direct) {
      if (isDocFolder(child, forcedDocIds)) {
        total += getTotalLeafCount(`doc:${child.id}`);
      } else {
        total += 1;
      }
    }
    leafCountCache.set(parentKey, total);
    return total;
  }

  function getDirectLeafCount(parentKey: string): number {
    const direct = childrenDocsByParent.get(parentKey) ?? [];
    let count = 0;
    for (const child of direct) {
      if (!isDocFolder(child, forcedDocIds)) {
        count++;
      }
    }
    return count;
  }

  function getDocLatestUpdated(doc: DocItem): string {
    const cached = latestUpdatedCache.get(doc.id);
    if (cached !== undefined) return cached;
    let latest = doc.updated || "";
    const direct = childrenDocsByParent.get(`doc:${doc.id}`) ?? [];
    for (const child of direct) {
      const childLatest = getDocLatestUpdated(child);
      if (childLatest > latest) {
        latest = childLatest;
      }
    }
    latestUpdatedCache.set(doc.id, latest);
    return latest;
  }

  const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });

  function compareFolderNodes(a: FolderNode, b: FolderNode): number {
    switch (navSortBy) {
      case "name-desc":
        return collator.compare(b.name, a.name);
      case "updated-desc": {
        const cmp = b.latestUpdated.localeCompare(a.latestUpdated);
        return cmp !== 0 ? cmp : collator.compare(a.name, b.name);
      }
      case "count-desc": {
        const cmp = b.totalNoteCount - a.totalNoteCount;
        return cmp !== 0 ? cmp : collator.compare(a.name, b.name);
      }
      case "name-asc":
        return collator.compare(a.name, b.name);
      case "custom": {
        const ao = customOrderMap[a.docId ?? ""];
        const bo = customOrderMap[b.docId ?? ""];
        if (ao !== undefined && bo !== undefined) return ao - bo;
        if (ao !== undefined) return -1;
        if (bo !== undefined) return 1;
        return collator.compare(a.name, b.name);
      }
    }
  }

  function buildChildFolderNodes(parentKey: string): FolderNode[] {
    const directDocs = childrenDocsByParent.get(parentKey) ?? [];
    const folderDocs = directDocs.filter((doc) => {
      if (!isDocFolder(doc, forcedDocIds)) return false;
      if (!showHiddenItems && hiddenNodeIds?.has(doc.id)) return false;
      return true;
    });

    const nodes: FolderNode[] = folderDocs.map((doc) => {
      const childNodes = buildChildFolderNodes(`doc:${doc.id}`);
      const node: FolderNode = {
        kind: "folder",
        nodeId: doc.id,
        notebookId: doc.notebookId,
        docId: doc.id,
        path: doc.path,
        hpath: doc.hpath,
        name: doc.title,
        icon: doc.icon,
        isExplicitFolder: doc.isExplicitFolder,
        customColor: doc.customColor,
        directNoteCount: doc.subFileCount,
        totalNoteCount: getTotalDescendants(doc.id),
        directLeafCount: getDirectLeafCount(`doc:${doc.id}`),
        totalLeafCount: getTotalLeafCount(`doc:${doc.id}`),
        latestUpdated: getDocLatestUpdated(doc),
        children: childNodes,
      };
      folderNodeById.set(doc.id, node);
      return node;
    });

    nodes.sort(compareFolderNodes);
    return nodes;
  }

  const seenNotebookIds = new Set<string>();
  const sortedNotebooks = [...notebooks]
    .filter((nb) => {
      if (!nb || !nb.id || nb.closed || seenNotebookIds.has(nb.id)) return false;
      seenNotebookIds.add(nb.id);
      return showHiddenItems || !hiddenNodeIds?.has(`nb:${nb.id}`);
    })
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

  const notebookNodes: FolderNode[] = sortedNotebooks.map((nb) => {
    const directDocs = childrenDocsByParent.get(`nb:${nb.id}`) ?? [];
    let totalNotes = directDocs.length;
    let latestUpdated = "";
    for (const doc of directDocs) {
      totalNotes += getTotalDescendants(doc.id);
      const docLatest = getDocLatestUpdated(doc);
      if (docLatest > latestUpdated) {
        latestUpdated = docLatest;
      }
    }
    const notebookDirectDocs = directDocs.filter((doc) => {
      if (isDocFolder(doc, forcedDocIds)) return false;
      if (!showHiddenItems && hiddenNodeIds?.has(doc.id)) return false;
      return true;
    });
    const node: FolderNode = {
      kind: "notebook",
      nodeId: `nb:${nb.id}`,
      notebookId: nb.id,
      path: "/",
      hpath: "/",
      name: nb.name,
      icon: formatSiyuanIcon(nb.icon),
      isExplicitFolder: true,
      directNoteCount: directDocs.length,
      totalNoteCount: totalNotes,
      directLeafCount: getDirectLeafCount(`nb:${nb.id}`),
      totalLeafCount: getTotalLeafCount(`nb:${nb.id}`),
      latestUpdated,
      children: buildChildFolderNodes(`nb:${nb.id}`),
      directDocs: notebookDirectDocs,
    };
    folderNodeById.set(node.nodeId, node);
    return node;
  });

  if (navSortBy !== "custom") {
    notebookNodes.sort(compareFolderNodes);
  }

  return { notebookNodes, docById, folderNodeById };
}

export type NotebookTreeEntry =
  | { kind: "folder"; node: FolderNode }
  | { kind: "doc"; doc: DocItem };

export function getNotebookTreeEntries(
  node: FolderNode,
  navSortBy: NavSortOrder,
  showDirectDocs: boolean
): NotebookTreeEntry[] {
  if (!showDirectDocs || node.kind !== "notebook" || !node.directDocs?.length) {
    return node.children.map((child) => ({ kind: "folder", node: child }));
  }

  const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
  const entries: NotebookTreeEntry[] = [
    ...node.children.map((child): NotebookTreeEntry => ({ kind: "folder", node: child })),
    ...node.directDocs.map((doc): NotebookTreeEntry => ({ kind: "doc", doc })),
  ];

  const getId = (entry: NotebookTreeEntry) =>
    entry.kind === "folder" ? entry.node.docId ?? "" : entry.doc.id;
  const getName = (entry: NotebookTreeEntry) =>
    entry.kind === "folder" ? entry.node.name : entry.doc.title;
  const getUpdated = (entry: NotebookTreeEntry) =>
    entry.kind === "folder" ? entry.node.latestUpdated : entry.doc.updated;
  const getCount = (entry: NotebookTreeEntry) =>
    entry.kind === "folder" ? entry.node.totalNoteCount : entry.doc.subFileCount;

  entries.sort((a, b) => {
    const aName = getName(a);
    const bName = getName(b);
    switch (navSortBy) {
      case "name-desc":
        return collator.compare(bName, aName);
      case "updated-desc": {
        const cmp = getUpdated(b).localeCompare(getUpdated(a));
        return cmp !== 0 ? cmp : collator.compare(aName, bName);
      }
      case "count-desc": {
        const cmp = getCount(b) - getCount(a);
        return cmp !== 0 ? cmp : collator.compare(aName, bName);
      }
      case "name-asc":
        return collator.compare(aName, bName);
      case "custom": {
        const ao = customOrderMap[getId(a)];
        const bo = customOrderMap[getId(b)];
        if (ao !== undefined && bo !== undefined) return ao - bo;
        if (ao !== undefined) return -1;
        if (bo !== undefined) return 1;
        return collator.compare(aName, bName);
      }
    }
  });

  return entries;
}

export function buildTagTree(docs: DocItem[]): TagNode[] {
  interface MutableTagNode {
    name: string;
    fullPath: string;
    docIds: Set<string>;
    childrenMap: Map<string, MutableTagNode>;
  }

  const rootMap = new Map<string, MutableTagNode>();

  for (const doc of docs) {
    for (const fullTag of doc.tags) {
      const segments = fullTag.split("/").filter(Boolean);
      let currentMap = rootMap;
      let accumulated = "";

      for (const seg of segments) {
        accumulated = accumulated ? `${accumulated}/${seg}` : seg;
        let node = currentMap.get(seg);
        if (!node) {
          node = {
            name: seg,
            fullPath: accumulated,
            docIds: new Set<string>(),
            childrenMap: new Map<string, MutableTagNode>(),
          };
          currentMap.set(seg, node);
        }
        node.docIds.add(doc.id);
        currentMap = node.childrenMap;
      }
    }
  }

  const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });

  function finalize(map: Map<string, MutableTagNode>): TagNode[] {
    const result: TagNode[] = [];
    for (const item of map.values()) {
      result.push({
        name: item.name,
        fullPath: item.fullPath,
        count: item.docIds.size,
        children: finalize(item.childrenMap),
      });
    }
    result.sort((a, b) => collator.compare(a.name, b.name));
    return result;
  }

  return finalize(rootMap);
}

let customOrderMap: Record<string, number> = {};

export function setCustomDocOrder(order: Record<string, number>): void {
  customOrderMap = order;
}

export function compareDocs(a: DocItem, b: DocItem, sortBy: SortOrder, pinFirst = true): number {
  if (pinFirst && a.isPinned !== b.isPinned) {
    return a.isPinned ? -1 : 1;
  }

  let cmp = 0;
  switch (sortBy) {
    case "custom": {
      const ao = customOrderMap[a.id];
      const bo = customOrderMap[b.id];
      const avail = ao !== undefined && bo !== undefined;
      cmp = avail
        ? ao - bo
        : ao !== undefined
          ? -1
          : bo !== undefined
            ? 1
            : (b.updated || "").localeCompare(a.updated || "");
      break;
    }
    case "updated-desc":
      cmp = (b.updated || "").localeCompare(a.updated || "");
      break;
    case "updated-asc":
      cmp = (a.updated || "").localeCompare(b.updated || "");
      break;
    case "created-desc":
      cmp = (b.created || "").localeCompare(a.created || "");
      break;
    case "created-asc":
      cmp = (a.created || "").localeCompare(b.created || "");
      break;
    case "title-asc":
      cmp = (a.title || "").localeCompare(b.title || "", "zh-CN", {
        numeric: true,
        sensitivity: "base",
      });
      break;
    case "title-desc":
      cmp = (b.title || "").localeCompare(a.title || "", "zh-CN", {
        numeric: true,
        sensitivity: "base",
      });
      break;
  }
  return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
}

export function getNotesForSelection(
  docs: DocItem[],
  selection: SelectionTarget,
  options: {
    includeSubdocs: boolean;
    searchQuery: string;
    sortBy: SortOrder;
    favoriteIds?: Set<string>;
  }
): { notes: DocItem[]; folderNote: DocItem | null; folderDoc: DocItem | null } {
  let folderNote: DocItem | null = null;
  let selectedDoc: DocItem | null = null;
  let scoped: DocItem[] = [];

  switch (selection.kind) {
    case "all":
    case "workspace":
      scoped = docs;
      break;
    case "pinned":
      scoped = docs.filter((doc) => doc.isPinned);
      break;
    case "recent":
      scoped = [...docs]
        .sort((a, b) => b.updated.localeCompare(a.updated))
        .slice(0, 100);
      break;
    case "favorites": {
      const favSet = options.favoriteIds ?? new Set<string>();
      scoped =
        favSet.size === 0
          ? []
          : docs.filter(
              (doc) =>
                favSet.has(doc.id) ||
                favSet.has(`nb:${doc.notebookId}`) ||
                doc.ancestorIds.some((ancId) => favSet.has(ancId))
            );
      break;
    }
    case "untagged":
      scoped = docs.filter((doc) => doc.tags.length === 0);
      break;
    case "date": {
      const compactDate = selection.dateKey.replace(/-/g, "");
      scoped = docs.filter(
        (doc) =>
          doc.updated.startsWith(compactDate) || doc.created.startsWith(compactDate)
      );
      break;
    }
    case "notebook":
      scoped = docs.filter((doc) => {
        if (doc.notebookId !== selection.notebookId) return false;
        return options.includeSubdocs ? true : doc.parentDocId === null;
      });
      break;
    case "folder":
      folderNote = docs.find((doc) => doc.id === selection.docId) ?? null;
      scoped = docs.filter((doc) => {
        if (doc.notebookId !== selection.notebookId) return false;
        if (options.includeSubdocs) {
          return doc.ancestorIds.includes(selection.docId);
        }
        return doc.parentDocId === selection.docId;
      });
      break;
    case "doc":
      selectedDoc = docs.find((doc) => doc.id === selection.docId) ?? null;
      scoped = docs.filter((doc) => {
        if (doc.notebookId !== selection.notebookId) return false;
        if (options.includeSubdocs) {
          return doc.ancestorIds.includes(selection.docId);
        }
        return doc.parentDocId === selection.docId;
      });
      break;
    case "tag":
      scoped = docs.filter((doc) =>
        doc.tags.some((t) => t === selection.tag || t.startsWith(`${selection.tag}/`))
      );
      break;
  }

  const query = options.searchQuery.trim().toLowerCase();
  if (query) {
    scoped = scoped.filter((doc) => {
      if (doc.title.toLowerCase().includes(query)) return true;
      if (doc.preview && doc.preview.toLowerCase().includes(query)) return true;
      if (doc.hpath.toLowerCase().includes(query)) return true;
      if (doc.tags.some((t) => t.toLowerCase().includes(query))) return true;
      return false;
    });
  }

  const pinFirst = selection.kind !== "recent";
  const effectiveSort: SortOrder = selection.kind === "recent" ? "updated-desc" : options.sortBy;
  const sorted = [...scoped].sort((a, b) => compareDocs(a, b, effectiveSort, pinFirst));
  const finalNotes =
    selection.kind === "doc" && selectedDoc && matchesDocSearch(selectedDoc, query)
      ? [selectedDoc, ...sorted.filter((d) => d.id !== selectedDoc!.id)]
      : sorted;
  const folderDoc =
    selection.kind === "folder" &&
    folderNote &&
    folderNote.hasContent &&
    matchesDocSearch(folderNote, query)
      ? folderNote
      : null;

  return { notes: finalNotes, folderNote, folderDoc };
}

function matchesDocSearch(doc: DocItem, query: string): boolean {
  if (!query) return true;
  if (doc.title.toLowerCase().includes(query)) return true;
  if (doc.preview && doc.preview.toLowerCase().includes(query)) return true;
  if (doc.hpath.toLowerCase().includes(query)) return true;
  if (doc.tags.some((t) => t.toLowerCase().includes(query))) return true;
  return false;
}

export function getGroupedNotesForSelection(
  docs: DocItem[],
  selection: SelectionTarget,
  options: {
    searchQuery: string;
    sortBy: SortOrder;
    notebooks?: SiyuanNotebook[];
    navSortBy?: NavSortOrder;
    hiddenNodeIds?: Set<string>;
    showHiddenItems?: boolean;
    favoriteIds?: string[];
    forcedDocIds?: ReadonlySet<string>;
  }
): {
  directNotes: DocItem[];
  groups: NoteFolderGroup[];
  folderNote: DocItem | null;
  rootFolderDoc: DocItem | null;
  totalCount: number;
} {
  if (
    selection.kind !== "all" &&
    selection.kind !== "workspace" &&
    selection.kind !== "favorites" &&
    selection.kind !== "notebook" &&
    selection.kind !== "folder" &&
    selection.kind !== "doc"
  ) {
    return { directNotes: [], groups: [], folderNote: null, rootFolderDoc: null, totalCount: 0 };
  }

  const query = options.searchQuery.trim().toLowerCase();
  const folderCollator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });

  function compareFolders(a: DocItem, b: DocItem): number {
    if ((options.navSortBy ?? "custom") === "custom") {
      const diff = (customOrderMap[a.id] ?? Infinity) - (customOrderMap[b.id] ?? Infinity);
      if (diff) return diff;
    }
    return options.navSortBy === "name-desc"
      ? folderCollator.compare(b.title, a.title)
      : folderCollator.compare(a.title, b.title);
  }

  function buildNotebookGrouped(
    notebookId: string,
    rootParentId: string | null
  ): { directNotes: DocItem[]; groups: NoteFolderGroup[]; totalCount: number; latestUpdated: string } {
    const childrenByParent = new Map<string, DocItem[]>();
    const seenDocIds = new Set<string>();
    let latestUpdated = "";
    for (const doc of docs) {
      if (doc.notebookId !== notebookId || !doc.id || seenDocIds.has(doc.id)) continue;
      seenDocIds.add(doc.id);
      if (doc.updated > latestUpdated) {
        latestUpdated = doc.updated;
      }
      const key = doc.parentDocId ?? "__root__";
      const list = childrenByParent.get(key);
      if (list) {
        list.push(doc);
      } else {
        childrenByParent.set(key, [doc]);
      }
    }

    function buildGroup(folderDoc: DocItem): NoteFolderGroup | null {
      const children = childrenByParent.get(folderDoc.id) ?? [];
      const leafDocs: DocItem[] = [];
      const subfolderDocs: DocItem[] = [];

      for (const child of children) {
        if (isDocFolder(child, options.forcedDocIds)) {
          subfolderDocs.push(child);
        } else if (matchesDocSearch(child, query)) {
          leafDocs.push(child);
        }
      }

      leafDocs.sort((a, b) => compareDocs(a, b, options.sortBy, true));
      subfolderDocs.sort(compareFolders);

      const folderDocEntry =
        folderDoc.hasContent && matchesDocSearch(folderDoc, query) ? folderDoc : null;
      const subgroups: NoteFolderGroup[] = [];
      let totalNoteCount = leafDocs.length + (folderDocEntry ? 1 : 0);

      for (const subDoc of subfolderDocs) {
        const subGroup = buildGroup(subDoc);
        if (subGroup) {
          subgroups.push(subGroup);
          totalNoteCount += subGroup.totalNoteCount;
        }
      }

      if (query && totalNoteCount === 0 && !folderDoc.title.toLowerCase().includes(query)) {
        return null;
      }

      return {
        folder: folderDoc,
        folderDoc: folderDocEntry,
        notes: leafDocs,
        subgroups,
        totalNoteCount,
      };
    }

    const rootChildren = childrenByParent.get(rootParentId ?? "__root__") ?? [];
    const directNotes: DocItem[] = [];
    const topSubfolders: DocItem[] = [];

    for (const child of rootChildren) {
      if (isDocFolder(child, options.forcedDocIds)) {
        topSubfolders.push(child);
      } else if (matchesDocSearch(child, query)) {
        directNotes.push(child);
      }
    }

    directNotes.sort((a, b) => compareDocs(a, b, options.sortBy, true));
    topSubfolders.sort(compareFolders);

    const groups: NoteFolderGroup[] = [];
    let totalCount = directNotes.length;

    for (const subDoc of topSubfolders) {
      const group = buildGroup(subDoc);
      if (group) {
        groups.push(group);
        totalCount += group.totalNoteCount;
      }
    }

    return { directNotes, groups, totalCount, latestUpdated };
  }

  if (selection.kind === "all" || selection.kind === "workspace") {
    const showHidden = options.showHiddenItems ?? true;
    const hiddenSet = options.hiddenNodeIds;
    const sourceNotebooks: SiyuanNotebook[] =
      options.notebooks && options.notebooks.length > 0
        ? options.notebooks
        : Array.from(new Set(docs.map((d) => d.notebookId))).map((id, idx) => ({
            id,
            name: id,
            icon: "",
            sort: idx,
            closed: false,
          }));

    const seenWorkspaceNbIds = new Set<string>();
    const openNotebooks = [...sourceNotebooks]
      .filter((nb) => {
        if (!nb || !nb.id || nb.closed || seenWorkspaceNbIds.has(nb.id)) return false;
        seenWorkspaceNbIds.add(nb.id);
        return showHidden || !hiddenSet?.has(`nb:${nb.id}`);
      })
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

    const notebookGroups: Array<{ group: NoteFolderGroup; latestUpdated: string }> = [];
    let totalCount = 0;

    for (const nb of openNotebooks) {
      const nbRes = buildNotebookGrouped(nb.id, null);
      if (nbRes.totalCount === 0 && (!query || !nb.name.toLowerCase().includes(query))) {
        continue;
      }
      const syntheticNbDoc: DocItem = {
        id: `nb:${nb.id}`,
        notebookId: nb.id,
        path: "/",
        hpath: "/",
        title: nb.name,
        parentDocId: null,
        ancestorIds: [],
        depth: 0,
        tags: [],
        created: "",
        updated: nbRes.latestUpdated,
        icon: formatSiyuanIcon(nb.icon),
        isPinned: false,
        isExplicitFolder: true,
        subFileCount: nbRes.directNotes.length + nbRes.groups.length,
      };
      notebookGroups.push({
        group: {
          folder: syntheticNbDoc,
          notes: nbRes.directNotes,
          subgroups: nbRes.groups,
          totalNoteCount: nbRes.totalCount,
        },
        latestUpdated: nbRes.latestUpdated,
      });
      totalCount += nbRes.totalCount;
    }

    const navSortBy = options.navSortBy ?? "custom";
    if (navSortBy !== "custom") {
      notebookGroups.sort((a, b) => {
        switch (navSortBy) {
          case "name-desc":
            return folderCollator.compare(b.group.folder.title, a.group.folder.title);
          case "updated-desc": {
            const cmp = b.latestUpdated.localeCompare(a.latestUpdated);
            return cmp !== 0
              ? cmp
              : folderCollator.compare(a.group.folder.title, b.group.folder.title);
          }
          case "count-desc": {
            const cmp = b.group.totalNoteCount - a.group.totalNoteCount;
            return cmp !== 0
              ? cmp
              : folderCollator.compare(a.group.folder.title, b.group.folder.title);
          }
          case "name-asc":
            return folderCollator.compare(a.group.folder.title, b.group.folder.title);
        }
      });
    }

    return {
      directNotes: [],
      groups: notebookGroups.map((entry) => entry.group),
      folderNote: null,
      rootFolderDoc: null,
      totalCount,
    };
  }

  if (selection.kind === "favorites") {
    const favOrder = Array.from(new Set(options.favoriteIds ?? []));
    if (favOrder.length === 0) {
      return { directNotes: [], groups: [], folderNote: null, rootFolderDoc: null, totalCount: 0 };
    }

    const showHidden = options.showHiddenItems ?? true;
    const hiddenSet = options.hiddenNodeIds;
    const docById = new Map<string, DocItem>();
    for (const doc of docs) {
      if (doc.id && !docById.has(doc.id)) {
        docById.set(doc.id, doc);
      }
    }

    const nbById = new Map<string, SiyuanNotebook>();
    for (const nb of options.notebooks ?? []) {
      if (nb && nb.id && !nb.closed && !nbById.has(nb.id)) {
        nbById.set(nb.id, nb);
      }
    }

    const directNotes: DocItem[] = [];
    const groups: NoteFolderGroup[] = [];
    const seenGroupIds = new Set<string>();
    const seenDirectIds = new Set<string>();
    let totalCount = 0;

    for (const favId of favOrder) {
      if (favId.startsWith("nb:")) {
        const nbId = favId.slice(3);
        const nb = nbById.get(nbId);
        if (!nb || (!showHidden && hiddenSet?.has(favId)) || seenGroupIds.has(favId)) continue;
        seenGroupIds.add(favId);

        const nbRes = buildNotebookGrouped(nb.id, null);
        if (query && nbRes.totalCount === 0 && !nb.name.toLowerCase().includes(query)) {
          continue;
        }
        const syntheticNbDoc: DocItem = {
          id: favId,
          notebookId: nb.id,
          path: "/",
          hpath: "/",
          title: nb.name,
          parentDocId: null,
          ancestorIds: [],
          depth: 0,
          tags: [],
          created: "",
          updated: nbRes.latestUpdated,
          icon: formatSiyuanIcon(nb.icon),
          isPinned: false,
          isExplicitFolder: true,
          subFileCount: nbRes.directNotes.length + nbRes.groups.length,
        };
        groups.push({
          folder: syntheticNbDoc,
          notes: nbRes.directNotes,
          subgroups: nbRes.groups,
          totalNoteCount: nbRes.totalCount,
        });
        totalCount += nbRes.totalCount;
        continue;
      }

      const doc = docById.get(favId);
      if (!doc) continue;
      if (isDocFolder(doc, options.forcedDocIds)) {
        if ((!showHidden && hiddenSet?.has(doc.id)) || seenGroupIds.has(doc.id)) continue;
        seenGroupIds.add(doc.id);

        const folderRes = buildNotebookGrouped(doc.notebookId, doc.id);
        const favFolderDoc =
          doc.hasContent && matchesDocSearch(doc, query) ? doc : null;
        const groupTotal = folderRes.totalCount + (favFolderDoc ? 1 : 0);
        if (query && groupTotal === 0 && !doc.title.toLowerCase().includes(query)) {
          continue;
        }
        groups.push({
          folder: doc,
          folderDoc: favFolderDoc,
          notes: folderRes.directNotes,
          subgroups: folderRes.groups,
          totalNoteCount: groupTotal,
        });
        totalCount += groupTotal;
      } else if (!seenDirectIds.has(doc.id) && matchesDocSearch(doc, query)) {
        seenDirectIds.add(doc.id);
        directNotes.push(doc);
      }
    }

    directNotes.sort((a, b) => compareDocs(a, b, options.sortBy, true));
    totalCount += directNotes.length;

    return { directNotes, groups, folderNote: null, rootFolderDoc: null, totalCount };
  }

  if (selection.kind === "doc") {
    const selectedDoc = docs.find((doc) => doc.id === selection.docId) ?? null;
    const {
      directNotes: subDirectNotes,
      groups,
      totalCount: subTotalCount,
    } = buildNotebookGrouped(selection.notebookId, selection.docId);
    const selfMatched =
      selectedDoc && matchesDocSearch(selectedDoc, query) ? selectedDoc : null;
    const directNotes = selfMatched
      ? [selfMatched, ...subDirectNotes.filter((d) => d.id !== selfMatched.id)]
      : subDirectNotes;
    return {
      directNotes,
      groups,
      folderNote: null,
      rootFolderDoc: null,
      totalCount: subTotalCount + (selfMatched ? 1 : 0),
    };
  }

  const notebookId = selection.notebookId;
  const rootParentId = selection.kind === "folder" ? selection.docId : null;
  const folderNote =
    selection.kind === "folder"
      ? docs.find((doc) => doc.id === selection.docId) ?? null
      : null;

  const { directNotes, groups, totalCount } = buildNotebookGrouped(notebookId, rootParentId);
  const rootFolderDoc =
    folderNote && folderNote.hasContent && matchesDocSearch(folderNote, query)
      ? folderNote
      : null;
  return {
    directNotes,
    groups,
    folderNote,
    rootFolderDoc,
    totalCount: totalCount + (rootFolderDoc ? 1 : 0),
  };
}

export function flattenVisibleGroupedNotes(
  directNotes: DocItem[],
  groups: NoteFolderGroup[],
  collapsedGroupIds: Set<string>,
  forceExpandAll = false,
  directGroupId?: string,
  rootFolderDoc?: DocItem | null
): DocItem[] {
  const includeDirect =
    forceExpandAll || !directGroupId || !collapsedGroupIds.has(directGroupId);
  const result: DocItem[] = [];
  if (includeDirect) {
    if (rootFolderDoc) result.push(rootFolderDoc);
    result.push(...directNotes);
  }

  function visit(group: NoteFolderGroup) {
    if (!forceExpandAll && collapsedGroupIds.has(group.folder.id)) {
      return;
    }
    if (group.folderDoc) {
      result.push(group.folderDoc);
    }
    result.push(...group.notes);
    for (const sub of group.subgroups) {
      visit(sub);
    }
  }

  for (const group of groups) {
    visit(group);
  }
  return result;
}

export function formatRelativeTime(
  siyuanTimestamp: string,
  now = new Date(),
  labels: { today: string; yesterday: string } = { today: "今天", yesterday: "昨天" }
): string {
  if (!siyuanTimestamp || siyuanTimestamp.length < 8) return "";
  const year = Number(siyuanTimestamp.slice(0, 4));
  const month = Number(siyuanTimestamp.slice(4, 6));
  const day = Number(siyuanTimestamp.slice(6, 8));
  const hour = siyuanTimestamp.slice(8, 10) || "00";
  const minute = siyuanTimestamp.slice(10, 12) || "00";

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return "";
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(year, month - 1, day).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / 86_400_000);

  if (diffDays === 0) {
    return `${hour}:${minute}`;
  }
  if (diffDays === 1) {
    return `${labels.yesterday} ${hour}:${minute}`;
  }
  if (year === now.getFullYear()) {
    return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function escapeSqlString(input: string): string {
  return input.replace(/'/g, "''");
}

export function filterTopLevelDeleteDocs(docs: DocItem[]): DocItem[] {
  const unique: DocItem[] = [];
  const seen = new Set<string>();
  for (const doc of docs) {
    if (!doc || !doc.id || seen.has(doc.id)) continue;
    seen.add(doc.id);
    unique.push(doc);
  }
  return unique.filter((doc) => !doc.ancestorIds.some((ancId) => seen.has(ancId)));
}

export function computeInsertedDocOrder(
  existingDocOrder: Record<string, number>,
  siblingIdsInCurrentOrder: string[],
  newDocId: string,
  insertAtTop: boolean
): Record<string, number> {
  const seen = new Set<string>();
  const cleanSiblings: string[] = [];
  for (const id of siblingIdsInCurrentOrder) {
    if (!id || id === newDocId || seen.has(id)) continue;
    seen.add(id);
    cleanSiblings.push(id);
  }
  const ordered = insertAtTop ? [newDocId, ...cleanSiblings] : [...cleanSiblings, newDocId];
  const next: Record<string, number> = { ...existingDocOrder };
  ordered.forEach((id, index) => {
    next[id] = index;
  });
  return next;
}

export function filterOutDeletedRows(
  rows: RawDocRow[],
  deletedIds: Set<string>
): RawDocRow[] {
  if (deletedIds.size === 0) return rows;
  return rows.filter((row) => {
    if (!row || !row.id) return false;
    if (deletedIds.has(row.id)) return false;
    const { ancestorIds } = parseDocPath(row.path);
    return !ancestorIds.some((ancId) => deletedIds.has(ancId));
  });
}

export interface PendingMoveSnapshot {
  ids: Set<string>;
  originalRows: RawDocRow[];
  newRows: RawDocRow[] | null;
}

/**
 * Merge freshly fetched rows with the local moves that are still in flight.
 *
 * SiYuan commits a move to the file tree before the SQLite index catches up,
 * so a background refresh can legitimately return either the old path, the new
 * path, or nothing at all for a just-moved document. Every id owned by a
 * pending move is removed from the fetched rows first, then put back as either
 * the authoritative server row (once it reports the destination) or the
 * optimistic placeholder. Dropping it in between is what made moved documents
 * blink out until a later manual refresh.
 */
export function reconcilePendingMoves(
  fetchedRows: RawDocRow[],
  pendingMoves: ReadonlyArray<readonly [string, PendingMoveSnapshot]>
): { rows: RawDocRow[]; reconciledKeys: string[] } {
  if (pendingMoves.length === 0) {
    return { rows: fetchedRows, reconciledKeys: [] };
  }

  const hiddenIds = new Set<string>();
  for (const [, pending] of pendingMoves) {
    for (const id of pending.ids) hiddenIds.add(id);
  }

  const byId = new Map<string, RawDocRow>();
  for (const row of fetchedRows) {
    if (row?.id) byId.set(row.id, row);
  }

  const next = fetchedRows.filter((row) => !hiddenIds.has(row.id));
  const seen = new Set<string>(next.map((row) => row.id));
  const reconciledKeys: string[] = [];

  for (const [key, pending] of pendingMoves) {
    const oldPathById = new Map(pending.originalRows.map((row) => [row.id, row.path]));

    // The kernel call has not resolved yet. Keep the pre-move rows visible so
    // a refresh during the await cannot make the whole subtree vanish.
    if (!pending.newRows) {
      for (const row of pending.originalRows) {
        if (!seen.has(row.id)) {
          next.push({ ...row });
          seen.add(row.id);
        }
      }
      continue;
    }

    let reconciled = true;
    for (const optimistic of pending.newRows) {
      const serverRow = byId.get(optimistic.id);
      const oldPath = oldPathById.get(optimistic.id);
      // The index has committed the move once it reports the destination, or
      // at least a path that differs from the pre-move one. Being tolerant of
      // a small path mismatch avoids keeping a stale placeholder forever.
      const committed =
        serverRow !== undefined &&
        serverRow.box === optimistic.box &&
        (serverRow.path === optimistic.path ||
          (oldPath !== undefined && serverRow.path !== oldPath));
      if (committed && serverRow) {
        // The index now reports the destination: the authoritative row was
        // filtered out above, so it MUST be put back or the document disappears.
        if (!seen.has(serverRow.id)) {
          next.push(serverRow);
          seen.add(serverRow.id);
        }
      } else {
        reconciled = false;
        if (!seen.has(optimistic.id)) {
          next.push({ ...optimistic });
          seen.add(optimistic.id);
        }
      }
    }
    if (reconciled) reconciledKeys.push(key);
  }

  return { rows: next, reconciledKeys };
}

/**
 * Build the optimistic rows for a just-moved document *and its whole subtree*.
 *
 * `listDocsByPath` only returns the direct children of the destination folder,
 * so descendants of a moved folder are not in that list. Rebasing the old
 * relative paths onto the new root path keeps the hierarchy intact; the old
 * implementation flattened every descendant to `${targetPath}/${fileName}`,
 * which made a moved folder's children disappear from the tree until a refresh.
 */
export function buildOptimisticMoveRows(
  originalRows: RawDocRow[],
  rootDocId: string,
  rootNewPath: string,
  notebookId: string,
  parentHpath: string
): RawDocRow[] {
  const rootRow = originalRows.find((row) => row.id === rootDocId) ?? originalRows[0];
  if (!rootRow) return [];

  const oldRootDir = rootRow.path.replace(/\.sy$/i, "");
  const newRootDir = rootNewPath.replace(/\.sy$/i, "");
  const oldRootHpath = (rootRow.hpath ?? "").replace(/\/+$/, "");
  const newParentHpath = (parentHpath ?? "").replace(/\/+$/, "");
  const rootTitle =
    oldRootHpath.split("/").filter(Boolean).pop() || rootRow.content || rootRow.id;
  const newRootHpath = `${newParentHpath}/${rootTitle}`;

  return originalRows.map((row) => {
    const isRoot = row.id === rootDocId;
    const relativePath = row.path.startsWith(`${oldRootDir}/`)
      ? row.path.slice(oldRootDir.length)
      : `/${row.path.split("/").pop() ?? `${row.id}.sy`}`;
    const relativeHpath =
      oldRootHpath && (row.hpath ?? "").startsWith(oldRootHpath)
        ? (row.hpath ?? "").slice(oldRootHpath.length)
        : "";
    return {
      ...row,
      box: notebookId,
      path: isRoot ? rootNewPath : `${newRootDir}${relativePath}`,
      hpath: `${newRootHpath}${relativeHpath}`,
    };
  });
}

export function updateIalAttr(
  ial: string | undefined,
  key: string,
  value: string
): string {
  const attrs = parseIal(ial);
  if (value) {
    attrs[key] = value;
  } else {
    delete attrs[key];
  }
  const pairs = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`);
  return pairs.length > 0 ? `{: ${pairs.join(" ")}}` : "";
}

export interface PendingAttrOverride {
  docId: string;
  key: string;
  value: string;
  updated?: string;
  expiresAt: number;
}

export function applyPendingAttrOverrides(
  rows: RawDocRow[],
  overrides: Map<string, PendingAttrOverride>,
  options: {
    now?: number;
    canReconcileSql?: boolean;
    reconciledDocIds?: Set<string>;
  } = {}
): RawDocRow[] {
  if (overrides.size === 0) return rows;
  const now = options.now ?? Date.now();
  const byDocId = new Map<string, Array<{ mapKey: string; item: PendingAttrOverride }>>();

  for (const [mapKey, item] of overrides.entries()) {
    if (item.expiresAt <= now) {
      overrides.delete(mapKey);
      continue;
    }
    const list = byDocId.get(item.docId);
    if (list) {
      list.push({ mapKey, item });
    } else {
      byDocId.set(item.docId, [{ mapKey, item }]);
    }
  }

  if (byDocId.size === 0) return rows;

  return rows.map((row) => {
    const entries = byDocId.get(row.id);
    if (!entries || entries.length === 0) return row;

    const attrs = parseIal(row.ial);
    const rowReconciledBySql =
      Boolean(options.canReconcileSql) &&
      (!options.reconciledDocIds || options.reconciledDocIds.has(row.id));

    let nextIal = row.ial || "";
    let nextUpdated = row.updated;
    let changed = false;

    for (const { mapKey, item } of entries) {
      const currentVal = attrs[item.key] ?? "";
      if (rowReconciledBySql && currentVal === item.value) {
        overrides.delete(mapKey);
        continue;
      }
      nextIal = updateIalAttr(nextIal, item.key, item.value);
      if (item.updated && item.updated > (attrs.updated || row.updated || "")) {
        nextIal = updateIalAttr(nextIal, "updated", item.updated);
        nextUpdated = item.updated;
      }
      changed = true;
    }

    return changed ? { ...row, ial: nextIal, updated: nextUpdated } : row;
  });
}

export interface PendingCreate {
  docId: string;
  row: RawDocRow;
  expiresAt: number;
}

/**
 * Keep locally-created optimistic rows visible until SiYuan's SQL index catches up.
 *
 * createDocWithMd resolves as soon as the .sy file is written, but the blocks table
 * queried by fetchAllDocsViaSql is updated asynchronously. Without this guard the
 * next silent refresh would drop the just-created folder for a moment. Entries are
 * removed once the real row appears in the SQL result (or after they expire).
 */
export function mergePendingCreates(
  rows: RawDocRow[],
  pending: Map<string, PendingCreate>,
  options: { now?: number; reconciledDocIds?: Set<string> } = {}
): RawDocRow[] {
  if (pending.size === 0) return rows;
  const now = options.now ?? Date.now();
  const reconciled = options.reconciledDocIds;
  let next: RawDocRow[] | null = null;

  for (const [key, item] of pending.entries()) {
    if (item.expiresAt <= now || (reconciled?.has(item.docId) ?? false)) {
      pending.delete(key);
      continue;
    }
    if ((next ?? rows).some((row) => row.id === item.docId)) continue;
    if (next === null) next = [...rows];
    next.push({ ...item.row });
  }

  return next ?? rows;
}

export type DocSelectionModifier = "single" | "toggle" | "range" | "split";

export interface DocSelectionState {
  selectedIds: string[];
  anchorId: string | null;
}

/**
 * Resolve a list-card click into the next multi-selection state.
 * - single: clear the set (the card is opened instead)
 * - toggle: Ctrl/Cmd adds or removes exactly one item
 * - range: Shift selects the inclusive visible range from the anchor
 * orderedIds must follow the visible list order (grouping / sorting included).
 */
export function resolveDocSelection(
  current: DocSelectionState,
  docId: string,
  orderedIds: string[],
  modifier: DocSelectionModifier
): DocSelectionState {
  if (modifier === "toggle") {
    const has = current.selectedIds.includes(docId);
    return {
      selectedIds: has
        ? current.selectedIds.filter((id) => id !== docId)
        : [...current.selectedIds, docId],
      anchorId: docId,
    };
  }
  if (modifier === "range") {
    const anchorIdx = current.anchorId ? orderedIds.indexOf(current.anchorId) : -1;
    const currentIdx = orderedIds.indexOf(docId);
    if (anchorIdx < 0 || currentIdx < 0) {
      return { selectedIds: [docId], anchorId: docId };
    }
    const from = Math.min(anchorIdx, currentIdx);
    const to = Math.max(anchorIdx, currentIdx);
    return { selectedIds: orderedIds.slice(from, to + 1), anchorId: current.anchorId };
  }
  // "single" and "split" both mean the multi-selection is dismissed.
  return { selectedIds: [], anchorId: docId };
}

export function getDocClickModifier(event: {
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey?: boolean;
}): DocSelectionModifier {
  if (event.shiftKey) return "range";
  if (event.ctrlKey || event.metaKey) return "toggle";
  if (event.altKey) return "split";
  return "single";
}

/**
 * Ctrl/Cmd held while right-clicking bypasses Folio's own context menu and
 * opens SiYuan's native document-tree menu. On macOS a Ctrl+click IS the
 * system right-click gesture, so those users get the native menu with
 * Ctrl+click and Folio's menu with a plain two-finger / right-button click.
 */
export function shouldOpenNativeContextMenu(event: {
  ctrlKey: boolean;
  metaKey: boolean;
}): boolean {
  return event.ctrlKey || event.metaKey;
}

/**
 * Resolve the targets handed to SiYuan's openDocTreeMenu.
 * A plain right-click targets only that document. When the document belongs to
 * an active multi-selection, the whole selection is passed so native actions
 * (move, delete, export, ...) apply to every selected document; the
 * right-clicked document stays first as the primary target.
 */
export function resolveNativeMenuItems(
  docId: string,
  notebookId: string,
  selectedIds: readonly string[],
  docById: ReadonlyMap<string, { id: string; notebookId: string }>
): Array<{ notebookId: string; id?: string }> {
  if (selectedIds.length < 2 || !selectedIds.includes(docId)) {
    return [{ notebookId, id: docId }];
  }
  const items: Array<{ notebookId: string; id?: string }> = [{ notebookId, id: docId }];
  const seen = new Set<string>([docId]);
  for (const id of selectedIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const found = docById.get(id);
    if (found) items.push({ notebookId: found.notebookId, id });
  }
  return items;
}

/**
 * Drop invalid members of a batch move: the target itself and its ancestors
 * (which would nest a folder into itself or one of its descendants).
 * Descendants of the target stay allowed so they can be promoted up into an
 * ancestor folder or reordered next to a parent.
 */
export function filterBatchMoveIds(
  sourceIds: string[],
  targetId: string | undefined,
  ancestorsByDocId: Map<string, string[]>
): string[] {
  const unique = [...new Set(sourceIds)];
  if (!targetId) return unique;
  const targetAncestors = ancestorsByDocId.get(targetId) ?? [];
  const blocked = new Set([targetId, ...targetAncestors]);
  return unique.filter((id) => !blocked.has(id));
}

export interface TreeDragDocInfo {
  id: string;
  notebookId: string;
  parentDocId: string | null;
  ancestorIds: string[];
}

export type TreeDropAction = "before" | "after" | "into" | null;

export function resolveTreeDropAction(params: {
  dragKind: "notebook" | "doc";
  sourceNotebookId?: string;
  sourceDocs?: ReadonlyArray<TreeDragDocInfo>;
  targetKind: "notebook" | "folder" | "doc";
  targetNotebookId: string;
  targetDoc?: TreeDragDocInfo;
  pointerRatio: number;
}): TreeDropAction {
  const {
    dragKind,
    sourceNotebookId,
    sourceDocs,
    targetKind,
    targetNotebookId,
    targetDoc,
    pointerRatio,
  } = params;

  if (dragKind === "notebook") {
    if (targetKind !== "notebook" || !sourceNotebookId || sourceNotebookId === targetNotebookId) {
      return null;
    }
    return pointerRatio < 0.5 ? "before" : "after";
  }

  if (!sourceDocs || sourceDocs.length === 0) return null;

  if (targetKind === "notebook") {
    const canIntoRoot = sourceDocs.some(
      (s) => s.notebookId !== targetNotebookId || s.parentDocId !== null
    );
    return canIntoRoot ? "into" : null;
  }

  if (!targetDoc) return null;

  const nonCyclic = sourceDocs.filter(
    (s) => s.id !== targetDoc.id && !targetDoc.ancestorIds.includes(s.id)
  );
  if (nonCyclic.length === 0) return null;

  const canInto = nonCyclic.some(
    (s) => !(s.notebookId === targetDoc.notebookId && s.parentDocId === targetDoc.id)
  );
  const canReorder = nonCyclic.length > 0;

  if (canInto && canReorder) {
    if (pointerRatio < 0.25) return "before";
    if (pointerRatio > 0.75) return "after";
    return "into";
  }
  if (canInto) return "into";
  return pointerRatio < 0.5 ? "before" : "after";
}

export interface TransferTargetEvaluation {
  allowed: boolean;
  isCurrentParent: boolean;
  reason?: "self" | "descendant" | "sameParent";
}

export function evaluateTransferTarget(
  sources: ReadonlyArray<TreeDragDocInfo>,
  target: { notebookId: string; docId?: string; ancestorIds?: string[] },
  mode: "move" | "copy"
): TransferTargetEvaluation {
  const targetParentId = target.docId ?? null;
  const isCurrentParent =
    sources.length > 0 &&
    sources.every(
      (s) => s.notebookId === target.notebookId && s.parentDocId === targetParentId
    );

  if (mode === "copy") {
    return { allowed: true, isCurrentParent };
  }

  const targetAncestors = target.ancestorIds ?? [];
  const movable = sources.filter((s) => {
    if (target.docId && (s.id === target.docId || targetAncestors.includes(s.id))) {
      return false;
    }
    return !(s.notebookId === target.notebookId && s.parentDocId === targetParentId);
  });

  if (movable.length > 0) {
    return { allowed: true, isCurrentParent };
  }

  let reason: "self" | "descendant" | "sameParent" = "sameParent";
  if (target.docId && sources.some((s) => s.id === target.docId)) {
    reason = "self";
  } else if (target.docId && sources.some((s) => targetAncestors.includes(s.id))) {
    reason = "descendant";
  }

  return { allowed: false, isCurrentParent, reason };
}

export function resolveTargetChildPath(targetPath: string, fileName: string): string {
  const cleanName = fileName.replace(/^\/+/, "");
  if (!targetPath || targetPath === "/") return `/${cleanName}`;
  const dir = targetPath.replace(/\.sy$/i, "").replace(/\/+$/, "");
  return `${dir}/${cleanName}`;
}

export function bindMenuAction(
  menu: { close: () => void },
  action: () => unknown
): () => void {
  return () => {
    menu.close();
    action();
  };
}

export function groupNotesByDate(
  notes: DocItem[],
  sortBy: SortOrder,
  now = new Date(),
  labels: {
    pinned: string;
    today: string;
    yesterday: string;
    last7Days: string;
    last30Days: string;
  } = {
    pinned: "置顶文档",
    today: "今天",
    yesterday: "昨天",
    last7Days: "最近 7 天",
    last30Days: "最近 30 天",
  }
): DateNoteGroup[] {
  const pinnedNotes: DocItem[] = [];
  const otherNotes: DocItem[] = [];
  for (const note of notes) {
    if (note.isPinned) {
      pinnedNotes.push(note);
    } else {
      otherNotes.push(note);
    }
  }

  const groups: DateNoteGroup[] = [];
  if (pinnedNotes.length > 0) {
    groups.push({ key: "pinned", label: labels.pinned, notes: pinnedNotes });
  }

  const useCreated = sortBy.startsWith("created");
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const bucketMap = new Map<string, DateNoteGroup>();

  for (const note of otherNotes) {
    const raw = useCreated ? note.created || note.updated : note.updated || note.created;
    const year = Number(raw.slice(0, 4));
    const month = Number(raw.slice(4, 6));
    const day = Number(raw.slice(6, 8));

    let key = "unknown";
    let label = "未知日期";

    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day) && year > 1900) {
      const startOfTarget = new Date(year, month - 1, day).getTime();
      const diffDays = Math.round((startOfToday - startOfTarget) / 86_400_000);

      if (diffDays <= 0) {
        key = "today";
        label = labels.today;
      } else if (diffDays === 1) {
        key = "yesterday";
        label = labels.yesterday;
      } else if (diffDays <= 7) {
        key = "last7";
        label = labels.last7Days;
      } else if (diffDays <= 30) {
        key = "last30";
        label = labels.last30Days;
      } else {
        key = `${year}-${String(month).padStart(2, "0")}`;
        label = `${year}-${String(month).padStart(2, "0")}`;
      }
    }

    let bucket = bucketMap.get(key);
    if (!bucket) {
      bucket = { key, label, notes: [] };
      bucketMap.set(key, bucket);
      groups.push(bucket);
    }
    bucket.notes.push(note);
  }

  return groups;
}

export function resolveFolderAppearance(
  config: NavigatorConfig,
  _scopeKey: string | null = null
): {
  mode: ListDensityMode;
  titleRows: 1 | 2 | 3;
  previewRows: 1 | 2 | 3;
  textCount: TextCountDisplay;
  hasOverride: boolean;
} {
  return {
    mode: config.listMode,
    titleRows: config.fileNameRows,
    previewRows: config.previewRows,
    textCount: config.textCountDisplay,
    hasOverride: false,
  };
}

export function getDateActivityMap(docs: DocItem[]): Map<string, number> {
  const counts = new Map<string, Set<string>>();
  for (const doc of docs) {
    for (const raw of [doc.updated, doc.created]) {
      if (!raw || raw.length < 8) continue;
      const dateKey = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
      let set = counts.get(dateKey);
      if (!set) {
        set = new Set<string>();
        counts.set(dateKey, set);
      }
      set.add(doc.id);
    }
  }
  const result = new Map<string, number>();
  for (const [k, set] of counts.entries()) {
    result.set(k, set.size);
  }
  return result;
}

export function countTextStats(text: string): TextStats {
  if (!text) return { chars: 0, words: 0 };
  const chars = text.replace(/\s+/g, "").length;
  const cjkMatches = text.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjk = text.replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, " ").trim();
  const latinWords = nonCjk ? nonCjk.split(/\s+/).filter(Boolean).length : 0;
  return { chars, words: cjkCount + latinWords };
}

export function getWorkspaceName(
  workspaceDir?: string,
  fallback = "Workspace"
): string {
  const cleaned = (workspaceDir ?? "").trim().replace(/[\\/]+$/, "");
  if (!cleaned) return fallback;
  const parts = cleaned.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || fallback;
}

export function filterNotebookRootDocs(
  docs: DocItem[],
  notebooks: SiyuanNotebook[],
  forcedDocIds?: ReadonlySet<string>
): DocItem[] {
  if (docs.length === 0 || notebooks.length === 0) return docs;
  const notebookNameById = new Map<string, string>();
  for (const nb of notebooks) {
    const normalized = (nb.name || "").trim().toLowerCase();
    if (normalized) {
      notebookNameById.set(nb.id, normalized);
    }
  }
  if (notebookNameById.size === 0) return docs;

  return docs.filter((doc) => {
    if (doc.parentDocId !== null || doc.subFileCount > 0 || forcedDocIds?.has(doc.id)) {
      return true;
    }
    const nbName = notebookNameById.get(doc.notebookId);
    if (!nbName) return true;
    return doc.title.trim().toLowerCase() !== nbName;
  });
}

export function clampSwipeDelta(
  currentView: "nav" | "list",
  deltaX: number,
  containerWidth: number
): number {
  const width = Math.max(1, containerWidth);
  if (currentView === "list") {
    return Math.max(0, Math.min(width, deltaX));
  }
  return Math.max(-width, Math.min(0, deltaX));
}

export function computeSinglePaneProgress(
  currentView: "nav" | "list",
  swipeOffsetPx: number,
  containerWidth: number
): number {
  const width = Math.max(1, containerWidth);
  const clamped = clampSwipeDelta(currentView, swipeOffsetPx, width);
  if (currentView === "list") {
    return Math.max(0, Math.min(1, 1 - clamped / width));
  }
  return Math.max(0, Math.min(1, -clamped / width));
}

export function decideSwipeTarget(params: {
  currentView: "nav" | "list";
  deltaX: number;
  velocityX: number;
  containerWidth: number;
}): "nav" | "list" {
  const { currentView, deltaX, velocityX, containerWidth } = params;
  const distanceThreshold = Math.max(48, Math.max(1, containerWidth) * 0.22);
  if (currentView === "list") {
    if (deltaX >= distanceThreshold || (deltaX >= 22 && velocityX >= 0.35)) {
      return "nav";
    }
    return "list";
  }
  if (-deltaX >= distanceThreshold || (-deltaX >= 22 && velocityX <= -0.35)) {
    return "list";
  }
  return "nav";
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatSiyuanTimestamp(epoch?: number, human?: string): string {
  if (typeof epoch === "number" && Number.isFinite(epoch) && epoch > 0) {
    const ms = epoch < 1e12 ? epoch * 1000 : epoch;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
    }
  }
  if (human) {
    const digits = human.replace(/[^0-9]/g, "");
    if (digits.length >= 8) {
      return digits.slice(0, 14).padEnd(14, "0");
    }
  }
  return "";
}

export interface FileTreeDocEntry {
  id: string;
  path: string;
  name?: string;
  icon?: string;
  ctime?: number;
  mtime?: number;
  hCtime?: string;
  hMtime?: string;
}

export function buildFileTreeDocRow(
  notebookId: string,
  entry: FileTreeDocEntry,
  parentHpath = ""
): RawDocRow {
  const cleanTitle = (entry.name || "").replace(/\.sy$/i, "").trim();
  const baseHpath = parentHpath.replace(/\/+$/, "");
  const hpath = `${baseHpath}/${cleanTitle || entry.id}`;
  const created = formatSiyuanTimestamp(entry.ctime, entry.hCtime);
  const updated = formatSiyuanTimestamp(entry.mtime, entry.hMtime) || created;
  const ialParts: string[] = [`id="${entry.id}"`];
  if (entry.icon && entry.icon.trim()) {
    ialParts.push(`icon="${entry.icon.trim()}"`);
  }
  if (updated) {
    ialParts.push(`updated="${updated}"`);
  }
  return {
    id: entry.id,
    box: notebookId,
    path: entry.path,
    hpath,
    content: cleanTitle,
    tag: "",
    created,
    updated,
    ial: `{: ${ialParts.join(" ")}}`,
  };
}

export function mergeSqlAndTreeRows(
  sqlRows: RawDocRow[],
  treeRows: RawDocRow[]
): RawDocRow[] {
  if (treeRows.length === 0) return sqlRows;
  if (sqlRows.length === 0) return treeRows;
  const merged = new Map<string, RawDocRow>();
  for (const row of treeRows) {
    merged.set(row.id, row);
  }
  for (const row of sqlRows) {
    merged.set(row.id, row);
  }
  return Array.from(merged.values());
}

export function findIncompleteSqlNotebooks(
  notebooks: SiyuanNotebook[],
  sqlRows: RawDocRow[],
  rootEntriesByNotebook: Map<string, Array<{ id: string }>>
): SiyuanNotebook[] {
  const sqlCountByNotebook = new Map<string, number>();
  const sqlIds = new Set<string>();
  for (const row of sqlRows) {
    sqlIds.add(row.id);
    sqlCountByNotebook.set(row.box, (sqlCountByNotebook.get(row.box) ?? 0) + 1);
  }

  return notebooks.filter((nb) => {
    const count = sqlCountByNotebook.get(nb.id) ?? 0;
    const roots = rootEntriesByNotebook.get(nb.id);
    if (count === 0) {
      // Probe filetree if SQL returned nothing (unless root list already proved empty)
      return roots === undefined || roots.length > 0;
    }
    if (!roots || roots.length === 0) {
      return false;
    }
    return roots.some((entry) => !sqlIds.has(entry.id));
  });
}

/**
 * Row-height driven font size, shared by compact list rows and navigation tree
 * rows (Notebook Navigator's "scale text with row height" behaviour).
 *
 * Reference: Notebook Navigator starts from a 28px row / 13px font and scales the
 * font down in two discrete steps as the row shrinks (<=24px: -1, <=22px: -2).
 * Folio keeps those steps and mirrors them upwards so taller rows also get
 * slightly larger text. When scaleText is off the font size is untouched.
 */
export function getScaledFontSizeByHeight(
  baseFontSize: number,
  itemHeight: number,
  scaleText: boolean
): number {
  if (!scaleText) return baseFontSize;
  let delta = 0;
  if (itemHeight <= 22) delta = -2;
  else if (itemHeight <= 24) delta = -1;
  else if (itemHeight >= 36) delta = 2;
  else if (itemHeight >= 32) delta = 1;
  return Math.max(10, Math.min(18, baseFontSize + delta));
}

/** Compact list rows use the same row-height driven scale as navigation rows. */
export function getCompactFontSize(
  baseFontSize: number,
  compactItemHeight: number,
  scaleText: boolean
): number {
  return getScaledFontSizeByHeight(baseFontSize, compactItemHeight, scaleText);
}

/** Navigation tree rows scale their font together with the row height. */
export function getNavFontSize(
  baseFontSize: number,
  navItemHeight: number,
  scaleText: boolean
): number {
  return getScaledFontSizeByHeight(baseFontSize, navItemHeight, scaleText);
}

/**
 * Resolved height of a pane's top toolbar. A configured height of 0 means
 * "auto": keep the original 36px at the default 16px glyph and grow the bar
 * by 1px for every 1px the icon grows, so larger icons are never cramped.
 */
export function getToolbarHeight(configuredHeight: number, iconSize: number): number {
  return configuredHeight > 0 ? configuredHeight : iconSize + 20;
}
