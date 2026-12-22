<script lang="ts">
  import { confirm, showMessage } from "siyuan";
  import pluginMeta from "../../plugin.json";
  import FolderIconGlyph from "./FolderIconGlyph.svelte";
  import { promptRebuildIndex } from "../core/actions";
  import { extractSiyuanDocId, FOLDER_COLOR_SWATCHES } from "../core/mapper";
  import {
    GITHUB_ICON_PATH,
    LIST_TOOLBAR_ICON_PATHS,
    NAV_TOOLBAR_ICON_PATHS,
    UNIFORM_FOLDER_ICON_STYLES,
  } from "../core/toolbarIcons";
  import type { NavigatorStore } from "../core/store.svelte";
  import {
    COMPACT_ITEM_HEIGHT_RANGE,
    DEFAULT_CONFIG,
    ICON_EFFECT_OPTIONS,
    NAV_ITEM_HEIGHT_RANGE,
    TOOLBAR_HEIGHT_RANGE,
    TOOLBAR_ICON_GAP_RANGE,
    TOOLBAR_ICON_SIZE_RANGE,
    type IconEffect,
    type ListToolbarButtonsConfig,
    type NavToolbarButtonsConfig,
  } from "../core/types";

  interface Props {
    store: NavigatorStore;
    onConfirm?: () => void;
    onCancel?: () => void;
  }

  let { store, onConfirm, onCancel }: Props = $props();

  type TabId =
    | "general"
    | "appearance"
    | "nav"
    | "list"
    | "calendarTools"
    | "about";
  let activeTab = $state<TabId>("general");

  let iconEffectDescKey = $derived(
    ICON_EFFECT_OPTIONS.find((option) => option.value === store.config.iconEffect)
      ?.descKey ?? "settingIconEffectDesc"
  );
  let distinctRootEffect = $derived(store.config.iconEffect === "distinctRoot");
  let folderStyleTitleKey = $derived(
    distinctRootEffect ? "settingSubFolderIconStyle" : "settingFolderIconStyle"
  );
  let folderStyleDescKey = $derived(
    distinctRootEffect
      ? "settingSubFolderIconStyleDesc"
      : "settingFolderIconStyleDesc"
  );
  let rootStyleDescKey = $derived(
    distinctRootEffect
      ? "settingRootFolderIconStyleDesc"
      : "settingRootFolderIconStyleInactiveDesc"
  );

  const NAV_TOOLBAR_OPTIONS: Array<{
    key: keyof NavToolbarButtonsConfig;
    labelKey: string;
  }> = [
    { key: "dualPane", labelKey: "toggleDualPane" },
    { key: "reveal", labelKey: "revealActiveDoc" },
    { key: "expandCollapse", labelKey: "collapseAll" },
    { key: "hiddenItems", labelKey: "toggleHiddenItems" },
    { key: "calendar", labelKey: "toggleCalendar" },
    { key: "newFolder", labelKey: "newFolderBtn" },
    { key: "refresh", labelKey: "refresh" },
  ];

  const LIST_TOOLBAR_OPTIONS: Array<{
    key: keyof ListToolbarButtonsConfig;
    labelKey: string;
  }> = [
    { key: "search", labelKey: "toggleSearch" },
    { key: "groupBySubfolder", labelKey: "groupBySubfolder" },
    { key: "sort", labelKey: "sortBy" },
    { key: "appearance", labelKey: "appearanceMenu" },
    { key: "newNote", labelKey: "newNote" },
    { key: "minimizeDock", labelKey: "minimizeDock" },
  ];

  function handleReset() {
    confirm(
      store.t("resetConfirmTitle"),
      store.t("resetConfirmDesc"),
      () => {
        store.resetConfig();
        showMessage(store.t("settingResetDone"), 2000, "info");
      }
    );
  }

  let forcedDocQuery = $state("");
  let showForcedDocPicker = $state(false);

  let notebookNameById = $derived.by(() => {
    const map = new Map<string, string>();
    for (const nb of store.notebooks) {
      map.set(nb.id, nb.name);
    }
    return map;
  });

  let forcedDocCandidates = $derived.by(() => {
    const q = forcedDocQuery.trim().toLowerCase();
    const list = store.folderCandidateDocs;
    if (!q) {
      return showForcedDocPicker ? list.slice(0, 30) : [];
    }
    return list
      .filter(
        (doc) =>
          doc.title.toLowerCase().includes(q) ||
          doc.hpath.toLowerCase().includes(q) ||
          doc.id.toLowerCase().includes(q)
      )
      .slice(0, 30);
  });

  let forcedDocRecords = $derived.by(() =>
    store.config.forcedDocIds.map((id) => {
      const doc = store.treeData.docById.get(id);
      return {
        id,
        title: doc?.title || store.t("forcedDocNotFound"),
        hpath: doc?.hpath || "",
        notebookName: doc ? notebookNameById.get(doc.notebookId) || "" : "",
        found: Boolean(doc),
      };
    })
  );

  function addForcedDocById(docId: string) {
    if (store.isForcedDoc(docId)) {
      showMessage(store.t("forcedDocAlreadyAdded"), 2000, "info");
      return;
    }
    if (store.addForcedDoc(docId)) {
      forcedDocQuery = "";
    }
  }

  function handleAddForcedDocInput() {
    const raw = forcedDocQuery.trim();
    if (!raw) return;
    const isSiyuanId = /\d{14}-[a-z0-9]{7}/i.test(raw);
    const extracted = extractSiyuanDocId(raw);
    const targetId = isSiyuanId
      ? extracted
      : forcedDocCandidates.length === 1
        ? forcedDocCandidates[0].id
        : store.treeData.docById.has(raw)
          ? raw
          : "";
    if (!targetId) {
      showMessage(store.t("forcedDocInvalidInput"), 2500, "info");
      showForcedDocPicker = true;
      return;
    }
    addForcedDocById(targetId);
  }
</script>

<div class="nn-settings-shell">
<div class="nn-settings-root">
  <aside class="nn-settings-sidebar">
    <button
      type="button"
      class="nn-settings-tab"
      class:is-active={activeTab === "general"}
      onclick={() => (activeTab = "general")}
    >
      {store.t("settingsTabGeneral")}
    </button>
    <button
      type="button"
      class="nn-settings-tab"
      class:is-active={activeTab === "appearance"}
      onclick={() => (activeTab = "appearance")}
    >
      {store.t("settingsTabAppearance")}
    </button>
    <button
      type="button"
      class="nn-settings-tab"
      class:is-active={activeTab === "nav"}
      onclick={() => (activeTab = "nav")}
    >
      {store.t("settingsTabNav")}
    </button>
    <button
      type="button"
      class="nn-settings-tab"
      class:is-active={activeTab === "list"}
      onclick={() => (activeTab = "list")}
    >
      {store.t("settingsTabList")}
    </button>
    <button
      type="button"
      class="nn-settings-tab"
      class:is-active={activeTab === "calendarTools"}
      onclick={() => (activeTab = "calendarTools")}
    >
      {store.t("settingsTabCalendarTools")}
    </button>
    <button
      type="button"
      class="nn-settings-tab"
      class:is-active={activeTab === "about"}
      onclick={() => (activeTab = "about")}
    >
      {store.t("settingsTabAbout")}
    </button>

    <div class="nn-settings-sidebar-spacer"></div>

    <button type="button" class="nn-settings-reset-btn" onclick={handleReset}>
      {store.t("settingResetAll")}
    </button>
  </aside>

  <div class="nn-settings-content">
    {#if activeTab === "general"}
      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupLayout")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingOrientation")}</div>
              <div class="nn-setting-desc">{store.t("settingOrientationDesc")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.dualPaneOrientation}
              onchange={(e) =>
                store.setDualPaneOrientation(
                  e.currentTarget.value as "horizontal" | "vertical"
                )}
            >
              <option value="horizontal">{store.t("orientationHorizontal")}</option>
              <option value="vertical">{store.t("orientationVertical")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">
                {store.t("settingNarrowBreakpoint")} ({store.config.narrowBreakpoint}px)
              </div>
              <div class="nn-setting-desc">{store.t("settingNarrowBreakpointDesc")}</div>
            </div>
            <input
              type="range"
              min="280"
              max="520"
              step="10"
              value={store.config.narrowBreakpoint}
              oninput={(e) =>
                store.updateConfig({ narrowBreakpoint: Number(e.currentTarget.value) })}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupBehavior")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("autoRevealActiveDoc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.autoRevealActiveDoc}
              onchange={() => store.toggleViewOption("autoRevealActiveDoc")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingConfirmDelete")}</div>
              <div class="nn-setting-desc">{store.t("settingConfirmDeleteDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.confirmBeforeDelete}
              onchange={() => store.toggleViewOption("confirmBeforeDelete")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingHideNotebookRootDoc")}</div>
              <div class="nn-setting-desc">{store.t("settingHideNotebookRootDocDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.hideNotebookRootDoc}
              onchange={() => store.toggleViewOption("hideNotebookRootDoc")}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupFolderMapping")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingForcedDocs")}</div>
              <div class="nn-setting-desc">{store.t("settingForcedDocsDesc")}</div>
            </div>
          </div>

          <div class="nn-forced-docs-box">
            <div class="nn-forced-docs-input-row">
              <input
                type="text"
                class="b3-text-field nn-forced-docs-input"
                placeholder={store.t("settingForcedDocsPlaceholder")}
                bind:value={forcedDocQuery}
                onkeydown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddForcedDocInput();
                  }
                }}
              />
              <button
                type="button"
                class="b3-button b3-button--outline"
                onclick={handleAddForcedDocInput}
              >
                {store.t("settingForcedDocsAdd")}
              </button>
              <button
                type="button"
                class="b3-button b3-button--outline"
                onclick={() => (showForcedDocPicker = !showForcedDocPicker)}
              >
                {store.t("settingForcedDocsPickToggle")}
              </button>
            </div>

            {#if forcedDocQuery.trim() || showForcedDocPicker}
              <div class="nn-forced-docs-picker">
                {#each forcedDocCandidates as doc (doc.id)}
                  <button
                    type="button"
                    class="nn-forced-docs-candidate"
                    onclick={() => addForcedDocById(doc.id)}
                  >
                    <span class="nn-forced-docs-candidate-title">
                      {doc.title || store.t("untitledNote")}
                    </span>
                    <span class="nn-forced-docs-candidate-meta">
                      {notebookNameById.get(doc.notebookId) || ""}{doc.hpath}
                    </span>
                  </button>
                {:else}
                  <div class="nn-forced-docs-empty">{store.t("settingForcedDocsPickEmpty")}</div>
                {/each}
              </div>
            {/if}

            <div class="nn-forced-docs-list-header">
              <span>{store.t("settingForcedDocsCount", { count: forcedDocRecords.length })}</span>
            </div>

            {#if forcedDocRecords.length > 0}
              <div class="nn-forced-docs-list">
                {#each forcedDocRecords as rec (rec.id)}
                  <div class="nn-forced-docs-item">
                    <div class="nn-forced-docs-item-main">
                      <div class="nn-forced-docs-item-title" class:is-missing={!rec.found}>
                        {rec.title}
                      </div>
                      <div class="nn-forced-docs-item-meta">
                        {#if rec.notebookName || rec.hpath}
                          <span>{rec.notebookName}{rec.hpath}</span>
                        {/if}
                        <code class="nn-forced-docs-id">{rec.id}</code>
                      </div>
                    </div>
                    <button
                      type="button"
                      class="b3-button b3-button--outline nn-forced-docs-remove-btn"
                      onclick={() => store.removeForcedDoc(rec.id)}
                    >
                      {store.t("settingForcedDocsRemove")}
                    </button>
                  </div>
                {/each}
              </div>
            {:else}
              <div class="nn-forced-docs-empty">{store.t("settingForcedDocsEmpty")}</div>
            {/if}
          </div>
        </div>
      </div>
    {:else if activeTab === "nav"}
      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupToolbar")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingToolbarButtons")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarButtonsDesc")}</div>
            </div>
            <div class="nn-toolbar-btn-editor">
              {#each NAV_TOOLBAR_OPTIONS as item (item.key)}
                {@const enabled = store.config.navToolbarButtons[item.key]}
                <button
                  type="button"
                  class="nn-toolbar-btn-chip"
                  class:is-active={enabled}
                  aria-pressed={enabled}
                  title={store.t(item.labelKey)}
                  aria-label={store.t(item.labelKey)}
                  onclick={() => store.toggleNavToolbarButton(item.key)}
                >
                  <svg viewBox="0 0 16 16" width="15" height="15">
                    <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS[item.key]} />
                  </svg>
                </button>
              {/each}
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavToolbarIconSize")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarIconSizeDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.navToolbarIconSize}px</span>
              <input
                type="range"
                min={TOOLBAR_ICON_SIZE_RANGE.min}
                max={TOOLBAR_ICON_SIZE_RANGE.max}
                step={TOOLBAR_ICON_SIZE_RANGE.step}
                value={store.config.navToolbarIconSize}
                oninput={(e) =>
                  store.updateConfig({
                    navToolbarIconSize: Number(e.currentTarget.value),
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    navToolbarIconSize: DEFAULT_CONFIG.navToolbarIconSize,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavToolbarIconGap")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarIconGapDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.navToolbarIconGap}px</span>
              <input
                type="range"
                min={TOOLBAR_ICON_GAP_RANGE.min}
                max={TOOLBAR_ICON_GAP_RANGE.max}
                step={TOOLBAR_ICON_GAP_RANGE.step}
                value={store.config.navToolbarIconGap}
                oninput={(e) =>
                  store.updateConfig({
                    navToolbarIconGap: Number(e.currentTarget.value),
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    navToolbarIconGap: DEFAULT_CONFIG.navToolbarIconGap,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavToolbarHeight")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarHeightDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.navToolbarHeight === 0 ? store.t("settingToolbarHeightAuto") : store.config.navToolbarHeight + "px"}</span>
              <input
                type="range"
                min={TOOLBAR_HEIGHT_RANGE.min}
                max={TOOLBAR_HEIGHT_RANGE.max}
                step={TOOLBAR_HEIGHT_RANGE.step}
                value={store.config.navToolbarHeight}
                oninput={(e) =>
                  store.updateConfig({
                    navToolbarHeight: Number(e.currentTarget.value),
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    navToolbarHeight: DEFAULT_CONFIG.navToolbarHeight,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupModules")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavExpandMode")}</div>
              <div class="nn-setting-desc">{store.t("settingNavExpandModeDesc")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.navExpandMode}
              onchange={(e) =>
                store.setNavExpandMode(e.currentTarget.value as "doubleClick" | "click")}
            >
              <option value="doubleClick">{store.t("navExpandDoubleClick")}</option>
              <option value="click">{store.t("navExpandClick")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowShortcuts")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showShortcutsSection}
              onchange={() => store.toggleViewOption("showShortcutsSection")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowShortcutAll")}</div>
            </div>
            <input type="checkbox" class="b3-switch" checked={store.config.showShortcutAll}
              onchange={() => store.toggleViewOption("showShortcutAll")} />
          </div>
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowShortcutPinned")}</div>
            </div>
            <input type="checkbox" class="b3-switch" checked={store.config.showShortcutPinned}
              onchange={() => store.toggleViewOption("showShortcutPinned")} />
          </div>
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowShortcutRecent")}</div>
            </div>
            <input type="checkbox" class="b3-switch" checked={store.config.showShortcutRecent}
              onchange={() => store.toggleViewOption("showShortcutRecent")} />
          </div>
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowShortcutFavorites")}</div>
            </div>
            <input type="checkbox" class="b3-switch" checked={store.config.showShortcutFavorites}
              onchange={() => store.toggleViewOption("showShortcutFavorites")} />
          </div>
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowNotebookSection")}</div>
            </div>
            <input type="checkbox" class="b3-switch" checked={store.config.showNotebookSection}
              onchange={() => store.toggleViewOption("showNotebookSection")} />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowTagsSection")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showTagsSection}
              onchange={() => store.toggleViewOption("showTagsSection")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowUntagged")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showUntagged}
              onchange={() => store.toggleViewOption("showUntagged")}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupNavAppearance")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingIndentGuides")}</div>
              <div class="nn-setting-desc">{store.t("settingIndentGuidesDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showIndentGuides}
              onchange={() => store.toggleViewOption("showIndentGuides")}
            />
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavIndent")}</div>
              <div class="nn-setting-desc">{store.t("settingNavIndentDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.navIndent}px</span>
              <input
                type="range"
                min="10"
                max="22"
                step="1"
                value={store.config.navIndent}
                oninput={(e) =>
                  store.updateConfig({ navIndent: Number(e.currentTarget.value) })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({ navIndent: DEFAULT_CONFIG.navIndent })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavItemHeight")}</div>
              <div class="nn-setting-desc">{store.t("settingNavItemHeightDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.navItemHeight}px</span>
              <input
                type="range"
                min={NAV_ITEM_HEIGHT_RANGE.min}
                max={NAV_ITEM_HEIGHT_RANGE.max}
                step={NAV_ITEM_HEIGHT_RANGE.step}
                value={store.config.navItemHeight}
                oninput={(e) =>
                  store.updateConfig({ navItemHeight: Number(e.currentTarget.value) })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({ navItemHeight: DEFAULT_CONFIG.navItemHeight })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-child">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavScaleText")}</div>
              <div class="nn-setting-desc">{store.t("settingNavScaleTextDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <input
                type="checkbox"
                class="b3-switch"
                checked={store.config.navItemHeightScaleText}
                onchange={() =>
                  store.updateConfig({
                    navItemHeightScaleText: !store.config.navItemHeightScaleText,
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    navItemHeightScaleText: DEFAULT_CONFIG.navItemHeightScaleText,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavFontSize")}</div>
              <div class="nn-setting-desc">{store.t("settingNavFontSizeDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.navFontSize}px</span>
              <input
                type="range"
                min="11"
                max="16"
                step="0.5"
                value={store.config.navFontSize}
                oninput={(e) =>
                  store.updateConfig({ navFontSize: Number(e.currentTarget.value) })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({ navFontSize: DEFAULT_CONFIG.navFontSize })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNavLineHeight")}</div>
              <div class="nn-setting-desc">{store.t("settingLineHeightDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.navLineHeight.toFixed(2)}</span>
              <input
                type="range"
                min="1.1"
                max="1.8"
                step="0.05"
                value={store.config.navLineHeight}
                oninput={(e) =>
                  store.updateConfig({ navLineHeight: Number(e.currentTarget.value) })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({ navLineHeight: DEFAULT_CONFIG.navLineHeight })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupTreeDisplay")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingRainbowMode")}</div>
              <div class="nn-setting-desc">{store.t("settingRainbowModeDesc")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.navRainbowMode}
              onchange={(e) =>
                store.setNavRainbowMode(e.currentTarget.value as "none" | "icon" | "bar")}
            >
              <option value="none">{store.t("rainbowNone")}</option>
              <option value="icon">{store.t("rainbowIcon")}</option>
              <option value="bar">{store.t("rainbowBar")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowNoteCount")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showNoteCount}
              onchange={() => store.toggleViewOption("showNoteCount")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingSeparateCounts")}</div>
              <div class="nn-setting-desc">{store.t("settingSeparateCountsDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.separateNoteCounts}
              onchange={() => store.toggleViewOption("separateNoteCounts")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowNotebookDocsInTree")}</div>
              <div class="nn-setting-desc">{store.t("settingShowNotebookDocsInTreeDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showNotebookDocsInTree}
              onchange={() => store.toggleViewOption("showNotebookDocsInTree")}
            />
          </div>
        </div>
      </div>

    {:else if activeTab === "list"}
      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupToolbar")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingToolbarButtons")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarButtonsDesc")}</div>
            </div>
            <div class="nn-toolbar-btn-editor">
              {#each LIST_TOOLBAR_OPTIONS as item (item.key)}
                {@const enabled = store.config.listToolbarButtons[item.key]}
                <button
                  type="button"
                  class="nn-toolbar-btn-chip"
                  class:is-active={enabled}
                  aria-pressed={enabled}
                  title={store.t(item.labelKey)}
                  aria-label={store.t(item.labelKey)}
                  onclick={() => store.toggleListToolbarButton(item.key)}
                >
                  <svg viewBox="0 0 16 16" width="15" height="15">
                    <path fill="currentColor" d={LIST_TOOLBAR_ICON_PATHS[item.key]} />
                  </svg>
                </button>
              {/each}
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingListToolbarIconSize")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarIconSizeDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.listToolbarIconSize}px</span>
              <input
                type="range"
                min={TOOLBAR_ICON_SIZE_RANGE.min}
                max={TOOLBAR_ICON_SIZE_RANGE.max}
                step={TOOLBAR_ICON_SIZE_RANGE.step}
                value={store.config.listToolbarIconSize}
                oninput={(e) =>
                  store.updateConfig({
                    listToolbarIconSize: Number(e.currentTarget.value),
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    listToolbarIconSize: DEFAULT_CONFIG.listToolbarIconSize,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingListToolbarIconGap")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarIconGapDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.listToolbarIconGap}px</span>
              <input
                type="range"
                min={TOOLBAR_ICON_GAP_RANGE.min}
                max={TOOLBAR_ICON_GAP_RANGE.max}
                step={TOOLBAR_ICON_GAP_RANGE.step}
                value={store.config.listToolbarIconGap}
                oninput={(e) =>
                  store.updateConfig({
                    listToolbarIconGap: Number(e.currentTarget.value),
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    listToolbarIconGap: DEFAULT_CONFIG.listToolbarIconGap,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingListToolbarHeight")}</div>
              <div class="nn-setting-desc">{store.t("settingToolbarHeightDesc")}</div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.listToolbarHeight === 0 ? store.t("settingToolbarHeightAuto") : store.config.listToolbarHeight + "px"}</span>
              <input
                type="range"
                min={TOOLBAR_HEIGHT_RANGE.min}
                max={TOOLBAR_HEIGHT_RANGE.max}
                step={TOOLBAR_HEIGHT_RANGE.step}
                value={store.config.listToolbarHeight}
                oninput={(e) =>
                  store.updateConfig({
                    listToolbarHeight: Number(e.currentTarget.value),
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    listToolbarHeight: DEFAULT_CONFIG.listToolbarHeight,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("toggleSearch")}</div>
              <div class="nn-setting-desc">{store.t("settingShowSearchBarDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showSearchBar}
              onchange={() => store.toggleSearchBar()}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupTypography")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">
                {store.t("settingListFontSize")} ({store.config.listFontSize}px)
              </div>
            </div>
            <input
              type="range"
              min="11"
              max="16"
              step="0.5"
              value={store.config.listFontSize}
              oninput={(e) =>
                store.updateConfig({ listFontSize: Number(e.currentTarget.value) })}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">
                {store.t("settingListIndent")} ({store.config.listIndent}px)
              </div>
              <div class="nn-setting-desc">{store.t("settingListIndentDesc")}</div>
            </div>
            <input
              type="range"
              min="0"
              max="32"
              step="2"
              value={store.config.listIndent}
              oninput={(e) =>
                store.updateConfig({ listIndent: Number(e.currentTarget.value) })}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingListIndentGuides")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.listShowIndentGuides}
              onchange={() => store.toggleViewOption("listShowIndentGuides")}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupListView")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingListMode")}</div>
              <div class="nn-setting-desc">{store.t("settingListModeDesc")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.listMode}
              onchange={(e) =>
                store.setListMode(e.currentTarget.value as "standard" | "compact")}
            >
              <option value="compact">{store.t("listModeCompact")}</option>
              <option value="standard">{store.t("listModeStandard")}</option>
            </select>
          </div>

          <div
            class="nn-setting-row is-child is-stack-mobile"
            class:is-inactive={store.config.listMode !== "compact"}
          >
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingCompactItemHeight")}</div>
              <div class="nn-setting-desc">
                {store.config.listMode === "compact"
                  ? store.t("settingCompactItemHeightDesc")
                  : store.t("settingCompactOnlyHint")}
              </div>
            </div>
            <div class="nn-setting-control-row">
              <span class="nn-setting-value">{store.config.compactItemHeight}px</span>
              <input
                type="range"
                min={COMPACT_ITEM_HEIGHT_RANGE.min}
                max={COMPACT_ITEM_HEIGHT_RANGE.max}
                step={COMPACT_ITEM_HEIGHT_RANGE.step}
                value={store.config.compactItemHeight}
                oninput={(e) =>
                  store.updateConfig({ compactItemHeight: Number(e.currentTarget.value) })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({ compactItemHeight: DEFAULT_CONFIG.compactItemHeight })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>

          <div
            class="nn-setting-row is-child"
            class:is-inactive={store.config.listMode !== "compact"}
          >
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingCompactScaleText")}</div>
              <div class="nn-setting-desc">
                {store.config.listMode === "compact"
                  ? store.t("settingCompactScaleTextDesc")
                  : store.t("settingCompactOnlyHint")}
              </div>
            </div>
            <div class="nn-setting-control-row">
              <input
                type="checkbox"
                class="b3-switch"
                checked={store.config.compactItemHeightScaleText}
                onchange={() =>
                  store.updateConfig({
                    compactItemHeightScaleText: !store.config.compactItemHeightScaleText,
                  })}
              />
              <button
                type="button"
                class="nn-setting-reset-btn"
                title={store.t("settingResetToDefault")}
                aria-label={store.t("settingResetToDefault")}
                onclick={() =>
                  store.updateConfig({
                    compactItemHeightScaleText: DEFAULT_CONFIG.compactItemHeightScaleText,
                  })}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3.2v2.2h2.2" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupGrouping")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingNoteGrouping")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.noteGrouping}
              onchange={(e) =>
                store.setNoteGrouping(e.currentTarget.value as "folder" | "date" | "none")}
            >
              <option value="folder">{store.t("groupingFolder")}</option>
              <option value="date">{store.t("groupingDate")}</option>
              <option value="none">{store.t("groupingNone")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingStickyHeaders")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.stickyGroupHeaders}
              onchange={() => store.toggleViewOption("stickyGroupHeaders")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("showFolderNoteBanner")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showFolderNoteBanner}
              onchange={() => store.toggleViewOption("showFolderNoteBanner")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingTaskProgress")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showTaskProgress}
              onchange={() => store.toggleViewOption("showTaskProgress")}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupCardContent")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingTitleRows")}</div>
            </div>
            <select
              class="b3-select"
              value={String(store.config.fileNameRows)}
              onchange={(e) =>
                store.updateConfig({ fileNameRows: Number(e.currentTarget.value) as 1 | 2 | 3 })}
            >
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("textCountLabel")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.textCountDisplay}
              onchange={(e) =>
                store.setTextCountDisplay(e.currentTarget.value as "none" | "chars" | "words")}
            >
              <option value="none">{store.t("textCountNone")}</option>
              <option value="chars">{store.t("textCountChars")}</option>
              <option value="words">{store.t("textCountWords")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("showPreview")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showPreview}
              onchange={() => store.toggleViewOption("showPreview")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingPreviewRows")}</div>
            </div>
            <select
              class="b3-select"
              value={String(store.config.previewRows)}
              onchange={(e) =>
                store.updateConfig({ previewRows: Number(e.currentTarget.value) as 1 | 2 | 3 })}
            >
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingSkipHeadings")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.skipHeadingsInPreview}
              onchange={() => store.toggleViewOption("skipHeadingsInPreview")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingSkipCodeBlocks")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.skipCodeBlocksInPreview}
              onchange={() => store.toggleViewOption("skipCodeBlocksInPreview")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowFeatureImage")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showFeatureImage}
              onchange={() => store.toggleViewOption("showFeatureImage")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingFeatureImageSize")}</div>
            </div>
            <select
              class="b3-select"
              value={String(store.config.featureImageSize)}
              onchange={(e) =>
                store.setFeatureImageSize(Number(e.currentTarget.value) as 48 | 64 | 80)}
            >
              <option value="48">48px</option>
              <option value="64">64px</option>
              <option value="80">80px</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("showDate")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showDate}
              onchange={() => store.toggleViewOption("showDate")}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("showTags")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showTags}
              onchange={() => store.toggleViewOption("showTags")}
            />
          </div>
        </div>
      </div>

    {:else if activeTab === "appearance"}
      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupIcons")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingIconEffect")}</div>
              <div class="nn-setting-desc">{store.t(iconEffectDescKey)}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.iconEffect}
              onchange={(e) =>
                store.updateConfig({ iconEffect: e.currentTarget.value as IconEffect })}
            >
              {#each ICON_EFFECT_OPTIONS as option (option.value)}
                <option value={option.value}>{store.t(option.labelKey)}</option>
              {/each}
            </select>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingRootFolderIconStyle")}</div>
              <div class="nn-setting-desc">{store.t(rootStyleDescKey)}</div>
            </div>
            <div class="nn-icon-style-row">
              {#each UNIFORM_FOLDER_ICON_STYLES as option (option.value)}
                <button
                  type="button"
                  class="nn-icon-style-btn"
                  class:is-selected={store.config.rootFolderIconStyle === option.value}
                  title={store.t(option.labelKey)}
                  aria-label={store.t(option.labelKey)}
                  aria-pressed={store.config.rootFolderIconStyle === option.value}
                  onclick={() =>
                    store.updateConfig({ rootFolderIconStyle: option.value })}
                >
                  <FolderIconGlyph style={option} size={16} />
                </button>
              {/each}
            </div>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t(folderStyleTitleKey)}</div>
              <div class="nn-setting-desc">{store.t(folderStyleDescKey)}</div>
            </div>
            <div class="nn-icon-style-row">
              {#each UNIFORM_FOLDER_ICON_STYLES as option (option.value)}
                <button
                  type="button"
                  class="nn-icon-style-btn"
                  class:is-selected={store.config.uniformFolderIconStyle === option.value}
                  title={store.t(option.labelKey)}
                  aria-label={store.t(option.labelKey)}
                  aria-pressed={store.config.uniformFolderIconStyle === option.value}
                  onclick={() =>
                    store.updateConfig({ uniformFolderIconStyle: option.value })}
                >
                  <FolderIconGlyph style={option} size={16} />
                </button>
              {/each}
            </div>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingShowDocIcons")}</div>
              <div class="nn-setting-desc">{store.t("settingShowDocIconsDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showDocIcons}
              onchange={() =>
                store.updateConfig({ showDocIcons: !store.config.showDocIcons })}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupInterface")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingDesktopBg")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.desktopBackground}
              onchange={(e) =>
                store.setDesktopBackground(e.currentTarget.value as "separate" | "unified")}
            >
              <option value="separate">{store.t("bgSeparate")}</option>
              <option value="unified">{store.t("bgUnified")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">
                {store.t("settingUiScale")} ({store.config.uiScale}%)
              </div>
            </div>
            <input
              type="range"
              min="90"
              max="110"
              step="5"
              value={store.config.uiScale}
              oninput={(e) => store.updateConfig({ uiScale: Number(e.currentTarget.value) })}
            />
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingAccentColor")}</div>
            </div>
            <div class="nn-swatch-row">
              <button
                type="button"
                class="nn-swatch-theme-btn"
                class:is-selected={!store.config.accentColor}
                onclick={() => store.updateConfig({ accentColor: "" })}
              >
                {store.t("settingAccentTheme")}
              </button>
              {#each FOLDER_COLOR_SWATCHES as sw (sw.hex)}
                <button
                  type="button"
                  class="nn-swatch-dot"
                  class:is-selected={store.config.accentColor === sw.hex}
                  style="background: {sw.hex}"
                  title={sw.name}
                  aria-label={sw.name}
                  onclick={() => store.updateConfig({ accentColor: sw.hex })}
                ></button>
              {/each}
            </div>
          </div>
        </div>
      </div>
    {:else if activeTab === "calendarTools"}
      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupCalendar")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("toggleCalendar")}</div>
              <div class="nn-setting-desc">{store.t("settingShowCalendarDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.showCalendar}
              onchange={() => store.toggleCalendar()}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingCalendarViewMode")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.calendarViewMode}
              onchange={(e) =>
                store.updateConfig({
                  calendarViewMode: e.currentTarget.value as "week" | "month",
                })}
            >
              <option value="week">{store.t("calendarViewWeek")}</option>
              <option value="month">{store.t("calendarViewMonth")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingCalendarPosition")}</div>
            </div>
            <select
              class="b3-select"
              value={store.config.calendarPosition}
              onchange={(e) =>
                store.updateConfig({
                  calendarPosition: e.currentTarget.value as "top" | "bottom",
                })}
            >
              <option value="top">{store.t("calendarPositionTop")}</option>
              <option value="bottom">{store.t("calendarPositionBottom")}</option>
            </select>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingCalendarShowWeekNumber")}</div>
              <div class="nn-setting-desc">{store.t("settingCalendarShowWeekNumberDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.calendarShowWeekNumber}
              onchange={(e) =>
                store.updateConfig({ calendarShowWeekNumber: e.currentTarget.checked })}
            />
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingCalendarShowQuarterNumber")}</div>
              <div class="nn-setting-desc">{store.t("settingCalendarShowQuarterNumberDesc")}</div>
            </div>
            <input
              type="checkbox"
              class="b3-switch"
              checked={store.config.calendarShowQuarterNumber}
              onchange={(e) =>
                store.updateConfig({ calendarShowQuarterNumber: e.currentTarget.checked })}
            />
          </div>
        </div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupTools")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("settingQuickTools")}</div>
              <div class="nn-setting-desc">{store.t("settingQuickToolsDesc")}</div>
            </div>
            <div class="nn-tool-btn-row">
              <button
                type="button"
                class="nn-tool-btn"
                onclick={() => store.revealCurrentActiveDoc()}
              >
                {store.t("revealActiveDoc")}
              </button>
              <button
                type="button"
                class="nn-tool-btn"
                onclick={() => void store.refresh(false)}
              >
                {store.t("refresh")}
              </button>
              <button
                type="button"
                class="nn-tool-btn"
                onclick={() => promptRebuildIndex(store)}
              >
                {store.t("rebuildIndex")}
              </button>
            </div>
          </div>
        </div>
      </div>
    {:else if activeTab === "about"}
      <div class="nn-about-hero">
        <div class="nn-about-title">
          {pluginMeta.displayName.default}（{pluginMeta.displayName.zh_CN}）
        </div>
        <div class="nn-about-desc">{store.t("aboutPluginDesc")}</div>
      </div>

      <div class="nn-setting-group">
        <div class="nn-setting-group-title">{store.t("settingsGroupPluginInfo")}</div>
        <div class="nn-setting-group-card">
          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("aboutVersion")}</div>
            </div>
            <span class="nn-about-value">v{pluginMeta.version}</span>
          </div>

          <div class="nn-setting-row">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("aboutAuthor")}</div>
            </div>
            <span class="nn-about-value">{pluginMeta.author}</span>
          </div>

          <div class="nn-setting-row is-stack-mobile">
            <div class="nn-setting-info">
              <div class="nn-setting-title">{store.t("aboutRepo")}</div>
            </div>
            <a
              class="nn-about-link nn-about-repo-link"
              href={pluginMeta.url}
              target="_blank"
              rel="noreferrer noopener"
              title={pluginMeta.url}
            >
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <path fill="currentColor" d={GITHUB_ICON_PATH} />
              </svg>
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </div>
    {/if}
  </div>
</div>

<div class="nn-settings-footer">
  <div class="nn-settings-footer-status">
    {#if store.hasPendingSettingsChanges}
      <span>{store.t("settingsUnsavedChanges")}</span>
    {/if}
  </div>
  <div class="nn-settings-footer-actions">
    <button
      type="button"
      class="b3-button b3-button--cancel"
      onclick={() => onCancel?.()}
    >
      {store.t("cancel")}
    </button>
    <button
      type="button"
      class="b3-button b3-button--text"
      onclick={() => onConfirm?.()}
    >
      {store.t("confirm")}
    </button>
  </div>
</div>
</div>
