import { Dialog, Plugin, getActiveEditor, getFrontend } from "siyuan";
import { mount, unmount } from "svelte";
import NavigatorApp from "./components/NavigatorApp.svelte";
import SettingsModal from "./components/SettingsModal.svelte";
import { NavigatorStore } from "./core/store.svelte";
import { FOLIO_ICON_PATH } from "./core/toolbarIcons";
import "./index.css";

const PLUGIN_DOCK_TYPE = "folio-dock";

const RELEVANT_WS_CMDS = new Set([
  "transactions",
  "create",
  "createDoc",
  "remove",
  "removeDoc",
  "rename",
  "move",
  "moveDoc",
  "mount",
  "unmount",
  "savedoc",
  "reloadFiletree",
  "databaseIndexCommit",
  "reindexing",
  "syncMergeResult",
  "setAttr",
  "setAttrs",
]);

export default class FolioPlugin extends Plugin {
  private store!: NavigatorStore;
  private mountedInstances = new Map<Element, Record<string, unknown>>();
  private settingsDialog: Dialog | null = null;
  private settingsInstance: Record<string, unknown> | null = null;
  private hotReloadTimer: number | null = null;

  private handleWsMain = (
    event: CustomEvent<{ cmd: string; data?: { ids?: string[]; rootID?: string } }>
  ) => {
    const cmd = event.detail?.cmd;
    if (!cmd) return;
    if (cmd === "syncMergeResult" || cmd === "syncFinish") void this.store.syncSettings();

    if (cmd === "removeDoc") {
      const ids = Array.isArray(event.detail?.data?.ids) ? event.detail.data.ids : [];
      if (ids.length > 0) {
        this.store.handleExternalRemoveDocs(ids);
        return;
      }
    }

    if (RELEVANT_WS_CMDS.has(cmd)) {
      if (cmd === "transactions" || cmd === "savedoc" || cmd === "databaseIndexCommit") {
        const rootID =
          event.detail?.data &&
          typeof event.detail.data === "object" &&
          "rootID" in event.detail.data &&
          typeof event.detail.data.rootID === "string"
            ? event.detail.data.rootID
            : undefined;
        this.store.markDocMetaDirty(rootID);
      }
      const delay =
        cmd === "databaseIndexCommit"
          ? 120
          : cmd === "setAttr" || cmd === "setAttrs"
            ? 900
            : 350;
      this.store.scheduleRefresh(delay);
    }
  };

  private handleNotebookChange = () => {
    this.store.scheduleRefresh(200);
  };

  private handleProtyleChange = (
    event: CustomEvent<{ protyle: { block?: { rootID?: string } } }>
  ) => {
    const rootId = event.detail?.protyle?.block?.rootID;
    if (rootId) {
      this.store.onActiveDocChanged(rootId);
    }
  };

  onload(): void {
    this.store = new NavigatorStore(this, `${this.name}${PLUGIN_DOCK_TYPE}`);

    this.addIcons(`
      <symbol id="iconFolio" viewBox="0 0 24 24">
        <path style="fill:none" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${FOLIO_ICON_PATH}"/>
      </symbol>
      <symbol id="iconFavorite" viewBox="0 0 16 16">
        <path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/>
      </symbol>
    `);

    const mountApp = (rootEl: Element) => {
      if (this.mountedInstances.has(rootEl)) {
        if (rootEl.childElementCount > 0) {
          this.store.ensureLoaded();
          return;
        }
        const stale = this.mountedInstances.get(rootEl);
        if (stale) {
          void unmount(stale);
        }
        this.mountedInstances.delete(rootEl);
      }
      for (const [prevEl, prevInstance] of this.mountedInstances.entries()) {
        if (prevEl !== rootEl) {
          void unmount(prevInstance);
          prevEl.classList.remove("nn-dock-host");
          this.mountedInstances.delete(prevEl);
        }
      }
      const htmlEl = rootEl as HTMLElement;
      htmlEl.classList.add("nn-dock-host");
      try {
        const instance = mount(NavigatorApp, {
          target: htmlEl,
          props: { store: this.store },
        });
        this.mountedInstances.set(rootEl, instance);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        htmlEl.innerHTML = `<div class="nn-state-box is-error">Folio init error: ${msg.replace(/[<>&]/g, "")}</div>`;
      }
    };

    const unmountApp = (rootEl: Element) => {
      const instance = this.mountedInstances.get(rootEl);
      if (instance) {
        void unmount(instance);
        this.mountedInstances.delete(rootEl);
      }
    };

    const pluginStore = this.store;

    this.addDock({
      type: PLUGIN_DOCK_TYPE,
      config: {
        position: "LeftTop",
        size: { width: 520, height: 0 },
        icon: "iconFolio",
        title: this.i18n.pluginTitle || "Folio",
        hotkey: "⌥⌘N",
      },
      data: {},
      init(dock) {
        mountApp(dock.element);
        window.setTimeout(() => pluginStore.ensureLoaded(), 80);
      },
      update() {
        if (this.element) {
          mountApp(this.element);
        }
        pluginStore.ensureLoaded();
      },
      destroy() {
        unmountApp(this.element);
      },
    });

    // When user disables & re-enables the plugin while SiYuan is already running,
    // onLayoutReady() does not re-fire; ensure store initializes cleanly without
    // touching unrelated dock elements outside init()/update().
    this.hotReloadTimer = window.setTimeout(() => {
      this.hotReloadTimer = null;
      this.store.ensureLoaded();
    }, 250);

    this.addCommand({
      langKey: "cmdRevealDoc",
      hotkey: "⇧⌘R",
      callback: () => {
        const editor = getActiveEditor(false);
        const docId = editor?.protyle?.block?.rootID;
        if (docId) {
          this.store.revealDoc(docId, true);
        }
      },
    });

    this.addCommand({
      langKey: "cmdNewNote",
      callback: () => {
        void this.store.createNote();
      },
    });

    this.eventBus.on("ws-main", this.handleWsMain);
    this.eventBus.on("sync-end", this.store.syncSettings);
    this.eventBus.on("switch-protyle", this.handleProtyleChange);
    this.eventBus.on("loaded-protyle-static", this.handleProtyleChange);
    this.eventBus.on("opened-notebook", this.handleNotebookChange);
    this.eventBus.on("closed-notebook", this.handleNotebookChange);
  }

  async onDataChanged(): Promise<void> {
    await this.store.syncSettings();
    this.store.scheduleRefresh(200);
  }

  onLayoutReady(): void {
    void this.store.init();
    const editor = getActiveEditor(false);
    const rootId = editor?.protyle?.block?.rootID;
    if (rootId) {
      this.store.onActiveDocChanged(rootId);
    }
  }

  openSetting(): void {
    if (this.settingsDialog) {
      this.settingsDialog.destroy();
      this.settingsDialog = null;
    }

    this.store.beginSettingsEdit();
    let mountedRef: Record<string, unknown> | null = null;
    const frontend = getFrontend();
    const isMobile = frontend === "mobile" || frontend === "browser-mobile";
    const dialog = new Dialog({
      title: this.i18n.settingsTitle || "Folio Settings",
      content: '<div class="nn-settings-dialog-host"></div>',
      width: isMobile ? "94vw" : "760px",
      height: isMobile ? "82vh" : "600px",
      destroyCallback: () => {
        this.store.cancelSettingsEdit();
        if (mountedRef) {
          void unmount(mountedRef);
          mountedRef = null;
        }
        this.settingsInstance = null;
        this.settingsDialog = null;
      },
    });

    const host = dialog.element.querySelector(".nn-settings-dialog-host") as HTMLElement | null;
    if (host) {
      mountedRef = mount(SettingsModal, {
        target: host,
        props: {
          store: this.store,
          onConfirm: () => {
            this.store.commitSettingsEdit();
            dialog.destroy();
          },
          onCancel: () => {
            this.store.cancelSettingsEdit();
            dialog.destroy();
          },
        },
      });
      this.settingsInstance = mountedRef;
    }
    this.settingsDialog = dialog;
  }

  async onunload(): Promise<void> {
    if (this.hotReloadTimer !== null) {
      window.clearTimeout(this.hotReloadTimer);
      this.hotReloadTimer = null;
    }
    this.eventBus.off("ws-main", this.handleWsMain);
    this.eventBus.off("sync-end", this.store.syncSettings);
    this.eventBus.off("switch-protyle", this.handleProtyleChange);
    this.eventBus.off("loaded-protyle-static", this.handleProtyleChange);
    this.eventBus.off("opened-notebook", this.handleNotebookChange);
    this.eventBus.off("closed-notebook", this.handleNotebookChange);

    if (this.settingsInstance) {
      void unmount(this.settingsInstance);
      this.settingsInstance = null;
    }
    if (this.settingsDialog) {
      this.settingsDialog.destroy();
      this.settingsDialog = null;
    }

    for (const instance of this.mountedInstances.values()) {
      void unmount(instance);
    }
    this.mountedInstances.clear();
    await this.store.destroy();
  }
}
