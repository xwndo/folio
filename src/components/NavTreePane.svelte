<script lang="ts">
  import FolderTreeItem from "./FolderTreeItem.svelte";
  import MiniCalendar from "./MiniCalendar.svelte";
  import TagTreeItem from "./TagTreeItem.svelte";
  import { openNavMoreMenu, promptCreateFolder } from "../core/actions";
  import { RAINBOW_PALETTE } from "../core/mapper";
  import type { NavigatorStore } from "../core/store.svelte";

  interface Props {
    store: NavigatorStore;
  }

  let { store }: Props = $props();

  let tagsSectionCollapsed = $state(false);
</script>

<aside class="nn-nav-pane" aria-label={store.t("pluginTitle")}>
  <header class="nn-pane-header nn-nav-toolbar">
    {#if !(store.isMobile && store.isCompactMode)}
      <button
        type="button"
        class="nn-icon-btn"
        class:is-toggled={!store.config.dualPane}
        title={store.t("toggleDualPane")}
        aria-label={store.t("toggleDualPane")}
        onclick={() => store.toggleDualPane()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M2 3.5A1.5 1.5 0 0 1 3.5 2h9A1.5 1.5 0 0 1 14 3.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12.5v-9Zm1.5 0v9h3v-9h-3Zm4.5 0v9h4.5v-9H8Z" />
        </svg>
      </button>
    {:else}
      <span aria-hidden="true"></span>
    {/if}

    <div class="nn-header-actions">
      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("revealActiveDoc")}
        aria-label={store.t("revealActiveDoc")}
        onclick={() => store.revealCurrentActiveDoc()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M8 1a.75.75 0 0 1 .75.75v1.04a5.26 5.26 0 0 1 4.46 4.46h1.04a.75.75 0 0 1 0 1.5h-1.04a5.26 5.26 0 0 1-4.46 4.46v1.04a.75.75 0 0 1-1.5 0v-1.04a5.26 5.26 0 0 1-4.46-4.46H1.75a.75.75 0 0 1 0-1.5h1.04A5.26 5.26 0 0 1 7.25 2.79V1.75A.75.75 0 0 1 8 1Zm0 3.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Zm0 2.25a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" />
        </svg>
      </button>

      <button
        type="button"
        class="nn-icon-btn"
        title={store.hasExpandedTreeNodes() ? store.t("collapseAll") : store.t("expandAll")}
        aria-label={store.t("collapseAll")}
        onclick={() => store.toggleExpandCollapseAll()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M4.47 2.22a.75.75 0 0 1 1.06 0L8 4.69l2.47-2.47a.75.75 0 1 1 1.06 1.06l-3 3a.75.75 0 0 1-1.06 0l-3-3a.75.75 0 0 1 0-1.06Zm0 11.56a.75.75 0 0 0 1.06 0L8 11.31l2.47 2.47a.75.75 0 1 0 1.06-1.06l-3-3a.75.75 0 0 0-1.06 0l-3 3a.75.75 0 0 0 0 1.06Z" />
        </svg>
      </button>

      <button
        type="button"
        class="nn-icon-btn"
        class:is-toggled={store.config.showHiddenItems}
        title={store.t("toggleHiddenItems")}
        aria-label={store.t("toggleHiddenItems")}
        onclick={() => store.toggleShowHiddenItems()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M8 3C4.37 3 1.53 5.29.45 7.59a.94.94 0 0 0 0 .82C1.53 10.71 4.37 13 8 13s6.47-2.29 7.55-4.59a.94.94 0 0 0 0-.82C14.47 5.29 11.63 3 8 3Zm0 8.5c-2.83 0-5.16-1.74-6.06-3.5C2.84 6.24 5.17 4.5 8 4.5s5.16 1.74 6.06 3.5C13.16 9.76 10.83 11.5 8 11.5Zm0-5.75A2.25 2.25 0 1 0 8 10.25a2.25 2.25 0 0 0 0-4.5Z" />
        </svg>
      </button>

      <button
        type="button"
        class="nn-icon-btn"
        class:is-toggled={store.config.showCalendar}
        title={store.t("toggleCalendar")}
        aria-label={store.t("toggleCalendar")}
        onclick={() => store.toggleCalendar()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M4.75 1a.75.75 0 0 1 .75.75V2.5h5v-.75a.75.75 0 0 1 1.5 0V2.5h.75A1.75 1.75 0 0 1 14.5 4.25v8.5A1.75 1.75 0 0 1 12.75 14.5h-9.5A1.75 1.75 0 0 1 1.5 12.75v-8.5A1.75 1.75 0 0 1 3.25 2.5H4v-.75A.75.75 0 0 1 4.75 1ZM3 6v6.75c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6H3Z" />
        </svg>
      </button>

      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("newFolder")}
        aria-label={store.t("newFolder")}
        onclick={() => promptCreateFolder(store)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Zm6.25 3a.75.75 0 0 1 .75.75V8H10a.75.75 0 0 1 0 1.5H8.75v1.25a.75.75 0 0 1-1.5 0V9.5H6A.75.75 0 0 1 6 8h1.25V6.75A.75.75 0 0 1 8 6Z" />
        </svg>
      </button>

      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("refresh")}
        aria-label={store.t("refresh")}
        onclick={() => void store.refresh(false)}
      >
        <svg class:nn-spin={store.loading} viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M1.705 8.005a.75.75 0 0 1 .834.656 5.5 5.5 0 0 0 9.592 2.97l-1.204-1.204a.25.25 0 0 1 .177-.427h3.646a.25.25 0 0 1 .25.25v3.646a.25.25 0 0 1-.427.177l-1.38-1.38A7.002 7.002 0 0 1 1.05 8.84a.75.75 0 0 1 .656-.834ZM8 2.5a5.487 5.487 0 0 0-4.131 1.869l1.204 1.204A.25.25 0 0 1 4.896 6H1.25A.25.25 0 0 1 1 5.75V2.104a.25.25 0 0 1 .427-.177l1.38 1.38A7.002 7.002 0 0 1 14.95 7.16a.75.75 0 0 1-1.49.178A5.5 5.5 0 0 0 8 2.5Z" />
        </svg>
      </button>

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

  <div class="nn-nav-scroll">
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
    {#if store.config.showCalendar}
      <MiniCalendar {store} />
    {/if}
    {#if store.config.showShortcutsSection}
      <section class="nn-nav-section">
        <div class="nn-section-label">{store.t("shortcuts")}</div>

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
      </section>
    {/if}

    <section class="nn-nav-section">
      <div
        role="button"
        tabindex="0"
        class="nn-tree-row nn-workspace-row"
        class:is-selected={store.selection.kind === "workspace"}
        style="padding-left: {store.isMobile ? 4 : 8}px"
        aria-pressed={store.selection.kind === "workspace"}
        aria-expanded={!store.workspaceCollapsed}
        onclick={() => store.selectTarget({ kind: "workspace" })}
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
          data-no-swipe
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
            width="12"
            height="12"
          >
            <path
              fill="currentColor"
              d="M4.2 5.5a.75.75 0 0 1 1.06 0L8 8.24l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 6.56a.75.75 0 0 1 0-1.06Z"
            />
          </svg>
        </button>
        <span class="nn-node-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path
              fill="currentColor"
              d="M2.5 2A1.5 1.5 0 0 0 1 3.5v9A1.5 1.5 0 0 0 2.5 14h11a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 13.5 2h-11ZM2.5 3.5h3v9h-3v-9Zm4.5 0h6.5v9H7v-9Z"
            />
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
        <div role="tree" aria-label={store.workspaceName}>
          {#if store.treeData.notebookNodes.length === 0}
            <div class="nn-empty-hint">{store.t("noOpenNotebooks")}</div>
          {:else}
            {#each store.treeData.notebookNodes as nbNode, idx (nbNode.nodeId)}
              <FolderTreeItem
                {store}
                node={nbNode}
                depth={0}
                rainbowColor={store.config.navRainbowMode !== "none"
                  ? RAINBOW_PALETTE[idx % RAINBOW_PALETTE.length]
                  : ""}
              />
            {/each}
          {/if}
        </div>
      {/if}
    </section>

    {#if store.config.showTagsSection}
      <section class="nn-nav-section">
        <button
          type="button"
          class="nn-section-toggle"
          onclick={() => (tagsSectionCollapsed = !tagsSectionCollapsed)}
        >
          <span class="nn-section-label">{store.t("tags")}</span>
          <svg class="nn-chevron-svg" class:is-collapsed={tagsSectionCollapsed} viewBox="0 0 16 16" width="12" height="12">
            <path fill="currentColor" d="M4.2 5.5a.75.75 0 0 1 1.06 0L8 8.24l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 6.56a.75.75 0 0 1 0-1.06Z" />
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
</aside>
