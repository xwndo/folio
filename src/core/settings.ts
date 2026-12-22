import { DEFAULT_CONFIG, type NavigatorConfig } from "./types";

type Patch = Partial<NavigatorConfig>;

export function parseSettings(value: unknown): Patch {
  if (!value || typeof value !== "object" || Array.isArray(value) || "code" in value) {
    throw new Error("Invalid Folio settings");
  }
  return Object.fromEntries(Object.entries(value).filter(([key, item]) => {
    if (key === "groupBySubfolder") return typeof item === "boolean";
    if (!Object.hasOwn(DEFAULT_CONFIG, key)) return false;
    const fallback = DEFAULT_CONFIG[key as keyof NavigatorConfig];
    if (Array.isArray(fallback)) return Array.isArray(item) && item.every(x => typeof x === "string");
    if (key === "docOrder") return item && typeof item === "object" && !Array.isArray(item)
      && Object.values(item).every(n => Number.isSafeInteger(n) && Number(n) >= 0);
    if (key === "navSortBy") return ["custom","name-asc","name-desc","updated-desc","count-desc"].includes(item);
    return item !== null && !Array.isArray(item) && typeof item === typeof fallback;
  }));
}

export function diffConfigChanges(
  before: NavigatorConfig,
  after: NavigatorConfig
): Patch {
  const patch: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_CONFIG) as Array<keyof NavigatorConfig>) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      patch[key] = JSON.parse(JSON.stringify(after[key]));
    }
  }
  return patch as Patch;
}

// Read the actual workspace file. Plugin.loadData can return stale session data on failure.
export async function readSettings(): Promise<Patch> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch("/api/file/getFile", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "/data/storage/petal/folio/config.json" }),
      signal: controller.signal, cache: "no-store",
    });
    if (response.status === 202) return {};
    if (!response.ok) throw new Error("Settings HTTP " + response.status);
    return parseSettings(await response.json());
  } finally {
    clearTimeout(timer);
  }
}

export class SettingsQueue {
  private pending: Patch = {};
  private running?: Promise<void>;
  private again = false;
  private journal = "";

  constructor(
    private key: string,
    private read: () => Promise<Patch>,
    private write: (config: NavigatorConfig) => Promise<unknown>,
    private apply: (config: Patch) => NavigatorConfig,
  ) {
    try {
      this.journal = localStorage.getItem(key) || "";
      if (this.journal) this.pending = parseSettings(JSON.parse(this.journal));
    } catch { /* Storage may be unavailable in a webview. */ }
  }

  stage(patch: Patch) {
    this.pending = { ...this.pending, ...patch };
    this.journal = JSON.stringify(this.pending);
    try { localStorage.setItem(this.key, this.journal); } catch { /* Keep in memory. */ }
  }

  get dirty(): boolean {
    return Object.keys(this.pending).length > 0;
  }

  sync(): Promise<void> {
    this.again = true;
    return this.running ??= this.run().finally(() => { this.running = undefined; });
  }

  private async run() {
    while (this.again) {
      this.again = false;
      const disk = await this.read();
      const changes = this.pending;
      const config = this.apply({ ...disk, ...changes });
      if (!this.dirty) continue;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          this.write(JSON.parse(JSON.stringify(config))),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("Settings write timeout")), 10000);
          }),
        ]);
        if (result && typeof result === "object" && "code" in result && result.code !== 0) {
          throw new Error("Settings write failed");
        }
      } finally {
        clearTimeout(timer);
      }
      if (changes === this.pending) {
        this.pending = {};
        try {
          if (localStorage.getItem(this.key) === this.journal) localStorage.removeItem(this.key);
        } catch { /* Storage unavailable. */ }
      } else {
        this.again = true;
      }
    }
  }
}
