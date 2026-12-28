import { fetchSyncPost } from "siyuan";
import {
  buildFileTreeDocRow,
  escapeSqlString,
  extractFirstMarkdownImage,
  stripMarkdownForPreview,
} from "../core/mapper";
import type { RawDocRow, SiyuanNotebook, TaskProgress, TextStats } from "../core/types";

interface ApiEnvelope<T = unknown> {
  code: number;
  msg: string;
  data: T;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Request timeout (${ms}ms): ${label}`));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function postKernel<T>(
  url: Parameters<typeof fetchSyncPost>[0],
  data: Record<string, unknown> = {},
  timeoutMs = 15000
): Promise<T> {
  const res = (await withTimeout(
    fetchSyncPost(url, data as never) as Promise<ApiEnvelope<T>>,
    timeoutMs,
    String(url)
  )) as ApiEnvelope<T>;
  if (!res || res.code !== 0) {
    throw new Error(res?.msg || `SiYuan API failed: ${url}`);
  }
  return res.data;
}

function dedupeNotebooks(list: SiyuanNotebook[]): SiyuanNotebook[] {
  const seen = new Set<string>();
  const result: SiyuanNotebook[] = [];
  for (const nb of list) {
    if (!nb || !nb.id || nb.closed || seen.has(nb.id)) continue;
    seen.add(nb.id);
    result.push(nb);
  }
  return result;
}

function dedupeRawRows(rows: RawDocRow[]): RawDocRow[] {
  const byId = new Map<string, RawDocRow>();
  for (const row of rows) {
    if (!row || !row.id || typeof row.path !== "string") continue;
    if (!byId.has(row.id)) {
      byId.set(row.id, row);
    }
  }
  return Array.from(byId.values());
}

export function getWindowNotebooks(): SiyuanNotebook[] {
  const fallbackNotebooks = window.siyuan?.notebooks ?? [];
  return dedupeNotebooks(
    fallbackNotebooks.map((nb) => ({
      id: nb.id,
      name: nb.name,
      icon: nb.icon || "",
      sort: nb.sort ?? 0,
      closed: Boolean(nb.closed),
    }))
  );
}

export async function lsNotebooks(): Promise<SiyuanNotebook[]> {
  try {
    const data = await postKernel<{ notebooks: SiyuanNotebook[] }>(
      "/api/notebook/lsNotebooks",
      {},
      8000
    );
    const openNotebooks = dedupeNotebooks(data?.notebooks ?? []);
    if (openNotebooks.length > 0) {
      return openNotebooks;
    }
  } catch (err) {
    const fallback = getWindowNotebooks();
    if (fallback.length > 0) {
      return fallback;
    }
    throw err;
  }
  return getWindowNotebooks();
}

export async function fetchAllDocsViaSql(notebookIds: string[]): Promise<RawDocRow[]> {
  const uniqueNbIds = Array.from(new Set(notebookIds.filter(Boolean)));
  if (uniqueNbIds.length === 0) return [];
  const inClause = uniqueNbIds.map((id) => `'${escapeSqlString(id)}'`).join(", ");
  const stmt = `SELECT id, box, path, hpath, content, tag, created, updated, ial FROM blocks WHERE type = 'd' AND box IN (${inClause}) ORDER BY updated DESC LIMIT 10000`;
  const rows = await postKernel<Array<RawDocRow | null>>("/api/query/sql", { stmt });
  const filtered = dedupeRawRows((rows ?? []).filter((r): r is RawDocRow => Boolean(r)));

  // If the combined query came close to the 10000-row ceiling across multiple notebooks,
  // query each notebook independently so newer notebooks do not crowd out older ones.
  if (filtered.length >= 9500 && uniqueNbIds.length > 1) {
    const byId = new Map<string, RawDocRow>();
    for (const row of filtered) {
      byId.set(row.id, row);
    }
    const perNbResults = await Promise.all(
      uniqueNbIds.map((nbId) =>
        postKernel<Array<RawDocRow | null>>("/api/query/sql", {
          stmt: `SELECT id, box, path, hpath, content, tag, created, updated, ial FROM blocks WHERE type = 'd' AND box = '${escapeSqlString(nbId)}' ORDER BY updated DESC LIMIT 10000`,
        }).catch(() => [])
      )
    );
    for (const list of perNbResults) {
      for (const row of list ?? []) {
        if (row && row.id && typeof row.path === "string" && !byId.has(row.id)) {
          byId.set(row.id, row);
        }
      }
    }
    return Array.from(byId.values());
  }

  return filtered;
}

export interface RawFileTreeItem {
  id: string;
  path: string;
  name?: string;
  icon?: string;
  ctime?: number;
  mtime?: number;
  hCtime?: string;
  hMtime?: string;
  subFileCount?: number;
}

export async function listNotebookRootFileEntries(
  notebooks: SiyuanNotebook[]
): Promise<Map<string, RawFileTreeItem[]>> {
  const result = new Map<string, RawFileTreeItem[]>();
  if (notebooks.length === 0) return result;

  await Promise.all(
    notebooks.map(async (nb) => {
      try {
        const res = await postKernel<{ files: Array<RawFileTreeItem | null> | null }>(
          "/api/filetree/listDocsByPath",
          {
            notebook: nb.id,
            path: "/",
            showHidden: false,
            ignoreMaxListHint: true,
            maxListCount: 10240,
          },
          6000
        );
        const files = (res?.files ?? []).filter((f): f is RawFileTreeItem =>
          Boolean(f && f.id && typeof f.path === "string")
        );
        result.set(nb.id, files);
      } catch {
        // Leave undefined when root probe fails so caller can fall back safely
      }
    })
  );
  return result;
}

export async function fetchAllDocsViaFileTree(
  notebooks: SiyuanNotebook[],
  options: {
    maxDocs?: number;
    seedRootEntries?: Map<string, RawFileTreeItem[]>;
    onProgress?: (loaded: number) => void;
  } = {}
): Promise<RawDocRow[]> {
  if (notebooks.length === 0) return [];
  const maxDocs = options.maxDocs ?? 10000;
  const queue: Array<{ notebookId: string; path: string; parentHpath: string }> = [];
  const visited = new Set<string>();
  const seenDocIds = new Set<string>();
  const rows: RawDocRow[] = [];
  let firstError: unknown = null;

  for (const nb of notebooks) {
    const preseeded = options.seedRootEntries?.get(nb.id);
    if (preseeded) {
      visited.add(`${nb.id}:/`);
      for (const file of preseeded) {
        if (rows.length >= maxDocs) break;
        if (seenDocIds.has(file.id)) continue;
        seenDocIds.add(file.id);
        const row = buildFileTreeDocRow(nb.id, file, "");
        rows.push(row);
        if ((file.subFileCount ?? 0) > 0 && rows.length < maxDocs) {
          queue.push({
            notebookId: nb.id,
            path: file.path,
            parentHpath: row.hpath,
          });
        }
      }
    } else {
      queue.push({ notebookId: nb.id, path: "/", parentHpath: "" });
    }
  }

  if (rows.length > 0) {
    options.onProgress?.(rows.length);
  }

  const workerCount = Math.min(4, Math.max(1, queue.length));
  const worker = async () => {
    while (rows.length < maxDocs) {
      const next = queue.shift();
      if (!next) return;
      const key = `${next.notebookId}:${next.path}`;
      if (visited.has(key)) continue;
      visited.add(key);

      try {
        const res = await postKernel<{ files: Array<RawFileTreeItem | null> | null }>(
          "/api/filetree/listDocsByPath",
          {
            notebook: next.notebookId,
            path: next.path,
            showHidden: false,
            ignoreMaxListHint: true,
            maxListCount: 10240,
          },
          8000
        );
        const files = (res?.files ?? []).filter((f): f is RawFileTreeItem =>
          Boolean(f && f.id && typeof f.path === "string")
        );
        for (const file of files) {
          if (rows.length >= maxDocs) break;
          if (seenDocIds.has(file.id)) continue;
          seenDocIds.add(file.id);
          const row = buildFileTreeDocRow(next.notebookId, file, next.parentHpath);
          rows.push(row);
          if ((file.subFileCount ?? 0) > 0 && rows.length < maxDocs) {
            queue.push({
              notebookId: next.notebookId,
              path: file.path,
              parentHpath: row.hpath,
            });
          }
        }
        options.onProgress?.(rows.length);
      } catch (err) {
        if (!firstError) {
          firstError = err;
        }
      }
    }
  };

  if (queue.length > 0) {
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
  }
  if (rows.length === 0 && firstError) {
    throw firstError;
  }
  return rows;
}

export async function fetchDocMetaBatchViaSql(options: {
  previewDocIds: string[];
  skipHeadings: boolean;
  skipCodeBlocks: boolean;
  imageDocIds: string[];
  taskDocIds: string[];
  textStatsDocIds: string[];
  hasContentDocIds?: string[];
}): Promise<{
  previews: Map<string, string>;
  images: Map<string, string>;
  tasks: Map<string, TaskProgress>;
  textStats: Map<string, TextStats>;
  hasContent: Map<string, boolean>;
}> {
  const previews = new Map<string, string>();
  const images = new Map<string, string>();
  const tasks = new Map<string, TaskProgress>();
  const textStats = new Map<string, TextStats>();
  const hasContent = new Map<string, boolean>();

  // 1. Previews
  if (options.previewDocIds.length > 0) {
    try {
      const batch = options.previewDocIds.slice(0, 120);
      const inClause = batch.map((id) => `'${escapeSqlString(id)}'`).join(", ");
      const allowedTypes = ["p", "l", "b", "t"];
      if (!options.skipHeadings) allowedTypes.push("h");
      if (!options.skipCodeBlocks) allowedTypes.push("c");
      const typeClause = allowedTypes.map((t) => `'${t}'`).join(", ");
      const stmt = `SELECT root_id, content, markdown FROM blocks WHERE root_id IN (${inClause}) AND type IN (${typeClause}) AND content != '' ORDER BY root_id, sort ASC LIMIT 600`;

      const rows = await postKernel<
        Array<{ root_id: string; content?: string; markdown?: string } | null>
      >("/api/query/sql", { stmt });

      const grouped = new Map<string, string[]>();
      for (const row of rows ?? []) {
        if (!row || !row.root_id) continue;
        const text = row.content || row.markdown || "";
        const cleaned = stripMarkdownForPreview(text, 160);
        if (!cleaned) continue;

        const list = grouped.get(row.root_id);
        if (!list) {
          grouped.set(row.root_id, [cleaned]);
        } else if (list.join(" ").length < 180 && list.length < 4) {
          list.push(cleaned);
        }
      }

      for (const [rootId, parts] of grouped.entries()) {
        previews.set(rootId, stripMarkdownForPreview(parts.join(" "), 180));
      }
    } catch {
      // Non-fatal: leave previews empty on query failure
    }
  }

  // 2. First feature image in markdown
  if (options.imageDocIds.length > 0) {
    try {
      const batch = options.imageDocIds.slice(0, 120);
      const inClause = batch.map((id) => `'${escapeSqlString(id)}'`).join(", ");
      const stmt = `SELECT root_id, markdown FROM blocks WHERE root_id IN (${inClause}) AND markdown LIKE '%![%' ORDER BY root_id, sort ASC LIMIT 300`;
      const rows = await postKernel<Array<{ root_id: string; markdown?: string } | null>>(
        "/api/query/sql",
        { stmt }
      );
      for (const row of rows ?? []) {
        if (!row || !row.root_id || images.has(row.root_id)) continue;
        const img = extractFirstMarkdownImage(row.markdown ?? "");
        if (img) {
          images.set(row.root_id, img);
        }
      }
    } catch {
      // Non-fatal
    }
  }

  // 3. Task checklist progress
  if (options.taskDocIds.length > 0) {
    try {
      const batch = options.taskDocIds.slice(0, 120);
      const inClause = batch.map((id) => `'${escapeSqlString(id)}'`).join(", ");
      const stmt = `SELECT root_id, SUM(CASE WHEN markdown LIKE '%[x]%' OR markdown LIKE '%[X]%' THEN 1 ELSE 0 END) AS done, COUNT(*) AS total FROM blocks WHERE root_id IN (${inClause}) AND type = 'i' AND subtype = 't' GROUP BY root_id LIMIT ${batch.length}`;
      const rows = await postKernel<
        Array<{ root_id: string; done?: number; total?: number } | null>
      >("/api/query/sql", { stmt });
      for (const row of rows ?? []) {
        if (!row || !row.root_id) continue;
        const total = Number(row.total ?? 0);
        const done = Number(row.done ?? 0);
        if (total > 0) {
          tasks.set(row.root_id, { done, total });
        }
      }
    } catch {
      // Non-fatal
    }
  }

  // 4. Character & word counts
  if (options.textStatsDocIds.length > 0) {
    try {
      const batch = options.textStatsDocIds.slice(0, 120);
      const inClause = batch.map((id) => `'${escapeSqlString(id)}'`).join(", ");
      const stmt = `SELECT root_id, SUM(LENGTH(REPLACE(REPLACE(REPLACE(content, ' ', ''), char(9), ''), char(10), ''))) AS chars, SUM(CASE WHEN TRIM(content) = '' THEN 0 ELSE LENGTH(TRIM(content)) - LENGTH(REPLACE(TRIM(content), ' ', '')) + 1 END) AS words FROM blocks WHERE root_id IN (${inClause}) AND type IN ('p', 'h', 'l', 'b', 'c', 't') AND content != '' GROUP BY root_id LIMIT ${batch.length}`;
      const rows = await postKernel<
        Array<{ root_id: string; chars?: number; words?: number } | null>
      >("/api/query/sql", { stmt });
      for (const row of rows ?? []) {
        if (!row || !row.root_id) continue;
        textStats.set(row.root_id, {
          chars: Number(row.chars ?? 0),
          words: Number(row.words ?? 0),
        });
      }
    } catch {
      // Non-fatal
    }
  }

  // 5. Folder/document non-empty body detection
  if (options.hasContentDocIds && options.hasContentDocIds.length > 0) {
    const chunkSize = 200;
    for (let i = 0; i < options.hasContentDocIds.length; i += chunkSize) {
      const chunk = options.hasContentDocIds.slice(i, i + chunkSize);
      const inClause = chunk.map((id) => `'${escapeSqlString(id)}'`).join(", ");
      const stmt = `SELECT root_id, COUNT(*) AS cnt FROM blocks WHERE root_id IN (${inClause}) AND type != 'd' AND (TRIM(content) != '' OR TRIM(REPLACE(REPLACE(markdown, char(10), ''), char(13), '')) != '' OR type IN ('av', 'iframe', 'widget', 'video', 'audio', 'html', 'query_embed', 'tb')) GROUP BY root_id LIMIT ${chunk.length}`;
      try {
        const rows = await postKernel<
          Array<{ root_id: string; cnt?: number } | null>
        >("/api/query/sql", { stmt });
        const nonEmpty = new Set<string>();
        for (const row of rows ?? []) {
          if (row && row.root_id && Number(row.cnt ?? 0) > 0) {
            nonEmpty.add(row.root_id);
          }
        }
        for (const id of chunk) {
          hasContent.set(id, nonEmpty.has(id));
        }
      } catch {
        // Non-fatal: omit failed chunk IDs so the store can retry later
      }
    }
  }

  return { previews, images, tasks, textStats, hasContent };
}

export async function createDocWithMd(
  notebook: string,
  hpath: string,
  markdown = "",
  parentID?: string
): Promise<string> {
  const payload: Record<string, unknown> = {
    notebook,
    path: hpath,
    markdown,
  };
  if (parentID) {
    payload.parentID = parentID;
  }
  const data = await postKernel<string>("/api/filetree/createDocWithMd", payload);
  if (typeof data !== "string" || !data) {
    throw new Error("Invalid document ID returned by createDocWithMd");
  }
  return data;
}

export async function renameDoc(notebook: string, docPath: string, title: string): Promise<void> {
  await postKernel("/api/filetree/renameDoc", {
    notebook,
    path: docPath,
    title,
  });
}

export async function moveDocs(
  fromPaths: string[],
  toNotebook: string,
  toPath: string
): Promise<void> {
  await postKernel("/api/filetree/moveDocs", {
    fromPaths,
    toNotebook,
    toPath,
  });
}

export async function listDocsByPath(
  notebook: string,
  path: string
): Promise<{ files: Array<{ id: string; path: string }> }> {
  const data = await postKernel<{
    files: Array<{ id: string; path: string } | null> | null;
  }>("/api/filetree/listDocsByPath", {
    notebook,
    path,
    sort: 6, // SiYuan custom order, independent of the device default
    showHidden: false,
    ignoreMaxListHint: true,
    maxListCount: 10240,
  });
  return {
    files: (data?.files ?? []).filter(
      (f): f is { id: string; path: string } => Boolean(f && f.id)
    ),
  };
}

export async function reorderDocs(
  sourceIDs: string[],
  targetID: string,
  position: "before" | "after"
): Promise<void> {
  await postKernel("/api/filetree/reorderDocs", {
    sourceIDs,
    targetID,
    position,
    respectSort: false,
  });
}

export async function reorderNotebooks(
  sourceIDs: string[],
  targetID: string,
  position: "before" | "after"
): Promise<void> {
  await postKernel("/api/notebook/reorderNotebooks", {
    sourceIDs,
    targetID,
    position,
  });
}

export async function removeDoc(notebook: string, docPath: string): Promise<void> {
  await postKernel("/api/filetree/removeDoc", {
    notebook,
    path: docPath,
  });
}

export async function setBlockAttrs(
  id: string,
  attrs: Record<string, string>
): Promise<void> {
  await postKernel("/api/attr/setBlockAttrs", {
    id,
    attrs,
  });
}

/** Same endpoint the native file tree uses when changing a notebook icon. */
export async function setNotebookIconApi(
  notebookId: string,
  icon: string
): Promise<void> {
  await postKernel("/api/notebook/setNotebookIcon", {
    notebook: notebookId,
    icon,
  });
}

export async function getBlockAttrs(id: string): Promise<Record<string, string>> {
  const data = await postKernel<Record<string, string>>(
    "/api/attr/getBlockAttrs",
    { id },
    3000
  );
  return data && typeof data === "object" ? data : {};
}

export async function createNotebook(name: string): Promise<SiyuanNotebook> {
  const data = await postKernel<{ notebook: SiyuanNotebook }>(
    "/api/notebook/createNotebook",
    { name }
  );
  if (!data?.notebook) {
    throw new Error("Invalid notebook response from createNotebook");
  }
  return data.notebook;
}

export async function importSYNotebook(file: File): Promise<void> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/import/importSYNotebook", {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const payload = (await response.json()) as ApiEnvelope<unknown>;
  if (!payload || payload.code !== 0) {
    throw new Error(payload?.msg || "Failed to import notebook");
  }
}

export interface FileTreeDuplicateResult {
  id: string;
  notebook: string;
  path: string;
  hPath: string;
}

export async function duplicateDoc(id: string): Promise<FileTreeDuplicateResult> {
  return postKernel<FileTreeDuplicateResult>("/api/filetree/duplicateDoc", { id });
}

export async function duplicateDocTree(id: string): Promise<FileTreeDuplicateResult> {
  return postKernel<FileTreeDuplicateResult>("/api/filetree/duplicateDocTree", { id });
}

export async function rebuildDataIndex(): Promise<void> {
  await postKernel("/api/system/rebuildDataIndex", {});
}
