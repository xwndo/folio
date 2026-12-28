<script lang="ts">
  import { tick } from "svelte";
  import FolderTreeItem from "./FolderTreeItem.svelte";
  import IconEffect from "./IconEffect.svelte";
  import MiniCalendar from "./MiniCalendar.svelte";
  import TagTreeItem from "./TagTreeItem.svelte";
  import {
    openDocContextMenu,
    openFolderNodeContextMenu,
    openNavMoreMenu,
    promptCreateFolder,
    scrollChildIntoView,
  } from "../core/actions";
  import { RAINBOW_PALETTE } from "../core/mapper";
  import { FOLIO_ICON_PATH, NAV_TOOLBAR_ICON_PATHS } from "../core/toolbarIcons";
  import type { NavigatorStore } from "../core/store.svelte";

  interface Props {
    store: NavigatorStore;
  }

  let { store }: Props = $props();

  let tagsSectionCollapsed = $state(false);
  let favoritesCollapsed = $state(false);
  let navScrollEl: HTMLDivElement | undefined = $state();

  $effect(() => {
    const req = store.revealPulse;
    if (!req || !navScrollEl) return;
    void tick().then(() => {
      const activeTreeRow = (navScrollEl?.querySelector(
        ".nn-tree-branch .nn-tree-doc-row.is-selected"
      ) ??
        navScrollEl?.querySelector(
          ".nn-tree-branch .nn-tree-row.is-selected"
        )) as HTMLElement | null;
      scrollChildIntoView(navScrollEl, activeTreeRow, {
        onlyIfOutOfView: true,
        behavior: "auto",
      });
    });
  });
</script>

<aside class="nn-nav-pane" aria-label={store.t("pluginTitle")}>
  <header class="nn-pane-header nn-nav-toolbar">
    {#if !(store.isMobile && store.isCompactMode) && store.config.navToolbarButtons.dualPane}
      <button
        type="button"
        class="nn-icon-btn"
        class:is-toggled={!store.config.dualPane}
        title={store.config.dualPane
          ? store.t("switchToSinglePane")
          : store.t("switchToDualPane")}
        aria-label={store.config.dualPane
          ? store.t("switchToSinglePane")
          : store.t("switchToDualPane")}
        onclick={() => store.toggleDualPane()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS.dualPane} />
        </svg>
      </button>
    {/if}

    <div class="nn-header-actions">
      {#if store.config.navToolbarButtons.reveal}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("revealActiveDoc")}
          aria-label={store.t("revealActiveDoc")}
          onclick={() => store.revealCurrentActiveDoc()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS.reveal} />
          </svg>
        </button>
      {/if}

      {#if store.config.navToolbarButtons.expandCollapse}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.hasExpandedTreeNodes() ? store.t("collapseAll") : store.t("expandAll")}
          aria-label={store.t("collapseAll")}
          onclick={() => store.toggleExpandCollapseAll()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS.expandCollapse} />
          </svg>
        </button>
      {/if}

      {#if store.config.navToolbarButtons.hiddenItems}
        <button
          type="button"
          class="nn-icon-btn"
          class:is-toggled={store.config.showHiddenItems}
          title={store.t("toggleHiddenItems")}
          aria-label={store.t("toggleHiddenItems")}
          onclick={() => store.toggleShowHiddenItems()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS.hiddenItems} />
          </svg>
        </button>
      {/if}

      {#if store.config.navToolbarButtons.calendar}
        <button
          type="button"
          class="nn-icon-btn"
          class:is-toggled={store.config.showCalendar}
          title={store.t("toggleCalendar")}
          aria-label={store.t("toggleCalendar")}
          onclick={() => store.toggleCalendar()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS.calendar} />
          </svg>
        </button>
      {/if}

      {#if store.config.navToolbarButtons.newFolder}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("newFolderBtn")}
          aria-label={store.t("newFolderBtn")}
          onclick={() => promptCreateFolder(store)}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS.newFolder} />
          </svg>
        </button>
      {/if}

      {#if store.config.navToolbarButtons.refresh}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("refresh")}
          aria-label={store.t("refresh")}
          onclick={() => void store.refresh(false)}
        >
          <svg class:nn-spin={store.loading} viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={NAV_TOOLBAR_ICON_PATHS.refresh} />
          </svg>
        </button>
      {/if}

      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("moreActions")}
        aria-label={store.t("moreActions")}
        onclick={(e) => openNavMoreMenu(store, e.currentTarget, e)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M8 3.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Z" />
        </svg>
      </button>

      {#if store.isSinglePaneActive}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("forwardToNotes")}
          aria-label={store.t("forwardToNotes")}
          onclick={() => (store.mobileView = "list")}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" />
          </svg>
        </button>
      {/if}
    </div>
  </header>

  {#if store.config.showCalendar && store.config.calendarPosition === "top"}
    <div class="nn-calendar-dock is-top">
      <MiniCalendar {store} />
    </div>
  {/if}

  <div class="nn-nav-scroll" bind:this={navScrollEl}>
    {#if store.error}
      <div class="nn-nav-status is-error">
        <span>{store.error}</span>
        <button type="button" class="nn-nav-status-btn" onclick={() => void store.refresh(false)}>
          {store.t("refresh")}
        </button>
      </div>
    {:else if store.loading && store.docs.length === 0}
      <div class="nn-nav-status">
        <div class="nn-nav-status-text">
          <span>{store.t("loading")}</span>
          {#if store.loadingDetail}
            <span class="nn-nav-status-detail">{store.loadingDetail}</span>
          {/if}
        </div>
        <button type="button" class="nn-nav-status-btn" onclick={() => void store.refresh(false)}>
          {store.t("refresh")}
        </button>
      </div>
    {/if}
    {#if store.config.showShortcutsSection}
      <section class="nn-nav-section">
        <div class="nn-section-label">{store.t("shortcuts")}</div>

        {#if store.config.showShortcutAll}
        <div
          class="nn-tree-row nn-shortcut-row"
          class:is-selected={store.selection.kind === "all"}
          role="button"
          tabindex="0"
          onclick={() => store.selectTarget({ kind: "all" })}
          onkeydown={(e) => e.key === "Enter" && store.selectTarget({ kind: "all" })}
        >
          <span class="nn-node-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14">
              <path fill="currentColor" d="M2.5 3A1.5 1.5 0 0 0 1 4.5v7A1.5 1.5 0 0 0 2.5 13h11a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 13.5 3h-11ZM4 5.5h8v1.25H4V5.5Zm0 2.75h8V9.5H4V8.25Zm0 2.75h5v1.25H4V11Z" />
            </svg>
          </span>
          <span class="nn-node-label">{store.t("allNotes")}</span>
          {#if store.config.showNoteCount}
            <span class="nn-count-badge">{store.totalDocCount}</span>
          {/if}
        </div>
        {/if}

        {#if store.config.showShortcutPinned}
        <div
          class="nn-tree-row nn-shortcut-row"
          class:is-selected={store.selection.kind === "pinned"}
          role="button"
          tabindex="0"
          onclick={() => store.selectTarget({ kind: "pinned" })}
          onkeydown={(e) => e.key === "Enter" && store.selectTarget({ kind: "pinned" })}
        >
          <span class="nn-node-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14">
              <path fill="currentColor" d="M9.828 1.672a.75.75 0 0 1 1.06 0l3.44 3.44a.75.75 0 0 1-.275 1.233l-2.646.882-.74 2.957a.75.75 0 0 1-1.258.348L7.28 8.404l-3.75 3.75a.75.75 0 0 1-1.06-1.06l3.75-3.75-2.128-2.129a.75.75 0 0 1 .348-1.258l2.957-.74.882-2.646a.75.75 0 0 1 1.233-.275l.316.376Z" />
            </svg>
          </span>
          <span class="nn-node-label">{store.t("pinnedNotes")}</span>
          {#if store.config.showNoteCount && store.pinnedCount > 0}
            <span class="nn-count-badge">{store.pinnedCount}</span>
          {/if}
        </div>
        {/if}

        {#if store.config.showShortcutRecent}
        <div
          class="nn-tree-row nn-shortcut-row"
          class:is-selected={store.selection.kind === "recent"}
          role="button"
          tabindex="0"
          onclick={() => store.selectTarget({ kind: "recent" })}
          onkeydown={(e) => e.key === "Enter" && store.selectTarget({ kind: "recent" })}
        >
          <span class="nn-node-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14">
              <path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8.75-3.25a.75.75 0 0 0-1.5 0v3.5c0 .2.08.39.22.53l2.25 2.25a.75.75 0 1 0 1.06-1.06L8.75 7.94V4.75Z" />
            </svg>
          </span>
          <span class="nn-node-label">{store.t("recentNotes")}</span>
        </div>
        {/if}

        {#if store.config.showShortcutFavorites}
        <div
          class="nn-tree-row nn-shortcut-row"
          class:is-selected={store.selection.kind === "favorites"}
          role="button"
          tabindex="0"
          onclick={() => {
            store.selectTarget({ kind: "favorites" });
            if (store.config.navExpandMode === "click" && store.favoriteItems.length > 0) {
              if (store.isSinglePaneActive) {
                favoritesCollapsed = false;
              } else {
                favoritesCollapsed = !favoritesCollapsed;
              }
            }
          }}
          ondblclick={() => {
            if (store.config.navExpandMode === "doubleClick" && store.favoriteItems.length > 0) {
              favoritesCollapsed = !favoritesCollapsed;
            }
          }}
          onkeydown={(e) => e.key === "Enter" && store.selectTarget({ kind: "favorites" })}
        >
          <span class="nn-node-icon nn-favorite-star" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14">
              <path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z" />
            </svg>
          </span>
          <span class="nn-node-label">{store.t("favorites")}</span>
          {#if store.config.showNoteCount && store.favoriteCount > 0}
            <span class="nn-count-badge">{store.favoriteCount}</span>
          {/if}
        </div>

        {#if store.favoriteItems.length > 0 && !favoritesCollapsed}
          <div class="nn-favorite-list" role="group" aria-label={store.t("favorites")}>
            {#each store.favoriteItems as fav (fav.id)}
              <div
                class="nn-tree-row nn-favorite-subrow"
                class:is-selected={(fav.kind === "notebook" && store.selection.kind === "notebook" && store.selection.notebookId === fav.node.notebookId) || (fav.kind === "folder" && store.selection.kind === "folder" && store.selection.docId === fav.node.docId) || (fav.kind === "doc" && store.selection.kind === "doc" && store.selection.docId === fav.doc.id)}
                role="button"
                tabindex="0"
                onclick={() => {
                  if (fav.kind === "notebook") {
                    store.expandNode(fav.node.nodeId);
                    store.selectTarget({ kind: "notebook", notebookId: fav.node.notebookId });
                  } else if (fav.kind === "folder" && fav.node.docId) {
                    store.expandNode(`nb:${fav.node.notebookId}`);
                    store.selectTarget({
                      kind: "folder",
                      notebookId: fav.node.notebookId,
                      docId: fav.node.docId,
                      path: fav.node.path,
                    });
                  } else if (fav.kind === "doc") {
                    store.selectTarget({
                      kind: "doc",
                      notebookId: fav.doc.notebookId,
                      docId: fav.doc.id,
                      path: fav.doc.path,
                    });
                    store.openDoc(fav.doc.id, false);
                  }
                }}
                oncontextmenu={(e) => {
                  if (fav.kind === "doc") {
                    openDocContextMenu(store, fav.doc, e);
                  } else {
                    openFolderNodeContextMenu(store, fav.node, e);
                  }
                }}
                onkeydown={(e) => {
                  if (e.key !== "Enter") return;
                  if (fav.kind === "notebook") {
                    store.selectTarget({ kind: "notebook", notebookId: fav.node.notebookId });
                  } else if (fav.kind === "folder" && fav.node.docId) {
                    store.selectTarget({
                      kind: "folder",
                      notebookId: fav.node.notebookId,
                      docId: fav.node.docId,
                      path: fav.node.path,
                    });
                  } else if (fav.kind === "doc") {
                    store.selectTarget({
                      kind: "doc",
                      notebookId: fav.doc.notebookId,
                      docId: fav.doc.id,
                      path: fav.doc.path,
                    });
                    store.openDoc(fav.doc.id, false);
                  }
                }}
              >
                <span class="nn-node-icon" aria-hidden="true">
                  <IconEffect
                    {store}
                    applyEffect={fav.kind !== "doc"}
                    isRoot={fav.kind === "notebook"}
                    size={13}
                  >
                  {#if fav.kind === "doc"}
                  {#if fav.doc.icon.type === "emoji"}
                    <span class="nn-emoji-icon">{fav.doc.icon.value}</span>
                  {:else if fav.doc.icon.type === "image"}
                    <img class="nn-emoji-icon nn-doc-icon-img" src={fav.doc.icon.value} alt="" />
                  {:else}
                    <svg viewBox="0 0 16 16" width="13" height="13">
                        <path fill="currentColor" d="M3.5 1.5A1.5 1.5 0 0 0 2 3v10a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 14 13V5.621a1.5 1.5 0 0 0-.44-1.06l-2.121-2.122A1.5 1.5 0 0 0 10.379 2H3.5v-.5Zm0 1.5h6v2.5A1.5 1.5 0 0 0 11 7h1.5v6h-9V3Z" />
                      </svg>
                    {/if}
                  {:else if fav.node.icon.type === "emoji"}
                    <span class="nn-emoji-icon">{fav.node.icon.value}</span>
                  {:else if fav.node.icon.type === "image"}
                    <img class="nn-emoji-icon nn-doc-icon-img" src={fav.node.icon.value} alt="" />
                  {:else if fav.kind === "notebook"}
                    <svg viewBox="0 0 16 16" width="13" height="13">
                      <path fill="currentColor" d="M3.5 2A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 12.5 2h-9ZM5 3.5h7.5v9H5v-9Zm-1.5 0H4v9h-.5a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5Z" />
                    </svg>
                  {:else}
                    <svg viewBox="0 0 16 16" width="13" height="13">
                      <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
                    </svg>
                  {/if}
                  </IconEffect>
                </span>
                <span class="nn-node-label" title={fav.name}>
                  {fav.name || store.t("untitledNote")}
                </span>
                {#if store.isMobile}
                  <button
                    type="button"
                    class="nn-mobile-more-btn"
                    title={store.t("moreActions")}
                    aria-label={store.t("moreActions")}
                    onclick={(e) => {
                      if (fav.kind === "doc") {
                        openDocContextMenu(store, fav.doc, e);
                      } else {
                        openFolderNodeContextMenu(store, fav.node, e);
                      }
                    }}
                  >
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path fill="currentColor" d="M8 3.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Z" />
                    </svg>
                  </button>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
        {/if}
      </section>
    {/if}

    {#if store.config.showNotebookSection}
    <section class="nn-nav-section">
      <div
        role="button"
        tabindex="0"
        class="nn-tree-row nn-workspace-row"
        class:is-selected={store.selection.kind === "workspace"}
        style="padding-left: {store.isMobile ? 2 : 4}px"
        aria-pressed={store.selection.kind === "workspace"}
        aria-expanded={!store.workspaceCollapsed}
        onclick={() => {
          store.selectTarget({ kind: "workspace" });
          if (store.config.navExpandMode === "click") {
            if (store.isSinglePaneActive) {
              store.workspaceCollapsed = false;
            } else {
              store.toggleWorkspaceCollapsed();
            }
          }
        }}
        ondblclick={() => {
          if (store.config.navExpandMode === "doubleClick") {
            store.toggleWorkspaceCollapsed();
          }
        }}
        onkeydown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            store.selectTarget({ kind: "workspace" });
          }
        }}
      >
        <button
          type="button"
          class="nn-chevron-btn"
          aria-label="Toggle"
          onclick={(e) => {
            e.stopPropagation();
            store.toggleWorkspaceCollapsed();
          }}
        >
          <svg
            class="nn-chevron-svg"
            class:is-collapsed={store.workspaceCollapsed}
            viewBox="0 0 16 16"
            width="18"
            height="18"
          >
            <path
              d="M4.5 6.25 L8 9.75 L11.5 6.25"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <span class="nn-node-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path style="fill:none" fill="none" d={FOLIO_ICON_PATH} />
          </svg>
        </span>
        <span class="nn-node-label nn-workspace-title" title={store.workspaceName}>
          {store.workspaceName}
        </span>
        {#if store.config.showNoteCount}
          <span class="nn-count-badge">{store.totalDocCount}</span>
        {/if}
      </div>

      {#if !store.workspaceCollapsed}
        <div
          class="nn-tree-children"
          class:has-guides={store.config.showIndentGuides}
          style="--nn-guide-x: 22px"
          role="tree"
          aria-label={store.workspaceName}
        >
          {#if store.treeData.notebookNodes.length === 0}
            <div class="nn-empty-hint">{store.t("noOpenNotebooks")}</div>
          {:else}
            {#each store.treeData.notebookNodes as nbNode, idx (nbNode.nodeId)}
              <FolderTreeItem
                {store}
                node={nbNode}
                depth={1}
                rainbowColor={store.config.navRainbowMode !== "none"
                  ? RAINBOW_PALETTE[idx % RAINBOW_PALETTE.length]
                  : ""}
              />
            {/each}
          {/if}
        </div>
      {/if}
    </section>
    {/if}

    {#if store.config.showTagsSection}
      <section class="nn-nav-section">
        <button
          type="button"
          class="nn-section-toggle"
          onclick={() => (tagsSectionCollapsed = !tagsSectionCollapsed)}
        >
          <span class="nn-section-label">{store.t("tags")}</span>
          <svg class="nn-chevron-svg" class:is-collapsed={tagsSectionCollapsed} viewBox="0 0 16 16" width="18" height="18">
            <path d="M4.5 6.25 L8 9.75 L11.5 6.25" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>

        {#if !tagsSectionCollapsed}
          <div role="tree" aria-label={store.t("tags")}>
            {#if store.config.showUntagged}
              <div
                class="nn-tree-row nn-shortcut-row"
                class:is-selected={store.selection.kind === "untagged"}
                role="treeitem"
                aria-selected={store.selection.kind === "untagged"}
                tabindex="0"
                onclick={() => store.selectTarget({ kind: "untagged" })}
                onkeydown={(e) =>
                  e.key === "Enter" && store.selectTarget({ kind: "untagged" })}
              >
                <span class="nn-node-icon nn-tag-hash" aria-hidden="true">#</span>
                <span class="nn-node-label">{store.t("untagged")}</span>
                {#if store.config.showNoteCount && store.untaggedCount > 0}
                  <span class="nn-count-badge">{store.untaggedCount}</span>
                {/if}
              </div>
            {/if}

            {#if store.tagTree.length === 0 && !store.config.showUntagged}
              <div class="nn-empty-hint">{store.t("noTags")}</div>
            {:else}
              {#each store.tagTree as tagNode (tagNode.fullPath)}
                <TagTreeItem {store} {tagNode} depth={0} />
              {/each}
            {/if}
          </div>
        {/if}
      </section>
    {/if}

  </div>

  {#if store.config.showCalendar && store.config.calendarPosition === "bottom"}
    <div class="nn-calendar-dock is-bottom">
      <MiniCalendar {store} />
    </div>
  {/if}
</aside>
