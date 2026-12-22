import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG, type NavigatorConfig } from "../core/types";
import { SettingsQueue, diffConfigChanges, parseSettings, readSettings } from "../core/settings";
import { escapeHtml } from "../core/escape";

afterEach(() => vi.unstubAllGlobals());

function workspace() {
  let disk = structuredClone(DEFAULT_CONFIG);
  const write = vi.fn(async (config: NavigatorConfig) => {
    disk = config;
    return { code: 0 };
  });
  function device(key: string) {
    let current = structuredClone(DEFAULT_CONFIG);
    const queue = new SettingsQueue(key, async () => parseSettings(disk), write,
      saved => current = { ...DEFAULT_CONFIG, ...saved });
    return { queue, current: () => current };
  }
  return { device, write, disk: () => disk };
}

it("restores all setting keys and both levels of order across devices", async () => {
  const { device, disk } = workspace();
  const pc = device("pc"), phone = device("phone");
  pc.queue.stage({ ...DEFAULT_CONFIG, notebookOrder: ["b","a"], docOrder: { z: 0, a: 1 }, navSortBy: "custom" });
  await pc.queue.sync();
  phone.queue.stage({ showDate: false });
  await phone.queue.sync();
  await pc.queue.sync();
  expect(phone.current()).toEqual(pc.current());
  expect(parseSettings(disk())).toEqual({ ...DEFAULT_CONFIG, notebookOrder: ["b","a"], docOrder: { z: 0, a: 1 }, showDate: false });
});

it("serializes edits made during an active write", async () => {
  const { device, write, disk } = workspace();
  const { queue } = device("pc");
  write.mockImplementationOnce(async () => {
    queue.stage({ navSortBy: "count-desc" });
    return { code: 0 };
  });
  queue.stage({ navSortBy: "name-asc", leftPaneWidth: 300 });
  await queue.sync();
  expect(write).toHaveBeenCalledTimes(2);
  expect(disk()).toMatchObject({ navSortBy: "count-desc", leftPaneWidth: 300 });
});

it("replays pending edits after a failed save and restart", async () => {
  const data = new Map();
  vi.stubGlobal("localStorage", {
    setItem: data.set.bind(data), getItem: data.get.bind(data), removeItem: data.delete.bind(data),
  });
  const { device, write, disk } = workspace();
  const phone = device("phone");
  phone.queue.stage({ navSortBy: "name-desc" });
  write.mockResolvedValueOnce({ code: -1 });
  await expect(phone.queue.sync()).rejects.toThrow();
  await device("phone").queue.sync();
  expect(disk().navSortBy).toBe("name-desc");
  expect(data.size).toBe(0);
});

it("distinguishes missing files from failed reads and rejects error envelopes", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 202 }))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(Response.json({ code: -1 })));
  await expect(readSettings()).resolves.toEqual({});
  await expect(readSettings()).rejects.toThrow();
  await expect(readSettings()).rejects.toThrow();
});

it("escapes document titles for HTML dialogs and messages", () => {
  expect(escapeHtml("<b>A&B</b>")).toBe("&lt;b&gt;A&amp;B&lt;/b&gt;");
});

it("persists forcedDocIds across devices", async () => {
  const { device, disk } = workspace();
  const pc = device("pc"), phone = device("phone");
  pc.queue.stage({ forcedDocIds: ["20260101120000-abc1234"] });
  await pc.queue.sync();
  await phone.queue.sync();
  expect(phone.current().forcedDocIds).toEqual(["20260101120000-abc1234"]);
  expect(parseSettings(disk()).forcedDocIds).toEqual(["20260101120000-abc1234"]);
});

it("diffs only changed settings keys for confirm/cancel commits", () => {
  const before = structuredClone(DEFAULT_CONFIG);
  const after = structuredClone(DEFAULT_CONFIG);
  after.showDate = false;
  after.forcedDocIds = ["20260101120000-abc1234"];
  expect(diffConfigChanges(before, before)).toEqual({});
  expect(diffConfigChanges(before, after)).toEqual({
    showDate: false,
    forcedDocIds: ["20260101120000-abc1234"],
  });
});

it("defaults showNotebookDocsInTree to true and persists changes across devices", async () => {
  expect(DEFAULT_CONFIG.showNotebookDocsInTree).toBe(true);
  const { device, disk } = workspace();
  const pc = device("pc"), phone = device("phone");
  pc.queue.stage({ showNotebookDocsInTree: false });
  await pc.queue.sync();
  await phone.queue.sync();
  expect(phone.current().showNotebookDocsInTree).toBe(false);
  expect(parseSettings(disk()).showNotebookDocsInTree).toBe(false);
  const after = structuredClone(DEFAULT_CONFIG);
  after.showNotebookDocsInTree = false;
  expect(diffConfigChanges(DEFAULT_CONFIG, after)).toEqual({
    showNotebookDocsInTree: false,
  });
});
