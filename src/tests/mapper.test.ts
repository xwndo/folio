import { describe, it, expect } from "vitest";
import {
  applyPendingAttrOverrides,
  bindMenuAction,
  buildDocItems,
  buildFileTreeDocRow,
  buildHybridTree,
  setCustomDocOrder,
  buildOptimisticMoveRows,
  buildTagTree,
  clampSwipeDelta,
  computeInsertedDocOrder,
  computeSinglePaneProgress,
  countTextStats,
  decideSwipeTarget,
  escapeSqlString,
  evaluateTransferTarget,
  extractFirstMarkdownImage,
  extractSiyuanDocId,
  extractTitleImgUrl,
  filterBatchMoveIds,
  filterNotebookRootDocs,
  filterOutDeletedRows,
  filterTopLevelDeleteDocs,
  findIncompleteSqlNotebooks,
  flattenVisibleGroupedNotes,
  formatRelativeTime,
  formatSiyuanIcon,
  formatSiyuanTimestamp,
  getCompactFontSize,
  getDateActivityMap,
  getDocClickModifier,
  getGroupedNotesForSelection,
  getNavFontSize,
  getNotebookTreeEntries,
  getNotesForSelection,
  getWorkspaceName,
  groupNotesByDate,
  isDocFolder,
  mergePendingCreates,
  mergeSqlAndTreeRows,
  normalizeForcedDocIds,
  parseDocPath,
  parseIal,
  parseTags,
  reconcilePendingMoves,
  resolveDocSelection,
  resolveFolderAppearance,
  resolveNativeMenuItems,
  resolveTargetChildPath,
  resolveTreeDropAction,
  shouldOpenNativeContextMenu,
  getScaledFontSizeByHeight,
  getToolbarHeight,
  stripMarkdownForPreview,
  updateIalAttr,
  type PendingCreate,
} from "../core/mapper";
import { DEFAULT_CONFIG, type RawDocRow, type SiyuanNotebook } from "../core/types";

describe("parseIal", () => {
  it("parses SiYuan IAL attributes including custom flags", () => {
    const ial = '{: id="20240101120000-abc" updated="20240102100000" icon="1f4c1" custom-nn-pinned="1" custom-nn-folder="1"}';
    expect(parseIal(ial)).toEqual({
      id: "20240101120000-abc",
      updated: "20240102100000",
      icon: "1f4c1",
      "custom-nn-pinned": "1",
      "custom-nn-folder": "1",
    });
  });

  it("handles undefined or empty strings", () => {
    expect(parseIal(undefined)).toEqual({});
    expect(parseIal("")).toEqual({});
  });
});

describe("formatSiyuanIcon", () => {
  it("converts hex codepoints and compound emojis", () => {
    expect(formatSiyuanIcon("1f4c1")).toEqual({ type: "emoji", value: "📁" });
    expect(formatSiyuanIcon("1f468-200d-1f4bb")).toEqual({ type: "emoji", value: "👨‍💻" });
  });

  it("resolves custom, network and dynamic icons to renderable URLs", () => {
    expect(formatSiyuanIcon("custom/logo.png")).toEqual({
      type: "image",
      value: "/emojis/custom/logo.png",
    });
    expect(formatSiyuanIcon("https://example.com/icon.png")).toEqual({
      type: "image",
      value: "https://example.com/icon.png",
    });
    expect(formatSiyuanIcon("api/icon/getDynamicIcon?type=1&amp;content=Folio")).toEqual({
      type: "image",
      value: "/api/icon/getDynamicIcon?type=1&content=Folio",
    });
    expect(formatSiyuanIcon("")).toEqual({ type: "none", value: "" });
  });
});

describe("parseDocPath", () => {
  it("extracts docId, parentDocId, depth and ancestorIds", () => {
    expect(parseDocPath("/20240101-root.sy")).toEqual({
      docId: "20240101-root",
      parentDocId: null,
      depth: 0,
      ancestorIds: [],
    });

    expect(parseDocPath("/20240101-root/20240102-sub/20240103-leaf.sy")).toEqual({
      docId: "20240103-leaf",
      parentDocId: "20240102-sub",
      depth: 2,
      ancestorIds: ["20240101-root", "20240102-sub"],
    });
  });
});

describe("parseTags & stripMarkdownForPreview", () => {
  it("parses hierarchical SiYuan tags cleanly", () => {
    expect(parseTags("#work/project# #reading# #work/project#")).toEqual([
      "work/project",
      "reading",
    ]);
  });

  it("strips markdown syntax and block references for preview snippets", () => {
    const raw = '## 标题\n- [x] 完成 ((20240101-aaa "需求文档")) 和 [链接](https://example.com) **加粗**';
    expect(stripMarkdownForPreview(raw, 80)).toBe("标题 完成 需求文档 和 链接 加粗");
  });
});

describe("buildHybridTree & getNotesForSelection", () => {
  const notebooks: SiyuanNotebook[] = [
    { id: "nb-work", name: "工作区", icon: "1f4bc", sort: 1, closed: false },
    { id: "nb-closed", name: "已关闭", icon: "", sort: 2, closed: true },
  ];

  const rows: RawDocRow[] = [
    {
      id: "doc-folder-a",
      box: "nb-work",
      path: "/doc-folder-a.sy",
      hpath: "/项目规划",
      content: "项目规划",
      tag: "#work#",
      created: "20260101090000",
      updated: "20260105090000",
      ial: '{: id="doc-folder-a" updated="20260105090000"}',
    },
    {
      id: "doc-child-1",
      box: "nb-work",
      path: "/doc-folder-a/doc-child-1.sy",
      hpath: "/项目规划/里程碑",
      content: "里程碑",
      tag: "#work/milestone#",
      created: "20260102090000",
      updated: "20260106100000",
      ial: '{: id="doc-child-1" custom-nn-pinned="1"}',
    },
    {
      id: "doc-child-2",
      box: "nb-work",
      path: "/doc-folder-a/doc-child-2.sy",
      hpath: "/项目规划/会议记录",
      content: "会议记录",
      tag: "#work#",
      created: "20260103090000",
      updated: "20260107100000",
      ial: '{: id="doc-child-2"}',
    },
    {
      id: "doc-grandchild",
      box: "nb-work",
      path: "/doc-folder-a/doc-child-2/doc-grandchild.sy",
      hpath: "/项目规划/会议记录/周会",
      content: "周会",
      tag: "#meeting#",
      created: "20260104090000",
      updated: "20260108100000",
      ial: '{: id="doc-grandchild"}',
    },
    {
      id: "doc-empty-folder",
      box: "nb-work",
      path: "/doc-empty-folder.sy",
      hpath: "/归档目录",
      content: "归档目录",
      created: "20260101080000",
      updated: "20260101080000",
      ial: '{: id="doc-empty-folder" custom-nn-folder="1"}',
    },
    {
      id: "doc-standalone",
      box: "nb-work",
      path: "/doc-standalone.sy",
      hpath: "/随手记",
      content: "随手记",
      created: "20260109090000",
      updated: "20260109090000",
      ial: '{: id="doc-standalone"}',
    },
  ];

  const previews = new Map<string, string>([
    ["doc-child-1:20260106100000:11", "Q1 目标拆解"],
    ["doc-standalone:20260109090000:11", "临时记录灵感"],
  ]);

  const docs = buildDocItems(rows, { previewMap: previews });

  it("restores the same manual folder order in the tree and grouped list", () => {
    try {
      for (const ids of [["doc-folder-a", "doc-empty-folder"], ["doc-empty-folder", "doc-folder-a"]]) {
        setCustomDocOrder({ [ids[0]]: 0, [ids[1]]: 1 });
        const tree = buildHybridTree(notebooks, docs, "custom");
        expect(tree.notebookNodes[0].children.map(n => n.docId)).toEqual(ids);
        const list = getGroupedNotesForSelection(docs, { kind: "notebook", notebookId: "nb-work" },
          { searchQuery: "", sortBy: "updated-desc", navSortBy: "custom" });
        expect(list.groups.map(g => g.folder.id)).toEqual(ids);
      }
    } finally {
      setCustomDocOrder({});
    }
  });

  it("builds hybrid tree with parent docs and explicit folder markers", () => {
    const { notebookNodes } = buildHybridTree(notebooks, docs);
    expect(notebookNodes).toHaveLength(1);
    const workNb = notebookNodes[0];
    expect(workNb.name).toBe("工作区");
    expect(workNb.totalNoteCount).toBe(6);

    // Only doc-folder-a (has children) and doc-empty-folder (custom-nn-folder=1) appear as folders;
    // doc-standalone has 0 children and no folder marker so it stays a leaf note.
    const folderIds = workNb.children.map((c) => c.nodeId);
    expect(folderIds).toContain("doc-folder-a");
    expect(folderIds).toContain("doc-empty-folder");
    expect(folderIds).not.toContain("doc-standalone");

    const folderA = workNb.children.find((c) => c.nodeId === "doc-folder-a")!;
    expect(folderA.directNoteCount).toBe(2);
    expect(folderA.totalNoteCount).toBe(3);
    expect(folderA.children.map((c) => c.nodeId)).toEqual(["doc-child-2"]);
  });

  it("filters direct vs recursive children and exposes folderNote", () => {
    const directRes = getNotesForSelection(
      docs,
      { kind: "folder", notebookId: "nb-work", docId: "doc-folder-a", path: "/doc-folder-a.sy" },
      { includeSubdocs: false, searchQuery: "", sortBy: "updated-desc" }
    );
    expect(directRes.folderNote?.id).toBe("doc-folder-a");
    // Pinned doc-child-1 floats above doc-child-2 even though doc-child-2 is newer
    expect(directRes.notes.map((d) => d.id)).toEqual(["doc-child-1", "doc-child-2"]);
    expect(directRes.notes[0].preview).toBe("Q1 目标拆解");

    const recursiveRes = getNotesForSelection(
      docs,
      { kind: "folder", notebookId: "nb-work", docId: "doc-folder-a", path: "/doc-folder-a.sy" },
      { includeSubdocs: true, searchQuery: "", sortBy: "updated-desc" }
    );
    expect(recursiveRes.notes.map((d) => d.id)).toEqual([
      "doc-child-1",
      "doc-grandchild",
      "doc-child-2",
    ]);
  });

  it("builds nested tag tree and supports prefix filtering", () => {
    const tagTree = buildTagTree(docs);
    const workTag = tagTree.find((t) => t.name === "work")!;
    expect(workTag.count).toBe(3);
    expect(workTag.children[0]).toMatchObject({
      name: "milestone",
      fullPath: "work/milestone",
      count: 1,
    });

    const filtered = getNotesForSelection(
      docs,
      { kind: "tag", tag: "work" },
      { includeSubdocs: false, searchQuery: "", sortBy: "title-asc" }
    );
    expect(filtered.notes.map((d) => d.id)).toContain("doc-child-1");
    expect(filtered.notes.map((d) => d.id)).toContain("doc-folder-a");
  });

  it("filters by search query across title, preview, and tags", () => {
    const res = getNotesForSelection(
      docs,
      { kind: "all" },
      { includeSubdocs: true, searchQuery: "灵感", sortBy: "updated-desc" }
    );
    expect(res.notes.map((d) => d.id)).toEqual(["doc-standalone"]);
  });
});

describe("formatRelativeTime & escapeSqlString", () => {
  it("formats SiYuan 14-digit timestamps cleanly", () => {
    const now = new Date(2026, 11, 7, 15, 0, 0); // 2026-12-07
    expect(formatRelativeTime("20261207113000", now)).toBe("11:30");
    expect(formatRelativeTime("20261206091500", now)).toBe("昨天 09:15");
    expect(formatRelativeTime("20261101120000", now)).toBe("11-01");
    expect(formatRelativeTime("20250510120000", now)).toBe("2025-05-10");
  });

  it("escapes SQL single quotes", () => {
    expect(escapeSqlString("it's a 'test'")).toBe("it''s a ''test''");
  });
});

describe("filterOutDeletedRows & updateIalAttr", () => {
  const sampleRows: RawDocRow[] = [
    {
      id: "doc-parent",
      box: "nb-1",
      path: "/doc-parent.sy",
      hpath: "/父文档",
      content: "父文档",
      created: "20261207100000",
      updated: "20261207100000",
    },
    {
      id: "doc-child",
      box: "nb-1",
      path: "/doc-parent/doc-child.sy",
      hpath: "/父文档/子文档",
      content: "子文档",
      created: "20261207100100",
      updated: "20261207100100",
    },
    {
      id: "doc-grandchild",
      box: "nb-1",
      path: "/doc-parent/doc-child/doc-grandchild.sy",
      hpath: "/父文档/子文档/孙文档",
      content: "孙文档",
      created: "20261207100200",
      updated: "20261207100200",
    },
    {
      id: "doc-other",
      box: "nb-1",
      path: "/doc-other.sy",
      hpath: "/独立文档",
      content: "独立文档",
      created: "20261207100300",
      updated: "20261207100300",
    },
  ];

  it("removes deleted leaf documents", () => {
    const res = filterOutDeletedRows(sampleRows, new Set(["doc-other"]));
    expect(res.map((r) => r.id)).toEqual(["doc-parent", "doc-child", "doc-grandchild"]);
  });

  it("removes deleted folder documents along with all descendants", () => {
    const res = filterOutDeletedRows(sampleRows, new Set(["doc-parent"]));
    expect(res.map((r) => r.id)).toEqual(["doc-other"]);
  });

  it("adds, updates, and removes IAL attributes cleanly", () => {
    const added = updateIalAttr('{: id="doc-1"}', "custom-nn-pinned", "1");
    expect(parseIal(added)).toEqual({ id: "doc-1", "custom-nn-pinned": "1" });

    const updated = updateIalAttr(added, "custom-nn-folder", "1");
    expect(parseIal(updated)).toEqual({
      id: "doc-1",
      "custom-nn-pinned": "1",
      "custom-nn-folder": "1",
    });

    const removed = updateIalAttr(updated, "custom-nn-pinned", "");
    expect(parseIal(removed)).toEqual({ id: "doc-1", "custom-nn-folder": "1" });
  });
});

describe("getGroupedNotesForSelection & flattenVisibleGroupedNotes", () => {
  const rows: RawDocRow[] = [
    {
      id: "leaf-top",
      box: "nb-1",
      path: "/leaf-top.sy",
      hpath: "/顶层文档",
      content: "顶层文档",
      created: "20261207090000",
      updated: "20261207090000",
    },
    {
      id: "dir-2",
      box: "nb-1",
      path: "/dir-2.sy",
      hpath: "/2.基金",
      content: "2.基金",
      created: "20261207090100",
      updated: "20261207090100",
    },
    {
      id: "dir-1",
      box: "nb-1",
      path: "/dir-1.sy",
      hpath: "/1.基础",
      content: "1.基础",
      created: "20261207090200",
      updated: "20261207090200",
    },
    {
      id: "dir-1-note",
      box: "nb-1",
      path: "/dir-1/dir-1-note.sy",
      hpath: "/1.基础/基础概念",
      content: "基础概念",
      created: "20261207090300",
      updated: "20261207090300",
    },
    {
      id: "dir-1-sub",
      box: "nb-1",
      path: "/dir-1/dir-1-sub.sy",
      hpath: "/1.基础/进阶",
      content: "进阶",
      created: "20261207090400",
      updated: "20261207090400",
    },
    {
      id: "dir-1-sub-leaf",
      box: "nb-1",
      path: "/dir-1/dir-1-sub/dir-1-sub-leaf.sy",
      hpath: "/1.基础/进阶/定投策略",
      content: "定投策略",
      created: "20261207090500",
      updated: "20261207090500",
    },
    {
      id: "dir-2-note",
      box: "nb-1",
      path: "/dir-2/dir-2-note.sy",
      hpath: "/2.基金/基金基础",
      content: "基金基础",
      created: "20261207090600",
      updated: "20261207090600",
    },
  ];

  const groupedDocs = buildDocItems(rows);

  it("groups multi-level subfolders recursively in natural order", () => {
    const res = getGroupedNotesForSelection(
      groupedDocs,
      { kind: "notebook", notebookId: "nb-1" },
      { searchQuery: "", sortBy: "updated-desc" }
    );

    expect(res.directNotes.map((d) => d.id)).toEqual(["leaf-top"]);
    expect(res.groups.map((g) => g.folder.title)).toEqual(["1.基础", "2.基金"]);
    expect(res.totalCount).toBe(4);

    const group1 = res.groups[0];
    expect(group1.totalNoteCount).toBe(2);
    expect(group1.notes.map((d) => d.id)).toEqual(["dir-1-note"]);
    expect(group1.subgroups.map((sg) => sg.folder.title)).toEqual(["进阶"]);
    expect(group1.subgroups[0].notes.map((d) => d.id)).toEqual(["dir-1-sub-leaf"]);
  });

  it("prunes non-matching groups when searching", () => {
    const res = getGroupedNotesForSelection(
      groupedDocs,
      { kind: "notebook", notebookId: "nb-1" },
      { searchQuery: "定投", sortBy: "updated-desc" }
    );

    expect(res.directNotes).toHaveLength(0);
    expect(res.groups.map((g) => g.folder.id)).toEqual(["dir-1"]);
    expect(res.groups[0].subgroups.map((g) => g.folder.id)).toEqual(["dir-1-sub"]);
    expect(res.totalCount).toBe(1);
  });

  it("flattens visible notes respecting collapsed state unless forced open", () => {
    const res = getGroupedNotesForSelection(
      groupedDocs,
      { kind: "notebook", notebookId: "nb-1" },
      { searchQuery: "", sortBy: "updated-desc" }
    );

    const collapsed = flattenVisibleGroupedNotes(
      res.directNotes,
      res.groups,
      new Set(["dir-1"]),
      false
    );
    expect(collapsed.map((d) => d.id)).toEqual(["leaf-top", "dir-2-note"]);

    const expanded = flattenVisibleGroupedNotes(
      res.directNotes,
      res.groups,
      new Set(["dir-1"]),
      true
    );
    expect(expanded.map((d) => d.id)).toEqual([
      "leaf-top",
      "dir-1-note",
      "dir-1-sub-leaf",
      "dir-2-note",
    ]);
  });

  it("sorts left navigation notebooks and folders by navSortBy", () => {
    const nbs: SiyuanNotebook[] = [
      { id: "nb-a", name: "Alpha", icon: "", sort: 2, closed: false },
      { id: "nb-b", name: "Beta", icon: "", sort: 1, closed: false },
    ];
    const testDocs = buildDocItems([
      {
        id: "a1",
        box: "nb-a",
        path: "/a1.sy",
        hpath: "/A1",
        content: "A1",
        created: "20261201000000",
        updated: "20261201000000",
      },
      {
        id: "b1",
        box: "nb-b",
        path: "/b1.sy",
        hpath: "/B1",
        content: "B1",
        created: "20261202000000",
        updated: "20261205000000",
      },
      {
        id: "b2",
        box: "nb-b",
        path: "/b2.sy",
        hpath: "/B2",
        content: "B2",
        created: "20261202000000",
        updated: "20261202000000",
      },
    ]);

    expect(buildHybridTree(nbs, testDocs, "custom").notebookNodes.map((n) => n.name)).toEqual([
      "Beta",
      "Alpha",
    ]);
    expect(buildHybridTree(nbs, testDocs, "name-asc").notebookNodes.map((n) => n.name)).toEqual([
      "Alpha",
      "Beta",
    ]);
    expect(buildHybridTree(nbs, testDocs, "name-desc").notebookNodes.map((n) => n.name)).toEqual([
      "Beta",
      "Alpha",
    ]);
    expect(
      buildHybridTree(nbs, testDocs, "count-desc").notebookNodes.map((n) => n.notebookId)
    ).toEqual(["nb-b", "nb-a"]);
    expect(
      buildHybridTree(nbs, testDocs, "updated-desc").notebookNodes.map((n) => n.notebookId)
    ).toEqual(["nb-b", "nb-a"]);
  });

  it("extracts title-img and markdown feature images cleanly", () => {
    const ial = '{: id="d1" title-img="background-image:url(&quot;assets/cover-123.png&quot;);"}';
    expect(extractTitleImgUrl(ial)).toBe("assets/cover-123.png");
    expect(extractTitleImgUrl('{: title-img="linear-gradient(to right, #000, #fff)"}')).toBeNull();

    expect(extractFirstMarkdownImage('hello ![pic](assets/a.jpg "cap") world')).toBe("assets/a.jpg");
    expect(extractFirstMarkdownImage("no image here")).toBeNull();
  });

  it("filters untagged docs and groups notes by date buckets", () => {
    const now = new Date(2026, 11, 7, 15, 0, 0);
    const items = buildDocItems([
      {
        id: "p1",
        box: "nb",
        path: "/p1.sy",
        hpath: "/Pinned",
        content: "Pinned",
        created: "20261101100000",
        updated: "20261101100000",
        ial: '{: custom-nn-pinned="1"}',
      },
      {
        id: "t1",
        box: "nb",
        path: "/t1.sy",
        hpath: "/Today",
        content: "Today",
        tag: "#work#",
        created: "20261207090000",
        updated: "20261207090000",
      },
      {
        id: "y1",
        box: "nb",
        path: "/y1.sy",
        hpath: "/Yesterday",
        content: "Yesterday",
        created: "20261206090000",
        updated: "20261206090000",
      },
      {
        id: "w1",
        box: "nb",
        path: "/w1.sy",
        hpath: "/Week",
        content: "Week",
        created: "20261202090000",
        updated: "20261202090000",
      },
      {
        id: "m1",
        box: "nb",
        path: "/m1.sy",
        hpath: "/Older",
        content: "Older",
        created: "20260901090000",
        updated: "20260901090000",
      },
    ]);

    const untagged = getNotesForSelection(
      items,
      { kind: "untagged" },
      { includeSubdocs: true, searchQuery: "", sortBy: "updated-desc" }
    );
    expect(untagged.notes.map((n) => n.id)).toEqual(["p1", "y1", "w1", "m1"]);

    const allSorted = getNotesForSelection(
      items,
      { kind: "all" },
      { includeSubdocs: true, searchQuery: "", sortBy: "updated-desc" }
    );
    const groups = groupNotesByDate(allSorted.notes, "updated-desc", now);
    expect(groups.map((g) => g.key)).toEqual(["pinned", "today", "yesterday", "last7", "2026-09"]);
  });

  it("resolves global appearance consistently across scopes, plus date filter, hidden items & text stats", () => {
    const cfg = {
      ...DEFAULT_CONFIG,
      listMode: "compact" as const,
      fileNameRows: 2 as const,
      textCountDisplay: "words" as const,
      folderAppearances: {
        "doc-folder": { mode: "standard" as const, titleRows: 1 as const, textCount: "chars" as const },
      },
    };
    expect(resolveFolderAppearance(cfg, "doc-folder")).toEqual({
      mode: "compact",
      titleRows: 2,
      previewRows: 2,
      textCount: "words",
      hasOverride: false,
    });
    expect(resolveFolderAppearance(cfg, "other")).toEqual({
      mode: "compact",
      titleRows: 2,
      previewRows: 2,
      textCount: "words",
      hasOverride: false,
    });

    const nbs: SiyuanNotebook[] = [{ id: "nb1", name: "Main", icon: "", sort: 0, closed: false }];
    const hiddenSample = buildDocItems([
      {
        id: "h-dir",
        box: "nb1",
        path: "/h-dir.sy",
        hpath: "/Hidden",
        content: "Hidden",
        created: "20261207080000",
        updated: "20261207080000",
        ial: '{: custom-nn-folder="1"}',
      },
      {
        id: "v-dir",
        box: "nb1",
        path: "/v-dir.sy",
        hpath: "/Visible",
        content: "Visible",
        created: "20261206080000",
        updated: "20261207080000",
        ial: '{: custom-nn-folder="1"}',
      },
    ]);

    expect(
      buildHybridTree(nbs, hiddenSample, "custom", new Set(["h-dir"]), false).notebookNodes[0].children.map(
        (c) => c.nodeId
      )
    ).toEqual(["v-dir"]);
    expect(
      buildHybridTree(nbs, hiddenSample, "custom", new Set(["h-dir"]), true).notebookNodes[0].children.map(
        (c) => c.nodeId
      )
    ).toEqual(["h-dir", "v-dir"]);

    const actMap = getDateActivityMap(hiddenSample);
    expect(actMap.get("2026-12-07")).toBe(2);
    expect(actMap.get("2026-12-06")).toBe(1);

    const byDate = getNotesForSelection(
      hiddenSample,
      { kind: "date", dateKey: "2026-12-06" },
      { includeSubdocs: true, searchQuery: "", sortBy: "updated-desc" }
    );
    expect(byDate.notes.map((d) => d.id)).toEqual(["v-dir"]);

    expect(countTextStats("你好 hello world")).toEqual({ chars: 12, words: 4 });
  });
});

describe("getWorkspaceName", () => {
  it("extracts folder name from Windows, POSIX, trailing slash, and empty paths", () => {
    expect(getWorkspaceName("D:\\notes\\my-workspace")).toBe("my-workspace");
    expect(getWorkspaceName("D:\\notes\\my-workspace\\\\")).toBe("my-workspace");
    expect(getWorkspaceName("/Users/demo/obnotes/")).toBe("obnotes");
    expect(getWorkspaceName("   ", "Fallback")).toBe("Fallback");
    expect(getWorkspaceName(undefined, "默认空间")).toBe("默认空间");
  });
});

describe("filterNotebookRootDocs", () => {
  it("excludes top-level leaf docs matching notebook name while keeping others", () => {
    const notebooks: SiyuanNotebook[] = [
      { id: "nb-work", name: "工作笔记", icon: "", sort: 0, closed: false },
      { id: "nb-proj", name: "Project", icon: "", sort: 1, closed: false },
    ];
    const rows: RawDocRow[] = [
      {
        id: "root-same",
        box: "nb-work",
        path: "/root-same.sy",
        hpath: "/工作笔记",
        content: "工作笔记 ",
        tag: "",
        created: "20230211120000",
        updated: "20230211120000",
        ial: "",
      },
      {
        id: "root-other",
        box: "nb-work",
        path: "/root-other.sy",
        hpath: "/导航页",
        content: "导航页",
        tag: "",
        created: "20230211120000",
        updated: "20230211120000",
        ial: "",
      },
      {
        id: "nested-same",
        box: "nb-work",
        path: "/root-other/nested-same.sy",
        hpath: "/导航页/工作笔记",
        content: "工作笔记",
        tag: "",
        created: "20230211120000",
        updated: "20230211120000",
        ial: "",
      },
      {
        id: "root-parent-same",
        box: "nb-proj",
        path: "/root-parent-same.sy",
        hpath: "/project",
        content: "project",
        tag: "",
        created: "20230211120000",
        updated: "20230211120000",
        ial: "",
      },
      {
        id: "child-in-proj",
        box: "nb-proj",
        path: "/root-parent-same/child-in-proj.sy",
        hpath: "/project/子文档",
        content: "子文档",
        tag: "",
        created: "20230211120000",
        updated: "20230211120000",
        ial: "",
      },
    ];

    const docs = buildDocItems(rows);
    const filtered = filterNotebookRootDocs(docs, notebooks);
    expect(filtered.map((d) => d.id)).toEqual([
      "root-other",
      "nested-same",
      "root-parent-same",
      "child-in-proj",
    ]);
  });
});

describe("flattenVisibleGroupedNotes", () => {
  it("skips directNotes when directGroupId is collapsed unless forceExpandAll is true", () => {
    const docs = buildDocItems([
      {
        id: "d1",
        box: "nb1",
        path: "/d1.sy",
        hpath: "/笔记1",
        content: "笔记1",
        tag: "",
        created: "20261201000000",
        updated: "20261201000000",
        ial: "",
      },
      {
        id: "f1",
        box: "nb1",
        path: "/f1.sy",
        hpath: "/子目录",
        content: "子目录",
        tag: "",
        created: "20261201000000",
        updated: "20261201000000",
        ial: "",
      },
      {
        id: "d2",
        box: "nb1",
        path: "/f1/d2.sy",
        hpath: "/子目录/笔记2",
        content: "笔记2",
        tag: "",
        created: "20261201000000",
        updated: "20261201000000",
        ial: "",
      },
    ]);
    const grouped = getGroupedNotesForSelection(
      docs,
      { kind: "notebook", notebookId: "nb1" },
      { searchQuery: "", sortBy: "updated-desc" }
    );
    const collapsed = new Set(["root:nb:nb1"]);

    expect(
      flattenVisibleGroupedNotes(
        grouped.directNotes,
        grouped.groups,
        collapsed,
        false,
        "root:nb:nb1"
      ).map((d) => d.id)
    ).toEqual(["d2"]);

    expect(
      flattenVisibleGroupedNotes(
        grouped.directNotes,
        grouped.groups,
        collapsed,
        true,
        "root:nb:nb1"
      ).map((d) => d.id)
    ).toEqual(["d1", "d2"]);
  });
});

describe("mobile single-pane swipe helpers", () => {
  it("clamps swipe delta strictly to valid slide direction", () => {
    expect(clampSwipeDelta("list", 120, 360)).toBe(120);
    expect(clampSwipeDelta("list", -40, 360)).toBe(0);
    expect(clampSwipeDelta("list", 500, 360)).toBe(360);

    expect(clampSwipeDelta("nav", -140, 360)).toBe(-140);
    expect(clampSwipeDelta("nav", 50, 360)).toBe(0);
    expect(clampSwipeDelta("nav", -500, 360)).toBe(-360);
  });

  it("computes normalized progress across resting and mid-swipe states", () => {
    expect(computeSinglePaneProgress("nav", 0, 360)).toBe(0);
    expect(computeSinglePaneProgress("list", 0, 360)).toBe(1);
    expect(computeSinglePaneProgress("list", 180, 360)).toBe(0.5);
    expect(computeSinglePaneProgress("nav", -180, 360)).toBe(0.5);
  });

  it("decides swipe target from distance threshold or fast flick velocity", () => {
    expect(
      decideSwipeTarget({ currentView: "list", deltaX: 90, velocityX: 0.1, containerWidth: 360 })
    ).toBe("nav");
    expect(
      decideSwipeTarget({ currentView: "list", deltaX: 30, velocityX: 0.5, containerWidth: 360 })
    ).toBe("nav");
    expect(
      decideSwipeTarget({ currentView: "list", deltaX: 30, velocityX: 0.1, containerWidth: 360 })
    ).toBe("list");

    expect(
      decideSwipeTarget({ currentView: "nav", deltaX: -90, velocityX: -0.1, containerWidth: 360 })
    ).toBe("list");
    expect(
      decideSwipeTarget({ currentView: "nav", deltaX: -30, velocityX: -0.5, containerWidth: 360 })
    ).toBe("list");
    expect(
      decideSwipeTarget({ currentView: "nav", deltaX: -25, velocityX: -0.1, containerWidth: 360 })
    ).toBe("nav");
  });
});

describe("file tree fallback mapping", () => {
  it("normalizes seconds, milliseconds, and human timestamps to SiYuan format", () => {
    const sampleDate = new Date(2025, 2, 15, 9, 5, 7);
    const ms = sampleDate.getTime();
    const sec = Math.floor(ms / 1000);
    expect(formatSiyuanTimestamp(sec)).toBe("20250315090507");
    expect(formatSiyuanTimestamp(ms)).toBe("20250315090507");
    expect(formatSiyuanTimestamp(0, "2025-03-15 09:05:07")).toBe("20250315090507");
    expect(formatSiyuanTimestamp(0, "")).toBe("");
  });

  it("converts listDocsByPath entries into RawDocRow records compatible with buildDocItems", () => {
    const rootRow = buildFileTreeDocRow("nb-1", {
      id: "20250315-root",
      path: "/20250315-root.sy",
      name: "Work Notes.sy",
      icon: "1f4c1",
      hCtime: "2025-03-15 08:00:00",
      hMtime: "2025-03-15 09:30:00",
    });
    const childRow = buildFileTreeDocRow(
      "nb-1",
      {
        id: "20250315-child",
        path: "/20250315-root/20250315-child.sy",
        name: "Daily Log",
        hCtime: "2025-03-15 10:00:00",
        hMtime: "2025-03-15 11:00:00",
      },
      rootRow.hpath
    );

    const docs = buildDocItems([rootRow, childRow]);
    expect(docs).toHaveLength(2);
    expect(docs[0].title).toBe("Work Notes");
    expect(docs[0].hpath).toBe("/Work Notes");
    expect(docs[0].icon).toEqual({ type: "emoji", value: "📁" });
    expect(docs[1].title).toBe("Daily Log");
    expect(docs[1].hpath).toBe("/Work Notes/Daily Log");
    expect(docs[1].parentDocId).toBe("20250315-root");
  });

  it("detects unindexed or partially indexed notebooks and merges SQL with file tree rows", () => {
    const notebooks: SiyuanNotebook[] = [
      { id: "nb-1", name: "Indexed", icon: "", sort: 0, closed: false },
      { id: "nb-2", name: "Pending", icon: "", sort: 1, closed: false },
      { id: "nb-3", name: "Empty", icon: "", sort: 2, closed: false },
      { id: "nb-4", name: "Partial", icon: "", sort: 3, closed: false },
    ];
    const sqlRows: RawDocRow[] = [
      {
        id: "doc-1",
        box: "nb-1",
        path: "/doc-1.sy",
        hpath: "/Doc 1",
        content: "Doc 1",
        tag: "work",
        created: "20250315080000",
        updated: "20250315080000",
      },
      {
        id: "doc-4a",
        box: "nb-4",
        path: "/doc-4a.sy",
        hpath: "/Partial A",
        content: "Partial A",
        created: "20250315080000",
        updated: "20250315080000",
      },
    ];
    const roots = new Map<string, Array<{ id: string }>>([
      ["nb-1", [{ id: "doc-1" }]],
      ["nb-2", [{ id: "doc-2" }]],
      ["nb-3", []],
      ["nb-4", [{ id: "doc-4a" }, { id: "doc-4b" }]],
    ]);

    const incomplete = findIncompleteSqlNotebooks(notebooks, sqlRows, roots);
    expect(incomplete.map((n) => n.id)).toEqual(["nb-2", "nb-4"]);

    const treeFallback: RawDocRow[] = [
      {
        id: "doc-1",
        box: "nb-1",
        path: "/doc-1.sy",
        hpath: "/Doc 1",
        content: "Doc 1",
        tag: "",
        created: "20250315080000",
        updated: "20250315080000",
      },
      {
        id: "doc-2",
        box: "nb-2",
        path: "/doc-2.sy",
        hpath: "/Pending Doc",
        content: "Pending Doc",
        created: "20250315090000",
        updated: "20250315090000",
      },
    ];
    const merged = mergeSqlAndTreeRows(sqlRows, treeFallback);
    expect(merged.map((r) => r.id).sort()).toEqual(["doc-1", "doc-2", "doc-4a"]);
    expect(merged.find((r) => r.id === "doc-1")?.tag).toBe("work");
  });

  it("groups workspace root selection across notebooks and their subfolders", () => {
    const docs = buildDocItems([
      {
        id: "f1",
        box: "nb-1",
        path: "/f1.sy",
        hpath: "/Folder A",
        content: "Folder A",
        created: "20250315080000",
        updated: "20250315080000",
      },
      {
        id: "c1",
        box: "nb-1",
        path: "/f1/c1.sy",
        hpath: "/Folder A/Child Note",
        content: "Child Note",
        created: "20250315090000",
        updated: "20250315090000",
      },
      {
        id: "r2",
        box: "nb-2",
        path: "/r2.sy",
        hpath: "/Root Note",
        content: "Root Note",
        created: "20250315100000",
        updated: "20250315100000",
      },
    ]);
    const notebooks: SiyuanNotebook[] = [
      { id: "nb-1", name: "Work", icon: "", sort: 0, closed: false },
      { id: "nb-2", name: "Inbox", icon: "", sort: 1, closed: false },
    ];

    const grouped = getGroupedNotesForSelection(docs, { kind: "workspace" }, {
      searchQuery: "",
      sortBy: "updated-desc",
      notebooks,
      navSortBy: "custom",
    });

    expect(grouped.directNotes).toEqual([]);
    expect(grouped.totalCount).toBe(2);
    expect(grouped.groups.map((g) => g.folder.id)).toEqual(["nb:nb-1", "nb:nb-2"]);
    expect(grouped.groups[0].subgroups[0].folder.id).toBe("f1");
    expect(grouped.groups[0].subgroups[0].notes.map((n) => n.id)).toEqual(["c1"]);
    expect(grouped.groups[1].notes.map((n) => n.id)).toEqual(["r2"]);

    const groupedAll = getGroupedNotesForSelection(docs, { kind: "all" }, {
      searchQuery: "",
      sortBy: "updated-desc",
      notebooks,
      navSortBy: "custom",
    });
    expect(groupedAll.totalCount).toBe(2);
    expect(groupedAll.groups.map((g) => g.folder.id)).toEqual(["nb:nb-1", "nb:nb-2"]);

    const flat = getNotesForSelection(docs, { kind: "workspace" }, {
      includeSubdocs: false,
      searchQuery: "",
      sortBy: "updated-desc",
    });
    expect(flat.notes).toHaveLength(3);
  });

  it("deduplicates duplicate doc rows and duplicate notebooks before tree and list mapping", () => {
    const dupDocs = buildDocItems([
      {
        id: "dup-doc",
        box: "nb-1",
        path: "/dup-doc.sy",
        hpath: "/Note A",
        content: "Note A",
        created: "20250315080000",
        updated: "20250315080000",
      },
      {
        id: "dup-doc",
        box: "nb-1",
        path: "/dup-doc.sy",
        hpath: "/Note A",
        content: "Note A",
        created: "20250315080000",
        updated: "20250315080000",
      },
    ]);
    expect(dupDocs).toHaveLength(1);

    const dupNotebooks: SiyuanNotebook[] = [
      { id: "nb-1", name: "Work", icon: "", sort: 0, closed: false },
      { id: "nb-1", name: "Work", icon: "", sort: 0, closed: false },
    ];
    const tree = buildHybridTree(dupNotebooks, dupDocs);
    expect(tree.notebookNodes).toHaveLength(1);
    const grouped = getGroupedNotesForSelection(dupDocs, { kind: "workspace" }, {
      searchQuery: "",
      sortBy: "updated-desc",
      notebooks: dupNotebooks,
    });
    expect(grouped.groups).toHaveLength(1);
  });

  it("preserves pending pin overrides across stale SQL refreshes and clears once SQL commits", () => {
    const overrides = new Map<
      string,
      { docId: string; key: string; value: string; updated?: string; expiresAt: number }
    >([
      [
        "d1:custom-nn-pinned",
        {
          docId: "d1",
          key: "custom-nn-pinned",
          value: "1",
          updated: "20261208083000",
          expiresAt: 10000,
        },
      ],
    ]);

    const staleSqlRows: RawDocRow[] = [
      {
        id: "d1",
        box: "nb-1",
        path: "/d1.sy",
        hpath: "/Note 1",
        content: "Note 1",
        created: "20250101000000",
        updated: "20250104000000",
        ial: '{: id="d1" updated="20250104000000"}',
      },
    ];

    const protectedRows = applyPendingAttrOverrides(staleSqlRows, overrides, {
      now: 2000,
      canReconcileSql: true,
      reconciledDocIds: new Set(["d1"]),
    });
    expect(overrides.size).toBe(1);
    const docsDuringLag = buildDocItems(protectedRows);
    expect(docsDuringLag[0].isPinned).toBe(true);
    expect(docsDuringLag[0].updated).toBe("20261208083000");

    const committedSqlRows: RawDocRow[] = [
      {
        id: "d1",
        box: "nb-1",
        path: "/d1.sy",
        hpath: "/Note 1",
        content: "Note 1",
        created: "20250101000000",
        updated: "20261208083000",
        ial: '{: id="d1" updated="20261208083000" custom-nn-pinned="1"}',
      },
    ];
    const finalRows = applyPendingAttrOverrides(committedSqlRows, overrides, {
      now: 3000,
      canReconcileSql: true,
      reconciledDocIds: new Set(["d1"]),
    });
    expect(overrides.size).toBe(0);
    expect(buildDocItems(finalRows)[0].isPinned).toBe(true);
  });

  it("filters and groups favorited documents, folders, and notebooks", () => {
    const notebooks: SiyuanNotebook[] = [
      { id: "nb-1", name: "Work", icon: "", sort: 0, closed: false },
      { id: "nb-2", name: "Personal", icon: "", sort: 1, closed: false },
    ];
    const docs = buildDocItems([
      {
        id: "f1",
        box: "nb-1",
        path: "/f1.sy",
        hpath: "/Projects",
        content: "Projects",
        created: "20261208080000",
        updated: "20261208080000",
      },
      {
        id: "n1",
        box: "nb-1",
        path: "/f1/n1.sy",
        hpath: "/Projects/Spec",
        content: "Spec",
        created: "20261208090000",
        updated: "20261208090000",
      },
      {
        id: "n2",
        box: "nb-2",
        path: "/n2.sy",
        hpath: "/QuickNote",
        content: "QuickNote",
        created: "20261208100000",
        updated: "20261208100000",
      },
      {
        id: "n3",
        box: "nb-2",
        path: "/n3.sy",
        hpath: "/Other",
        content: "Other",
        created: "20261208070000",
        updated: "20261208070000",
      },
    ]);

    const favSet = new Set(["f1", "n2"]);
    const flat = getNotesForSelection(docs, { kind: "favorites" }, {
      includeSubdocs: false,
      searchQuery: "",
      sortBy: "updated-desc",
      favoriteIds: favSet,
    });
    expect(flat.notes.map((n) => n.id)).toEqual(["n2", "n1", "f1"]);

    const grouped = getGroupedNotesForSelection(docs, { kind: "favorites" }, {
      searchQuery: "",
      sortBy: "updated-desc",
      notebooks,
      favoriteIds: ["f1", "n2"],
    });
    expect(grouped.directNotes.map((n) => n.id)).toEqual(["n2"]);
    expect(grouped.groups.map((g) => g.folder.id)).toEqual(["f1"]);
    expect(grouped.groups[0].notes.map((n) => n.id)).toEqual(["n1"]);
    expect(grouped.totalCount).toBe(2);
  });

  it("uses deterministic document id tie-breaking when timestamps are equal", () => {
    const docs = buildDocItems([
      {
        id: "b-doc",
        box: "nb-1",
        path: "/b.sy",
        hpath: "/Same",
        content: "Same",
        created: "20261208101400",
        updated: "20261208101400",
      },
      {
        id: "a-doc",
        box: "nb-1",
        path: "/a.sy",
        hpath: "/Same",
        content: "Same",
        created: "20261208101400",
        updated: "20261208101400",
      },
    ]);
    const res = getNotesForSelection(docs, { kind: "all" }, {
      includeSubdocs: false,
      searchQuery: "",
      sortBy: "updated-desc",
    });
    expect(res.notes.map((n) => n.id)).toEqual(["a-doc", "b-doc"]);
  });
});

describe("getCompactFontSize", () => {
  it("keeps the base font size when text scaling is disabled", () => {
    expect(getCompactFontSize(13, 20, false)).toBe(13);
    expect(getCompactFontSize(13, 40, false)).toBe(13);
    expect(getCompactFontSize(15, 28, false)).toBe(15);
  });

  it("keeps the base size at the 28px default height", () => {
    expect(getCompactFontSize(13, 28, true)).toBe(13);
    expect(getCompactFontSize(13, 25, true)).toBe(13);
    expect(getCompactFontSize(13, 31, true)).toBe(13);
  });

  it("scales text down and up in discrete steps around the default height", () => {
    expect(getCompactFontSize(13, 24, true)).toBe(12);
    expect(getCompactFontSize(13, 23, true)).toBe(12);
    expect(getCompactFontSize(13, 22, true)).toBe(11);
    expect(getCompactFontSize(13, 20, true)).toBe(11);
    expect(getCompactFontSize(13, 32, true)).toBe(14);
    expect(getCompactFontSize(13, 36, true)).toBe(15);
    expect(getCompactFontSize(13, 40, true)).toBe(15);
  });

  it("honours a custom base font size and clamps to a readable range", () => {
    expect(getCompactFontSize(11, 20, true)).toBe(10);
    expect(getCompactFontSize(16, 40, true)).toBe(18);
    expect(getCompactFontSize(10, 20, true)).toBe(10);
    expect(getCompactFontSize(18, 40, true)).toBe(18);
  });
});

describe("getNavFontSize / getScaledFontSizeByHeight", () => {
  it("keeps the navigation base font size when scaling is disabled", () => {
    expect(getNavFontSize(14, 20, false)).toBe(14);
    expect(getNavFontSize(14, 40, false)).toBe(14);
    expect(getScaledFontSizeByHeight(13, 22, false)).toBe(13);
  });

  it("keeps the default 28px row at the base size", () => {
    expect(getNavFontSize(14, 28, true)).toBe(14);
    expect(getNavFontSize(14, 25, true)).toBe(14);
    expect(getNavFontSize(14, 31, true)).toBe(14);
  });

  it("scales navigation text down and up with row height", () => {
    expect(getNavFontSize(14, 24, true)).toBe(13);
    expect(getNavFontSize(14, 22, true)).toBe(12);
    expect(getNavFontSize(14, 20, true)).toBe(12);
    expect(getNavFontSize(14, 32, true)).toBe(15);
    expect(getNavFontSize(14, 36, true)).toBe(16);
    expect(getNavFontSize(14, 40, true)).toBe(16);
  });

  it("clamps to a readable range and shares the compact scaling steps", () => {
    expect(getNavFontSize(11, 20, true)).toBe(10);
    expect(getNavFontSize(16, 40, true)).toBe(18);
    expect(getScaledFontSizeByHeight(13, 24, true)).toBe(getCompactFontSize(13, 24, true));
  });

  it("defaults navigation row height scaling to on", () => {
    expect(DEFAULT_CONFIG.navItemHeight).toBe(28);
    expect(DEFAULT_CONFIG.navItemHeightScaleText).toBe(true);
  });
});

describe("toolbar icon config defaults", () => {
  it("keeps separate icon size and gap defaults for each pane", () => {
    expect(DEFAULT_CONFIG.navToolbarIconSize).toBe(16);
    expect(DEFAULT_CONFIG.navToolbarIconGap).toBe(5);
    expect(DEFAULT_CONFIG.listToolbarIconSize).toBe(16);
    expect(DEFAULT_CONFIG.listToolbarIconGap).toBe(5);
  });

  it("defaults both toolbar heights to auto (0)", () => {
    expect(DEFAULT_CONFIG.navToolbarHeight).toBe(0);
    expect(DEFAULT_CONFIG.listToolbarHeight).toBe(0);
  });
});

describe("getToolbarHeight", () => {
  it("keeps the original 36px bar at the default 16px icon in auto mode", () => {
    expect(getToolbarHeight(0, 16)).toBe(36);
  });

  it("grows the bar together with the icon in auto mode", () => {
    expect(getToolbarHeight(0, 12)).toBe(32);
    expect(getToolbarHeight(0, 20)).toBe(40);
    expect(getToolbarHeight(0, 24)).toBe(44);
  });

  it("lets a manual height override the automatic value", () => {
    expect(getToolbarHeight(48, 16)).toBe(48);
    expect(getToolbarHeight(30, 24)).toBe(30);
  });
});

describe("mergePendingCreates", () => {
  const makeRow = (id: string): RawDocRow => ({
    id,
    box: "nb-1",
    path: `/${id}.sy`,
    hpath: "/Test",
    content: "Test",
    created: "20261209120000",
    updated: "20261209120000",
    ial: `{: id="${id}"}`,
  });
  const pendingOf = (id: string, expiresAt = 20000): Map<string, PendingCreate> =>
    new Map([[id, { docId: id, row: makeRow(id), expiresAt }]]);

  it("keeps the optimistic row until the SQL index reports it", () => {
    const pending = pendingOf("new-1");
    const rows = [makeRow("existing")];
    const merged = mergePendingCreates(rows, pending, {
      now: 10000,
      reconciledDocIds: new Set(["existing"]),
    });
    expect(merged.map((r) => r.id)).toEqual(["existing", "new-1"]);
    expect(pending.size).toBe(1);
    expect(rows).toHaveLength(1);
  });

  it("drops the pending entry once SQL contains the real row", () => {
    const pending = pendingOf("new-1");
    const merged = mergePendingCreates([makeRow("new-1")], pending, {
      now: 10000,
      reconciledDocIds: new Set(["new-1"]),
    });
    expect(merged.map((r) => r.id)).toEqual(["new-1"]);
    expect(pending.size).toBe(0);
  });

  it("expires stale entries and never duplicates a present row", () => {
    const pending = new Map<string, PendingCreate>([
      ["stale", { docId: "stale", row: makeRow("stale"), expiresAt: 500 }],
      ["present", { docId: "present", row: makeRow("present"), expiresAt: 20000 }],
    ]);
    const merged = mergePendingCreates([makeRow("present")], pending, {
      now: 10000,
      reconciledDocIds: new Set(),
    });
    expect(merged.map((r) => r.id)).toEqual(["present"]);
    expect(pending.has("stale")).toBe(false);
    expect(pending.size).toBe(1);
  });

  it("returns the original array untouched when nothing is pending", () => {
    const rows = [makeRow("a")];
    expect(mergePendingCreates(rows, new Map<string, PendingCreate>(), { now: 10000 })).toBe(rows);
  });
});

describe("resolveDocSelection / getDocClickModifier", () => {
  const order = ["a", "b", "c", "d", "e"];
  const empty = { selectedIds: [], anchorId: null };

  it("maps modifier keys to selection modes", () => {
    expect(getDocClickModifier({ shiftKey: false, ctrlKey: false, metaKey: false })).toBe("single");
    expect(getDocClickModifier({ shiftKey: false, ctrlKey: true, metaKey: false })).toBe("toggle");
    expect(getDocClickModifier({ shiftKey: false, ctrlKey: false, metaKey: true })).toBe("toggle");
    expect(getDocClickModifier({ shiftKey: true, ctrlKey: true, metaKey: false })).toBe("range");
    expect(
      getDocClickModifier({ shiftKey: false, ctrlKey: false, metaKey: false, altKey: true })
    ).toBe("split");
  });

  it("a plain click clears the selection and moves the anchor", () => {
    expect(resolveDocSelection({ selectedIds: ["a", "c"], anchorId: "a" }, "d", order, "single"))
      .toEqual({ selectedIds: [], anchorId: "d" });
  });

  it("Ctrl/Cmd toggles one item without disturbing the rest", () => {
    const first = resolveDocSelection(empty, "b", order, "toggle");
    expect(first).toEqual({ selectedIds: ["b"], anchorId: "b" });
    const second = resolveDocSelection(first, "d", order, "toggle");
    expect(second.selectedIds).toEqual(["b", "d"]);
    const third = resolveDocSelection(second, "b", order, "toggle");
    expect(third.selectedIds).toEqual(["d"]);
    expect(third.anchorId).toBe("b");
  });

  it("Shift selects the inclusive visible range from the anchor", () => {
    const start = resolveDocSelection(empty, "b", order, "toggle");
    expect(resolveDocSelection(start, "e", order, "range").selectedIds).toEqual(["b", "c", "d", "e"]);
    expect(resolveDocSelection(start, "a", order, "range").selectedIds).toEqual(["a", "b"]);
  });

  it("falls back to a single item when the anchor is no longer visible", () => {
    expect(resolveDocSelection({ selectedIds: ["z"], anchorId: "z" }, "c", order, "range"))
      .toEqual({ selectedIds: ["c"], anchorId: "c" });
  });

  it("split also dismisses the multi-selection", () => {
    expect(resolveDocSelection({ selectedIds: ["a", "b"], anchorId: "a" }, "c", order, "split"))
      .toEqual({ selectedIds: [], anchorId: "c" });
  });
});

describe("filterBatchMoveIds", () => {
  const ancestors = new Map<string, string[]>([
    ["root", []],
    ["child", ["root"]],
    ["grandchild", ["root", "child"]],
    ["other", []],
    ["target", ["root"]],
    ["targetChild", ["root", "target"]],
  ]);

  it("de-duplicates and keeps every source when there is no target", () => {
    expect(filterBatchMoveIds(["a", "a", "b"], undefined, ancestors)).toEqual(["a", "b"]);
  });

  it("drops the target itself and its ancestors", () => {
    expect(filterBatchMoveIds(["root", "child", "target", "other"], "target", ancestors))
      .toEqual(["child", "other"]);
  });

  it("keeps descendants of the target so they can be promoted up or reordered next to a parent", () => {
    expect(filterBatchMoveIds(["other", "targetChild", "child"], "target", ancestors))
      .toEqual(["other", "targetChild", "child"]);
  });
});

describe("shouldOpenNativeContextMenu", () => {
  it("is true only when Ctrl or Cmd is held", () => {
    expect(shouldOpenNativeContextMenu({ ctrlKey: false, metaKey: false })).toBe(false);
    expect(shouldOpenNativeContextMenu({ ctrlKey: true, metaKey: false })).toBe(true);
    expect(shouldOpenNativeContextMenu({ ctrlKey: false, metaKey: true })).toBe(true);
    expect(shouldOpenNativeContextMenu({ ctrlKey: true, metaKey: true })).toBe(true);
  });
});

describe("resolveNativeMenuItems", () => {
  const docById = new Map<string, { id: string; notebookId: string }>([
    ["a", { id: "a", notebookId: "box1" }],
    ["b", { id: "b", notebookId: "box1" }],
    ["c", { id: "c", notebookId: "box2" }],
  ]);

  it("targets only the right-clicked doc without an active selection", () => {
    expect(resolveNativeMenuItems("b", "box1", [], docById)).toEqual([
      { notebookId: "box1", id: "b" },
    ]);
  });

  it("targets only the right-clicked doc when it is not part of the selection", () => {
    expect(resolveNativeMenuItems("z", "box1", ["a", "b"], docById)).toEqual([
      { notebookId: "box1", id: "z" },
    ]);
  });

  it("passes the whole selection, right-clicked doc first, when it is selected", () => {
    expect(resolveNativeMenuItems("b", "box1", ["a", "b", "c"], docById)).toEqual([
      { notebookId: "box1", id: "b" },
      { notebookId: "box1", id: "a" },
      { notebookId: "box2", id: "c" },
    ]);
  });

  it("deduplicates ids and skips ids missing from the tree", () => {
    expect(resolveNativeMenuItems("b", "box1", ["b", "a", "a", "ghost", "c"], docById)).toEqual([
      { notebookId: "box1", id: "b" },
      { notebookId: "box1", id: "a" },
      { notebookId: "box2", id: "c" },
    ]);
  });
});

describe("reconcilePendingMoves (moved docs must not blink out)", () => {
  const row = (id: string, path: string, box = "nb-1"): RawDocRow => ({
    id,
    box,
    path,
    hpath: `/${id}`,
    content: id,
    created: "20261209120000",
    updated: "20261209120000",
  });

  const oldRoot = row("doc", "/nb-1/old/doc.sy");
  const newRoot = row("doc", "/nb-1/target/doc.sy");

  it("keeps the authoritative server row once the index reports the destination", () => {
    // Regression: the old code filtered the id out and then `continue`d without
    // re-adding it, so a committed move made the document vanish until a manual refresh.
    const result = reconcilePendingMoves([newRoot, row("other", "/nb-1/other.sy")], [
      ["doc", { ids: new Set(["doc"]), originalRows: [oldRoot], newRows: [newRoot] }],
    ]);
    expect(result.rows.map((r) => r.id).sort()).toEqual(["doc", "other"]);
    expect(result.rows.find((r) => r.id === "doc")?.path).toBe("/nb-1/target/doc.sy");
    expect(result.reconciledKeys).toEqual(["doc"]);
  });

  it("treats a changed path as committed even when it differs slightly from the placeholder", () => {
    const server = row("doc", "/nb-1/target/doc-renamed.sy");
    const result = reconcilePendingMoves([server], [
      ["doc", { ids: new Set(["doc"]), originalRows: [oldRoot], newRows: [newRoot] }],
    ]);
    expect(result.rows.map((r) => r.id)).toEqual(["doc"]);
    expect(result.rows[0].path).toBe("/nb-1/target/doc-renamed.sy");
    expect(result.reconciledKeys).toEqual(["doc"]);
  });

  it("falls back to the optimistic row while SQL still reports the old path", () => {
    const result = reconcilePendingMoves([oldRoot], [
      ["doc", { ids: new Set(["doc"]), originalRows: [oldRoot], newRows: [newRoot] }],
    ]);
    expect(result.rows.map((r) => r.id)).toEqual(["doc"]);
    expect(result.rows[0].path).toBe("/nb-1/target/doc.sy");
    expect(result.reconciledKeys).toEqual([]);
  });

  it("keeps the optimistic row when the moved id is not indexed at all yet", () => {
    const result = reconcilePendingMoves([row("other", "/nb-1/other.sy")], [
      ["doc", { ids: new Set(["doc"]), originalRows: [oldRoot], newRows: [newRoot] }],
    ]);
    expect(result.rows.map((r) => r.id).sort()).toEqual(["doc", "other"]);
    expect(result.rows.find((r) => r.id === "doc")?.path).toBe("/nb-1/target/doc.sy");
    expect(result.reconciledKeys).toEqual([]);
  });

  it("keeps the pre-move rows visible while the kernel call is still in flight", () => {
    const result = reconcilePendingMoves([oldRoot, row("other", "/nb-1/other.sy")], [
      ["doc", { ids: new Set(["doc"]), originalRows: [oldRoot], newRows: null }],
    ]);
    expect(result.rows.map((r) => r.id).sort()).toEqual(["doc", "other"]);
    expect(result.rows.find((r) => r.id === "doc")?.path).toBe("/nb-1/old/doc.sy");
    expect(result.reconciledKeys).toEqual([]);
  });

  it("reconciles a whole moved subtree without dropping descendants", () => {
    const oldChild = row("child", "/nb-1/old/doc/child.sy");
    const newChild = row("child", "/nb-1/target/doc/child.sy");
    const result = reconcilePendingMoves([newRoot, newChild], [
      [
        "doc",
        {
          ids: new Set(["doc", "child"]),
          originalRows: [oldRoot, oldChild],
          newRows: [newRoot, newChild],
        },
      ],
    ]);
    expect(result.rows.map((r) => r.id).sort()).toEqual(["child", "doc"]);
    expect(result.reconciledKeys).toEqual(["doc"]);
  });

  it("does not reconcile when only part of a subtree has committed", () => {
    const oldChild = row("child", "/nb-1/old/doc/child.sy");
    const newChild = row("child", "/nb-1/target/doc/child.sy");
    const result = reconcilePendingMoves([newRoot, oldChild], [
      [
        "doc",
        {
          ids: new Set(["doc", "child"]),
          originalRows: [oldRoot, oldChild],
          newRows: [newRoot, newChild],
        },
      ],
    ]);
    expect(result.rows.find((r) => r.id === "doc")?.path).toBe("/nb-1/target/doc.sy");
    expect(result.rows.find((r) => r.id === "child")?.path).toBe("/nb-1/target/doc/child.sy");
    expect(result.reconciledKeys).toEqual([]);
  });

  it("returns fetched rows untouched when there are no pending moves", () => {
    const rows = [row("a", "/a.sy")];
    expect(reconcilePendingMoves(rows, [])).toEqual({ rows, reconciledKeys: [] });
  });

  it("ignores a server row from a different notebook", () => {
    const stale = row("doc", "/nb-1/old/doc.sy", "nb-old");
    const result = reconcilePendingMoves([stale], [
      ["doc", { ids: new Set(["doc"]), originalRows: [oldRoot], newRows: [newRoot] }],
    ]);
    expect(result.rows[0].path).toBe("/nb-1/target/doc.sy");
    expect(result.reconciledKeys).toEqual([]);
  });
});

describe("buildOptimisticMoveRows (moved folder keeps its hierarchy)", () => {
  const row = (id: string, path: string, hpath: string): RawDocRow => ({
    id,
    box: "nb-1",
    path,
    hpath,
    content: id,
    created: "20261209120000",
    updated: "20261209120000",
  });

  it("rebases descendants under the new root path instead of flattening them", () => {
    const original = [
      row("folder", "/nb-1/old/folder.sy", "/Old/Folder"),
      row("child", "/nb-1/old/folder/child.sy", "/Old/Folder/Child"),
      row("grand", "/nb-1/old/folder/child/grand.sy", "/Old/Folder/Child/Grand"),
    ];
    const result = buildOptimisticMoveRows(
      original,
      "folder",
      "/nb-1/target/folder.sy",
      "nb-1",
      "/Target"
    );
    expect(result.map((r) => r.path)).toEqual([
      "/nb-1/target/folder.sy",
      "/nb-1/target/folder/child.sy",
      "/nb-1/target/folder/child/grand.sy",
    ]);
    expect(result.map((r) => r.hpath)).toEqual([
      "/Target/Folder",
      "/Target/Folder/Child",
      "/Target/Folder/Child/Grand",
    ]);
    expect(result.every((r) => r.box === "nb-1")).toBe(true);
  });

  it("handles a cross-notebook move to a notebook root", () => {
    const result = buildOptimisticMoveRows(
      [row("doc", "/nb-old/doc.sy", "/Doc")],
      "doc",
      "/nb-new/doc.sy",
      "nb-new",
      ""
    );
    expect(result[0]).toMatchObject({
      box: "nb-new",
      path: "/nb-new/doc.sy",
      hpath: "/Doc",
    });
  });
});

describe("forcedDocIds (treat folders as regular documents)", () => {
  const nb: SiyuanNotebook[] = [
    { id: "nb-1", name: "Notes", icon: "", sort: 0, closed: false },
  ];

  const rows: RawDocRow[] = [
    {
      id: "20260101120000-folder1",
      box: "nb-1",
      path: "/20260101120000-folder1.sy",
      hpath: "/Notes",
      content: "Notes",
      created: "20260101120000",
      updated: "20260102120000",
      ial: '{: id="20260101120000-folder1" custom-nn-folder="1"}',
    },
    {
      id: "20260101120001-child01",
      box: "nb-1",
      path: "/20260101120000-folder1/20260101120001-child01.sy",
      hpath: "/Notes/Child",
      content: "Child",
      created: "20260101120001",
      updated: "20260102120001",
    },
    {
      id: "20260101120002-leaf002",
      box: "nb-1",
      path: "/20260101120002-leaf002.sy",
      hpath: "/Leaf",
      content: "Leaf",
      created: "20260101120002",
      updated: "20260102120002",
    },
  ];

  it("extracts SiYuan document IDs and normalizes lists", () => {
    expect(extractSiyuanDocId("  20260101120000-folder1  ")).toBe("20260101120000-folder1");
    expect(extractSiyuanDocId("siyuan://blocks/20260101120000-folder1")).toBe("20260101120000-folder1");
    expect(extractSiyuanDocId('((20260101120000-folder1 "Title"))')).toBe("20260101120000-folder1");
    expect(extractSiyuanDocId("/20260101120000-folder1.sy")).toBe("20260101120000-folder1");
    expect(extractSiyuanDocId("   ")).toBe("");
    expect(normalizeForcedDocIds([" a ", "b", "a", "", 123, null])).toEqual(["a", "b"]);
  });

  it("hides forced docs from folder tree and counts them as direct leaves", () => {
    const docs = buildDocItems(rows);
    const forced = new Set(["20260101120000-folder1"]);
    expect(isDocFolder(docs[0])).toBe(true);
    expect(isDocFolder(docs[0], forced)).toBe(false);

    const tree = buildHybridTree(nb, docs, "custom", undefined, true, forced);
    const nbNode = tree.notebookNodes[0];
    expect(nbNode.children).toHaveLength(0);
    expect(nbNode.directLeafCount).toBe(2);
    expect(nbNode.totalLeafCount).toBe(2);
  });

  it("renders forced docs in directNotes instead of folder groups and favorites groups", () => {
    const docs = buildDocItems(rows);
    const forced = new Set(["20260101120000-folder1"]);

    const grouped = getGroupedNotesForSelection(docs, { kind: "notebook", notebookId: "nb-1" }, {
      searchQuery: "",
      sortBy: "title-asc",
      notebooks: nb,
      forcedDocIds: forced,
    });
    expect(grouped.groups).toHaveLength(0);
    expect(grouped.directNotes.map((d) => d.id)).toContain("20260101120000-folder1");

    const favGrouped = getGroupedNotesForSelection(docs, { kind: "favorites" }, {
      searchQuery: "",
      sortBy: "title-asc",
      notebooks: nb,
      favoriteIds: ["20260101120000-folder1"],
      forcedDocIds: forced,
    });
    expect(favGrouped.groups).toHaveLength(0);
    expect(favGrouped.directNotes.map((d) => d.id)).toEqual(["20260101120000-folder1"]);
  });

  it("keeps forced notebook root placeholder docs visible when filtering", () => {
    const singleRow: RawDocRow[] = [
      {
        id: "20260101120009-root009",
        box: "nb-1",
        path: "/20260101120009-root009.sy",
        hpath: "/Notes",
        content: "Notes",
        created: "20260101120009",
        updated: "20260102120009",
      },
    ];
    const docs = buildDocItems(singleRow);
    expect(filterNotebookRootDocs(docs, nb)).toHaveLength(0);
    expect(filterNotebookRootDocs(docs, nb, new Set(["20260101120009-root009"]))).toHaveLength(1);
  });
});

describe("notebook direct docs in tree", () => {
  const nb: SiyuanNotebook[] = [
    { id: "nb-1", name: "Notes", icon: "", sort: 0, closed: false },
  ];
  const rows: RawDocRow[] = [
    {
      id: "20260101120000-folder1",
      box: "nb-1",
      path: "/20260101120000-folder1.sy",
      hpath: "/Folder",
      content: "Folder",
      created: "20260101120000",
      updated: "20260102120000",
    },
    {
      id: "20260101120001-child01",
      box: "nb-1",
      path: "/20260101120000-folder1/20260101120001-child01.sy",
      hpath: "/Folder/Child",
      content: "Child",
      created: "20260101120001",
      updated: "20260102120001",
    },
    {
      id: "20260101120002-rootdoc",
      box: "nb-1",
      path: "/20260101120002-rootdoc.sy",
      hpath: "/Alpha Doc",
      content: "Alpha Doc",
      created: "20260101120002",
      updated: "20260102120002",
    },
  ];

  it("populates directDocs only on notebooks and includes forcedDocIds docs", () => {
    const docs = buildDocItems(rows);
    const tree = buildHybridTree(nb, docs, "custom");
    const nbNode = tree.notebookNodes[0];
    expect(nbNode.directDocs?.map((d) => d.id)).toEqual(["20260101120002-rootdoc"]);
    expect(nbNode.children[0].directDocs).toBeUndefined();

    const forcedTree = buildHybridTree(
      nb,
      docs,
      "custom",
      undefined,
      true,
      new Set(["20260101120000-folder1"])
    );
    expect(forcedTree.notebookNodes[0].children).toHaveLength(0);
    expect(forcedTree.notebookNodes[0].directDocs?.map((d) => d.id).sort()).toEqual([
      "20260101120000-folder1",
      "20260101120002-rootdoc",
    ]);
  });

  it("returns sorted combined entries for notebooks only when enabled", () => {
    const docs = buildDocItems(rows);
    const tree = buildHybridTree(nb, docs, "name-asc");
    const nbNode = tree.notebookNodes[0];
    const folderNode = nbNode.children[0];

    setCustomDocOrder({});
    expect(
      getNotebookTreeEntries(nbNode, "name-asc", true).map((e) =>
        e.kind === "folder" ? `f:${e.node.name}` : `d:${e.doc.title}`
      )
    ).toEqual(["d:Alpha Doc", "f:Folder"]);

    expect(
      getNotebookTreeEntries(nbNode, "name-asc", false).map((e) =>
        e.kind === "folder" ? `f:${e.node.name}` : `d:${e.doc.title}`
      )
    ).toEqual(["f:Folder"]);

    expect(getNotebookTreeEntries(folderNode, "name-asc", true)).toEqual([]);
  });
});

describe("folderDoc entries", () => {
  const nb: SiyuanNotebook[] = [
    { id: "nb-1", name: "Notes", icon: "", sort: 0, closed: false },
  ];
  const rows: RawDocRow[] = [
    {
      id: "20260101120000-folder1",
      box: "nb-1",
      path: "/20260101120000-folder1.sy",
      hpath: "/FolderWithBody",
      content: "FolderWithBody",
      created: "20260101120000",
      updated: "20260102120000",
    },
    {
      id: "20260101120001-child01",
      box: "nb-1",
      path: "/20260101120000-folder1/20260101120001-child01.sy",
      hpath: "/FolderWithBody/Child",
      content: "Child",
      created: "20260101120001",
      updated: "20260102120001",
    },
    {
      id: "20260101120002-folder2",
      box: "nb-1",
      path: "/20260101120002-folder2.sy",
      hpath: "/EmptyFolder",
      content: "EmptyFolder",
      created: "20260101120002",
      updated: "20260102120002",
    },
    {
      id: "20260101120003-child02",
      box: "nb-1",
      path: "/20260101120002-folder2/20260101120003-child02.sy",
      hpath: "/EmptyFolder/Child2",
      content: "Child2",
      created: "20260101120003",
      updated: "20260102120003",
    },
  ];

  it("includes folderDoc only when hasContent is true and matches search", () => {
    const hasContentMap = new Map<string, boolean>([
      ["20260101120000-folder1:20260102120000", true],
      ["20260101120002-folder2:20260102120002", false],
    ]);
    const docs = buildDocItems(rows, { hasContentMap });

    const nbGrouped = getGroupedNotesForSelection(
      docs,
      { kind: "notebook", notebookId: "nb-1" },
      { searchQuery: "", sortBy: "title-asc", notebooks: nb, navSortBy: "name-asc" }
    );
    const withBody = nbGrouped.groups.find((g) => g.folder.id === "20260101120000-folder1")!;
    const empty = nbGrouped.groups.find((g) => g.folder.id === "20260101120002-folder2")!;
    expect(withBody.folderDoc?.id).toBe("20260101120000-folder1");
    expect(withBody.totalNoteCount).toBe(2);
    expect(empty.folderDoc).toBeNull();
    expect(empty.totalNoteCount).toBe(1);
    expect(nbGrouped.totalCount).toBe(3);

    const flatOrder = flattenVisibleGroupedNotes(
      nbGrouped.directNotes,
      nbGrouped.groups,
      new Set(),
      false,
      "root:nb:nb-1",
      nbGrouped.rootFolderDoc
    );
    expect(flatOrder.map((d) => d.id)).toEqual([
      "20260101120003-child02",
      "20260101120000-folder1",
      "20260101120001-child01",
    ]);

    const folderGrouped = getGroupedNotesForSelection(
      docs,
      {
        kind: "folder",
        notebookId: "nb-1",
        docId: "20260101120000-folder1",
        path: "/20260101120000-folder1.sy",
      },
      { searchQuery: "", sortBy: "title-asc", notebooks: nb }
    );
    expect(folderGrouped.rootFolderDoc?.id).toBe("20260101120000-folder1");
    expect(folderGrouped.totalCount).toBe(2);

    const flatSelected = getNotesForSelection(
      docs,
      {
        kind: "folder",
        notebookId: "nb-1",
        docId: "20260101120000-folder1",
        path: "/20260101120000-folder1.sy",
      },
      { includeSubdocs: false, searchQuery: "", sortBy: "title-asc" }
    );
    expect(flatSelected.folderDoc?.id).toBe("20260101120000-folder1");

    const filteredOut = getNotesForSelection(
      docs,
      {
        kind: "folder",
        notebookId: "nb-1",
        docId: "20260101120000-folder1",
        path: "/20260101120000-folder1.sy",
      },
      { includeSubdocs: false, searchQuery: "Child", sortBy: "title-asc" }
    );
    expect(filteredOut.folderDoc).toBeNull();
  });
});

describe("doc selection scope", () => {
  const nb: SiyuanNotebook[] = [
    { id: "nb-1", name: "Notes", icon: "", sort: 0, closed: false },
  ];
  const rows: RawDocRow[] = [
    {
      id: "20260101120000-leaf001",
      box: "nb-1",
      path: "/20260101120000-leaf001.sy",
      hpath: "/Solo Note",
      content: "Solo Note",
      created: "20260101120000",
      updated: "20260102120000",
    },
    {
      id: "20260101120001-parent1",
      box: "nb-1",
      path: "/20260101120001-parent1.sy",
      hpath: "/Forced Parent",
      content: "Forced Parent",
      created: "20260101120001",
      updated: "20260102120001",
    },
    {
      id: "20260101120002-subleaf",
      box: "nb-1",
      path: "/20260101120001-parent1/20260101120002-subleaf.sy",
      hpath: "/Forced Parent/Sub Leaf",
      content: "Sub Leaf",
      created: "20260101120002",
      updated: "20260102120002",
    },
    {
      id: "20260101120003-subfold",
      box: "nb-1",
      path: "/20260101120001-parent1/20260101120003-subfold.sy",
      hpath: "/Forced Parent/Sub Folder",
      content: "Sub Folder",
      created: "20260101120003",
      updated: "20260102120003",
    },
    {
      id: "20260101120004-grandch",
      box: "nb-1",
      path: "/20260101120001-parent1/20260101120003-subfold/20260101120004-grandch.sy",
      hpath: "/Forced Parent/Sub Folder/Grandchild",
      content: "Grandchild",
      created: "20260101120004",
      updated: "20260102120004",
    },
  ];

  it("shows only the selected leaf doc in grouped and flat views", () => {
    const docs = buildDocItems(rows);
    const sel = {
      kind: "doc" as const,
      notebookId: "nb-1",
      docId: "20260101120000-leaf001",
      path: "/20260101120000-leaf001.sy",
    };

    const grouped = getGroupedNotesForSelection(docs, sel, {
      searchQuery: "",
      sortBy: "title-asc",
      notebooks: nb,
    });
    expect(grouped.directNotes.map((d) => d.id)).toEqual(["20260101120000-leaf001"]);
    expect(grouped.groups).toHaveLength(0);
    expect(grouped.folderNote).toBeNull();
    expect(grouped.rootFolderDoc).toBeNull();
    expect(grouped.totalCount).toBe(1);

    const flat = getNotesForSelection(docs, sel, {
      includeSubdocs: false,
      searchQuery: "",
      sortBy: "title-asc",
    });
    expect(flat.notes.map((d) => d.id)).toEqual(["20260101120000-leaf001"]);
    expect(flat.folderNote).toBeNull();
    expect(flat.folderDoc).toBeNull();
  });

  it("shows the selected doc first followed by its subdocs and nested groups", () => {
    const docs = buildDocItems(rows);
    const forced = new Set(["20260101120001-parent1"]);
    const sel = {
      kind: "doc" as const,
      notebookId: "nb-1",
      docId: "20260101120001-parent1",
      path: "/20260101120001-parent1.sy",
    };

    const grouped = getGroupedNotesForSelection(docs, sel, {
      searchQuery: "",
      sortBy: "title-asc",
      notebooks: nb,
      forcedDocIds: forced,
    });
    expect(grouped.directNotes.map((d) => d.id)).toEqual([
      "20260101120001-parent1",
      "20260101120002-subleaf",
    ]);
    expect(grouped.groups).toHaveLength(1);
    expect(grouped.groups[0].folder.id).toBe("20260101120003-subfold");
    expect(grouped.groups[0].notes.map((d) => d.id)).toEqual(["20260101120004-grandch"]);
    expect(grouped.totalCount).toBe(3);

    const flatDirect = getNotesForSelection(docs, sel, {
      includeSubdocs: false,
      searchQuery: "",
      sortBy: "title-asc",
    });
    expect(flatDirect.notes.map((d) => d.id)).toEqual([
      "20260101120001-parent1",
      "20260101120003-subfold",
      "20260101120002-subleaf",
    ]);

    const flatAll = getNotesForSelection(docs, sel, {
      includeSubdocs: true,
      searchQuery: "",
      sortBy: "title-asc",
    });
    expect(flatAll.notes[0].id).toBe("20260101120001-parent1");
    expect(flatAll.notes).toHaveLength(4);
  });

  it("filters selected doc and subdocs independently with search query", () => {
    const docs = buildDocItems(rows);
    const forced = new Set(["20260101120001-parent1"]);
    const sel = {
      kind: "doc" as const,
      notebookId: "nb-1",
      docId: "20260101120001-parent1",
      path: "/20260101120001-parent1.sy",
    };

    const matchSub = getGroupedNotesForSelection(docs, sel, {
      searchQuery: "Sub Leaf",
      sortBy: "title-asc",
      notebooks: nb,
      forcedDocIds: forced,
    });
    expect(matchSub.directNotes.map((d) => d.id)).toEqual(["20260101120002-subleaf"]);
    expect(matchSub.totalCount).toBe(1);

    const matchSelf = getGroupedNotesForSelection(docs, sel, {
      searchQuery: "Forced Parent",
      sortBy: "title-asc",
      notebooks: nb,
      forcedDocIds: forced,
    });
    expect(matchSelf.directNotes.map((d) => d.id)).toEqual([
      "20260101120001-parent1",
      "20260101120002-subleaf",
    ]);
  });
});

describe("filterTopLevelDeleteDocs & computeInsertedDocOrder", () => {
  it("deduplicates and skips descendants whose ancestor is also deleted", () => {
    const docs = buildDocItems([
      {
        id: "20260101120000-parent1",
        box: "nb-1",
        path: "/20260101120000-parent1.sy",
        hpath: "/Parent",
        content: "Parent",
        created: "20260101120000",
        updated: "20260101120000",
      },
      {
        id: "20260101120001-child01",
        box: "nb-1",
        path: "/20260101120000-parent1/20260101120001-child01.sy",
        hpath: "/Parent/Child",
        content: "Child",
        created: "20260101120001",
        updated: "20260101120001",
      },
      {
        id: "20260101120002-other01",
        box: "nb-1",
        path: "/20260101120002-other01.sy",
        hpath: "/Other",
        content: "Other",
        created: "20260101120002",
        updated: "20260101120002",
      },
    ]);
    const result = filterTopLevelDeleteDocs([docs[0], docs[1], docs[0], docs[2]]);
    expect(result.map((d) => d.id)).toEqual([
      "20260101120000-parent1",
      "20260101120002-other01",
    ]);
  });

  it("inserts new doc at top or bottom while preserving unrelated docOrder entries", () => {
    const existing = { other: 7, a: 0, b: 1 };
    expect(computeInsertedDocOrder(existing, ["a", "b"], "newDoc", true)).toEqual({
      other: 7,
      newDoc: 0,
      a: 1,
      b: 2,
    });
    expect(computeInsertedDocOrder(existing, ["a", "b"], "newDoc", false)).toEqual({
      other: 7,
      a: 0,
      b: 1,
      newDoc: 2,
    });
  });
});

describe("resolveTreeDropAction", () => {
  const folderA = { id: "folderA", notebookId: "nb1", parentDocId: null, ancestorIds: [] };
  const folderB = { id: "folderB", notebookId: "nb1", parentDocId: null, ancestorIds: [] };
  const childOfA = { id: "childA", notebookId: "nb1", parentDocId: "folderA", ancestorIds: ["folderA"] };
  const grandChildOfA = {
    id: "grandChildA",
    notebookId: "nb1",
    parentDocId: "childA",
    ancestorIds: ["folderA", "childA"],
  };
  const docInNb2 = { id: "docNb2", notebookId: "nb2", parentDocId: null, ancestorIds: [] };

  it("allows dropping a same-level item into a sibling folder in the middle band and reordering on edges", () => {
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [folderB],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: folderA,
        pointerRatio: 0.5,
      })
    ).toBe("into");
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [folderB],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: folderA,
        pointerRatio: 0.1,
      })
    ).toBe("before");
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [folderB],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: folderA,
        pointerRatio: 0.9,
      })
    ).toBe("after");
  });

  it("blocks cyclic drops onto self or descendants", () => {
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [folderA],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: folderA,
        pointerRatio: 0.5,
      })
    ).toBeNull();
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [folderA],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: grandChildOfA,
        pointerRatio: 0.5,
      })
    ).toBeNull();
  });

  it("handles notebook drag restrictions and doc-into-notebook root moves", () => {
    expect(
      resolveTreeDropAction({
        dragKind: "notebook",
        sourceNotebookId: "nb1",
        targetKind: "folder",
        targetNotebookId: "nb2",
        pointerRatio: 0.5,
      })
    ).toBeNull();
    expect(
      resolveTreeDropAction({
        dragKind: "notebook",
        sourceNotebookId: "nb1",
        targetKind: "notebook",
        targetNotebookId: "nb2",
        pointerRatio: 0.7,
      })
    ).toBe("after");
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [folderA],
        targetKind: "notebook",
        targetNotebookId: "nb1",
        pointerRatio: 0.5,
      })
    ).toBeNull();
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [childOfA],
        targetKind: "notebook",
        targetNotebookId: "nb1",
        pointerRatio: 0.5,
      })
    ).toBe("into");
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [docInNb2],
        targetKind: "notebook",
        targetNotebookId: "nb1",
        pointerRatio: 0.5,
      })
    ).toBe("into");
  });

  it("supports dropping a direct child onto its parent edge to pull it out and dropping into a root doc", () => {
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [childOfA],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: folderA,
        pointerRatio: 0.4,
      })
    ).toBe("before");
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [childOfA],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: folderA,
        pointerRatio: 0.6,
      })
    ).toBe("after");
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [docInNb2],
        targetKind: "doc",
        targetNotebookId: "nb1",
        targetDoc: folderB,
        pointerRatio: 0.5,
      })
    ).toBe("into");
    expect(
      resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: [grandChildOfA],
        targetKind: "folder",
        targetNotebookId: "nb1",
        targetDoc: folderA,
        pointerRatio: 0.5,
      })
    ).toBe("into");
  });
});

describe("evaluateTransferTarget & resolveTargetChildPath & bindMenuAction", () => {
  const rootFolder = { id: "root", notebookId: "nb1", parentDocId: null, ancestorIds: [] };
  const childFolder = { id: "child", notebookId: "nb1", parentDocId: "root", ancestorIds: ["root"] };
  const otherFolder = { id: "other", notebookId: "nb2", parentDocId: null, ancestorIds: [] };

  it("evaluates move vs copy transfer targets and explains disabled reasons", () => {
    expect(evaluateTransferTarget([rootFolder], { notebookId: "nb1", docId: "root", ancestorIds: [] }, "move")).toEqual({
      allowed: false,
      isCurrentParent: false,
      reason: "self",
    });
    expect(evaluateTransferTarget([rootFolder], { notebookId: "nb1", docId: "child", ancestorIds: ["root"] }, "move")).toEqual({
      allowed: false,
      isCurrentParent: false,
      reason: "descendant",
    });
    expect(evaluateTransferTarget([childFolder], { notebookId: "nb1", docId: "root", ancestorIds: [] }, "move")).toEqual({
      allowed: false,
      isCurrentParent: true,
      reason: "sameParent",
    });
    expect(evaluateTransferTarget([childFolder], { notebookId: "nb1", docId: "root", ancestorIds: [] }, "copy")).toEqual({
      allowed: true,
      isCurrentParent: true,
    });
    expect(evaluateTransferTarget([rootFolder], { notebookId: "nb2", docId: "other", ancestorIds: [] }, "move")).toEqual({
      allowed: true,
      isCurrentParent: false,
    });
  });

  it("resolves destination child paths cleanly without leaving .sy/ in parent segments", () => {
    expect(resolveTargetChildPath("/", "abc.sy")).toBe("/abc.sy");
    expect(resolveTargetChildPath("/parent.sy", "child.sy")).toBe("/parent/child.sy");
    expect(resolveTargetChildPath("/a/b.sy", "/c.sy")).toBe("/a/b/c.sy");
  });

  it("closes menu before running action and never leaks truthy return values", () => {
    const order: string[] = [];
    const menu = { close: () => order.push("close") };
    const handler = bindMenuAction(menu, () => {
      order.push("action");
      return true;
    });
    const ret = handler();
    expect(ret).toBeUndefined();
    expect(order).toEqual(["close", "action"]);
  });
});
