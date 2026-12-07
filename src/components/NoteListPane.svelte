<script lang="ts">
  import { tick } from "svelte";
  import NoteCard from "./NoteCard.svelte";
  import NoteGroupSection from "./NoteGroupSection.svelte";
  import {
    openAppearanceMenu,
    openFolderNodeContextMenu,
    openSortMenu,
  } from "../core/actions";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DragPayload } from "../core/types";

  interface Props {
    store: NavigatorStore;
  }

  let { store }: Props = $props();

  let listContainerEl: HTMLDivElement | undefined = $state();
  let searchInputEl: HTMLInputElement | undefined = $state();
  let isRootGroupDragOver = $state(false);
  let directForceExpanded = $derived(Boolean(store.searchQuery.trim()));
  let isDirectGroupCollapsed = $derived(
    !directForceExpanded &&
      Boolean(
        store.directGroupCollapseId &&
          store.isListGroupCollapsed(store.directGroupCollapseId)
      )
  );

  function handleToggleDirectGroup() {
    if (store.directGroupCollapseId) {
      store.toggleListGroupCollapse(store.directGroupCollapseId);
    }
  }

  function handleRootGroupContextMenu(event: MouseEvent) {
    if (store.currentScopeNode) {
      openFolderNodeContextMenu(store, store.currentScopeNode, event);
    }
  }

  function handleRootGroupDragOver(event: DragEvent) {
    if (
      !store.draggingPayload &&
      !event.dataTransfer?.types.includes("application/x-siyuan-nn-doc")
    ) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    isRootGroupDragOver = true;
  }

  function handleRootGroupDragLeave() {
    isRootGroupDragOver = false;
  }

  function handleRootGroupDrop(event: DragEvent) {
    event.preventDefault();
    isRootGroupDragOver = false;
    const scopeNode = store.currentScopeNode;
    if (!scopeNode) return;

    let payload: DragPayload | null = store.draggingPayload;
    if (!payload) {
      const raw = event.dataTransfer?.getData("application/x-siyuan-nn-doc");
      if (raw) {
        try {
          payload = JSON.parse(raw) as DragPayload;
        } catch {
          payload = null;
        }
      }
    }
    store.draggingPayload = null;
    if (!payload) return;

    void store.moveDocumentToTarget(
      payload,
      scopeNode.notebookId,
      scopeNode.path,
      scopeNode.docId
    );
  }

  async function handleToggleSearch() {
    store.toggleSearchBar();
    if (store.config.showSearchBar) {
      await tick();
      searchInputEl?.focus();
    }
  }

  function handleListKeyDown(event: KeyboardEvent) {
    const notes = store.visibleListNotes;
    if (notes.length === 0) return;

    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();

    const currentIdx = notes.findIndex((d) => d.id === store.activeDocId);
    let nextIdx = 0;
    if (event.key === "ArrowDown") {
      nextIdx = currentIdx < 0 ? 0 : Math.min(notes.length - 1, currentIdx + 1);
    } else {
      nextIdx = currentIdx <= 0 ? 0 : currentIdx - 1;
    }

    const nextDoc = notes[nextIdx];
    if (nextDoc) {
      store.openDoc(nextDoc.id, false);
      const itemEl = listContainerEl?.querySelector(
        `.nn-note-card[data-doc-id="${nextDoc.id}"]`
      ) as HTMLElement | undefined;
      itemEl?.scrollIntoView({ block: "nearest" });
    }
  }
</script>

<section class="nn-list-pane" aria-label={store.currentScopeTitle}>
  <header class="nn-pane-header nn-list-header">
    <div class="nn-list-title-wrap">
      {#if store.isSinglePaneActive}
        <button
          type="button"
          class="nn-icon-btn nn-back-btn"
          title={store.t("backToFolders")}
          aria-label={store.t("backToFolders")}
          onclick={() => (store.mobileView = "nav")}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d="M9.78 3.22a.75.75 0 0 1 0 1.06L6.06 8l3.72 3.72a.75.75 0 1 1-1.06 1.06L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" />
          </svg>
        </button>
      {/if}
      <span class="nn-pane-title" title={store.currentScopeTitle}>
        {store.currentScopeTitle}
      </span>
      <span class="nn-header-count">
        {store.visibleHeaderCount}
      </span>
    </div>

    <div class="nn-header-actions">
      <button
        type="button"
        class="nn-icon-btn"
        class:is-toggled={store.config.showSearchBar}
        title={store.t("toggleSearch")}
        aria-label={store.t("toggleSearch")}
        onclick={() => void handleToggleSearch()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.75.75 0 0 1-1.06 1.06l-3.04-3.04ZM11.5 7a4.5 4.5 0 1 0-9 0 4.5 4.5 0 0 0 9 0Z" />
        </svg>
      </button>

      {#if store.selection.kind === "notebook" || store.selection.kind === "folder"}
        <button
          type="button"
          class="nn-icon-btn"
          class:is-toggled={store.config.noteGrouping === "folder"}
          title={store.config.noteGrouping === "folder" ? store.t("groupBySubfolder") : store.t("flatCurrentFolder")}
          aria-label={store.t("groupBySubfolder")}
          onclick={() => store.toggleGroupBySubfolder()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d="M8 1.5 1.75 4.75 8 8l6.25-3.25L8 1.5ZM2.56 7.45 1.75 7.88 8 11.12l6.25-3.24-.81-.43L8 10.27 2.56 7.45Zm0 3-.81.43L8 14.12l6.25-3.24-.81-.43L8 13.27l-5.44-2.82Z" />
          </svg>
        </button>
      {/if}

      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("sortBy")}
        aria-label={store.t("sortBy")}
        onclick={(e) => openSortMenu(store, e.currentTarget, e)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M4.75 2a.75.75 0 0 1 .75.75v8.69l1.72-1.72a.75.75 0 1 1 1.06 1.06l-3 3a.75.75 0 0 1-1.06 0l-3-3a.75.75 0 0 1 1.06-1.06L4 11.44V2.75A.75.75 0 0 1 4.75 2Zm4.5 2a.75.75 0 0 1 .75-.75h4.25a.75.75 0 0 1 0 1.5H10a.75.75 0 0 1-.75-.75Zm0 3.75A.75.75 0 0 1 10 7h3.25a.75.75 0 0 1 0 1.5H10a.75.75 0 0 1-.75-.75Zm0 3.75a.75.75 0 0 1 .75-.75h2.25a.75.75 0 0 1 0 1.5H10a.75.75 0 0 1-.75-.75Z" />
        </svg>
      </button>

      <button
        type="button"
        class="nn-icon-btn"
        class:is-toggled={store.effectiveAppearance.hasOverride}
        title={store.t("appearanceMenu")}
        aria-label={store.t("appearanceMenu")}
        onclick={(e) => openAppearanceMenu(store, e.currentTarget, e)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M8 1.5a6.5 6.5 0 0 0-6.5 6.5c0 2.38 1.65 4 3.55 4 .86 0 1.35.42 1.35 1 0 .35-.15.63-.15.9 0 .45.38.6.85.6A6.5 6.5 0 0 0 14.5 8 6.5 6.5 0 0 0 8 1.5ZM4.75 7.75a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm2.25-2.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm3.25.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm1.25 3a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
        </svg>
      </button>

      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("newNote")}
        aria-label={store.t("newNote")}
        onclick={() => void store.createNote()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M12.146 1.854a1.5 1.5 0 0 1 2.121 2.121l-5.75 5.75a.75.75 0 0 1-.31.186l-2.25.75a.75.75 0 0 1-.949-.948l.75-2.25a.75.75 0 0 1 .186-.31l5.75-5.75ZM3.5 3.5A1.5 1.5 0 0 0 2 5v7.5A1.5 1.5 0 0 0 3.5 14H11a1.5 1.5 0 0 0 1.5-1.5V9a.75.75 0 0 1 1.5 0v3.5a3 3 0 0 1-3 3H3.5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3H7a.75.75 0 0 1 0 1.5H3.5Z" />
        </svg>
      </button>

      {#if !store.isSinglePaneActive}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("minimizeDock")}
          aria-label={store.t("minimizeDock")}
          onclick={() => store.minimizeDock()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d="M3 8a.75.75 0 0 1 .75-.75h8.5a.75.75 0 0 1 0 1.5h-8.5A.75.75 0 0 1 3 8Z" />
          </svg>
        </button>
      {/if}
    </div>
  </header>

  {#if store.config.showSearchBar || store.searchQuery.trim()}
    <div class="nn-search-bar">
      <svg class="nn-search-icon" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
        <path fill="currentColor" d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.75.75 0 0 1-1.06 1.06l-3.04-3.04ZM11.5 7a4.5 4.5 0 1 0-9 0 4.5 4.5 0 0 0 9 0Z" />
      </svg>
      <input
        type="text"
        class="nn-search-input"
        placeholder={store.t("searchPlaceholder")}
        bind:this={searchInputEl}
        bind:value={store.searchQuery}
      />
      {#if store.searchQuery}
        <button
          type="button"
          class="nn-search-clear"
          aria-label={store.t("clearSearch")}
          onclick={() => (store.searchQuery = "")}
        >
          ×
        </button>
      {/if}
    </div>
  {/if}

  {#if store.config.showFolderNoteBanner && store.filteredResult.folderNote}
    {@const folderNote = store.filteredResult.folderNote}
    <div
      class="nn-folder-note-banner"
      class:is-active={store.activeDocId === folderNote.id}
      role="button"
      tabindex="0"
      onclick={() => store.openDoc(folderNote.id)}
      onkeydown={(e) => e.key === "Enter" && store.openDoc(folderNote.id)}
      title={store.t("folderNoteHint")}
    >
      <span class="nn-folder-note-badge">{store.t("folderNoteLabel")}</span>
      <span class="nn-folder-note-title">
        {folderNote.title || store.t("untitledNote")}
      </span>
      <span class="nn-folder-note-arrow" aria-hidden="true">→</span>
    </div>
  {/if}

  <div
    class="nn-list-scroll"
    role="listbox"
    tabindex="0"
    bind:this={listContainerEl}
    onkeydown={handleListKeyDown}
  >
  {#if store.error}
      <div class="nn-state-box is-error">
        <div>{store.error}</div>
        <button
          type="button"
          class="b3-button b3-button--outline nn-retry-btn"
          onclick={() => void store.refresh(false)}
        >
          {store.t("refresh")}
        </button>
      </div>
    {:else if store.loading && store.docs.length === 0}
      <div class="nn-state-box">
        <div>{store.t("loading")}</div>
        {#if store.loadingDetail}
          <div class="nn-state-detail">{store.loadingDetail}</div>
        {/if}
        <button
          type="button"
          class="b3-button b3-button--outline nn-retry-btn"
          onclick={() => void store.refresh(false)}
        >
          {store.t("refresh")}
        </button>
      </div>
    {:else if store.isGroupedView && store.groupedResult}
      {#if store.groupedResult.directNotes.length === 0 && store.groupedResult.groups.length === 0}
        <div class="nn-state-box">
          {store.searchQuery.trim() ? store.t("emptySearch") : store.t("emptyList")}
        </div>
      {:else}
        {#if store.groupedResult.directNotes.length > 0}
          {@const scopeNode = store.currentScopeNode}
          <div class="nn-group-section">
            <div
              class="nn-group-header"
              class:is-drag-over={isRootGroupDragOver}
              class:is-sticky={store.config.stickyGroupHeaders}
              role="button"
              tabindex="0"
              aria-expanded={!isDirectGroupCollapsed}
              onclick={handleToggleDirectGroup}
              oncontextmenu={handleRootGroupContextMenu}
              ondragover={handleRootGroupDragOver}
              ondragleave={handleRootGroupDragLeave}
              ondrop={handleRootGroupDrop}
              onkeydown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleToggleDirectGroup();
                }
              }}
            >
              <span
                class="nn-group-icon"
                style={scopeNode?.customColor ? `color: ${scopeNode.customColor}` : ""}
                aria-hidden="true"
              >
                {#if scopeNode?.icon.type === "emoji"}
                  <span class="nn-emoji-icon">{scopeNode.icon.value}</span>
                {:else if scopeNode?.kind === "notebook"}
                  <svg viewBox="0 0 16 16" width="13" height="13">
                    <path fill="currentColor" d="M3 2.5A1.5 1.5 0 0 1 4.5 1h7.75A1.75 1.75 0 0 1 14 2.75v10.5A1.75 1.75 0 0 1 12.25 15H4.5A1.5 1.5 0 0 1 3 13.5v-11Zm1.5 0v11h7.75a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25H4.5ZM6 5h5v1.25H6V5Zm0 2.75h5V9H6V7.75Z" />
                  </svg>
                {:else}
                  <svg viewBox="0 0 16 16" width="13" height="13">
                    <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
                  </svg>
                {/if}
              </span>

              <span class="nn-group-title" title={scopeNode?.hpath || store.currentScopeTitle}>
                {scopeNode?.name || store.currentScopeTitle}
              </span>

              <span class="nn-group-count">{store.groupedResult.directNotes.length}</span>

              {#if scopeNode?.kind === "folder" && scopeNode.docId}
                <span class="nn-group-actions">
                  <button
                    type="button"
                    class="nn-group-action-btn"
                    title={store.t("openFolderNote")}
                    aria-label={store.t("openFolderNote")}
                    onclick={(e) => {
                      e.stopPropagation();
                      if (scopeNode?.docId) store.openDoc(scopeNode.docId);
                    }}
                  >
                    <svg viewBox="0 0 16 16" width="12" height="12">
                      <path fill="currentColor" d="M4 2.5A1.5 1.5 0 0 1 5.5 1h4.879a1.5 1.5 0 0 1 1.06.44l2.122 2.12A1.5 1.5 0 0 1 14 4.622V13.5A1.5 1.5 0 0 1 12.5 15h-7A1.5 1.5 0 0 1 4 13.5v-11ZM5.5 2.5v11h7V5H10a1 1 0 0 1-1-1V2.5H5.5Z" />
                    </svg>
                  </button>
                </span>
              {/if}

              <svg
                class="nn-chevron-svg nn-group-chevron"
                class:is-collapsed={isDirectGroupCollapsed}
                viewBox="0 0 16 16"
                width="12"
                height="12"
                aria-hidden="true"
              >
                <path fill="currentColor" d="M4.2 5.5a.75.75 0 0 1 1.06 0L8 8.24l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 6.56a.75.75 0 0 1 0-1.06Z" />
              </svg>
            </div>

            {#if !isDirectGroupCollapsed}
              <div class="nn-group-body">
                {#each store.groupedResult.directNotes as doc (doc.id)}
                  <NoteCard {store} {doc} />
                {/each}
              </div>
            {/if}
          </div>
        {/if}
        {#each store.groupedResult.groups as group (group.folder.id)}
          <NoteGroupSection {store} {group} depth={0} />
        {/each}
      {/if}
    {:else if store.isDateGroupedView}
      {#if store.dateGroups.length === 0}
        <div class="nn-state-box">
          {store.searchQuery.trim() ? store.t("emptySearch") : store.t("emptyList")}
        </div>
      {:else}
        {#each store.dateGroups as dGroup (dGroup.key)}
          <div class="nn-date-group">
            <div
              class="nn-date-group-header"
              class:is-sticky={store.config.stickyGroupHeaders}
            >
              <span>{dGroup.label}</span>
              <span class="nn-group-count">{dGroup.notes.length}</span>
            </div>
            {#each dGroup.notes as doc (doc.id)}
              <NoteCard {store} {doc} />
            {/each}
          </div>
        {/each}
      {/if}
    {:else if store.filteredResult.notes.length === 0}
      <div class="nn-state-box">
        {store.searchQuery.trim() ? store.t("emptySearch") : store.t("emptyList")}
      </div>
    {:else}
      {#each store.filteredResult.notes as doc (doc.id)}
        <NoteCard {store} {doc} />
      {/each}
    {/if}
  </div>
</section>
