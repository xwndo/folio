<script lang="ts">
  import { tick } from "svelte";
  import NoteCard from "./NoteCard.svelte";
  import NoteGroupSection from "./NoteGroupSection.svelte";
  import DocIconGlyph from "./DocIconGlyph.svelte";
  import IconEffect from "./IconEffect.svelte";
  import {
    openAppearanceMenu,
    openDocContextMenu,
    openFolderNodeContextMenu,
    openMoveToFolderDialog,
    openSortMenu,
    openTransferDialog,
    promptDeleteDoc,
    promptDeleteDocs,
    scrollChildIntoView,
  } from "../core/actions";
  import { evaluateTransferTarget } from "../core/mapper";
  import { LIST_TOOLBAR_ICON_PATHS, UNIFORM_FOLDER_ICON_STYLES } from "../core/toolbarIcons";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DocItem, DragPayload } from "../core/types";

  interface Props {
    store: NavigatorStore;
  }

  let { store }: Props = $props();

  let listContainerEl: HTMLDivElement | undefined = $state();
  let searchInputEl: HTMLInputElement | undefined = $state();
  let isRootGroupDragOver = $state(false);
  let directForceExpanded = $derived(Boolean(store.searchQuery.trim()));
  let scopeDoc = $derived.by(() =>
    store.selection.kind === "doc"
      ? store.treeData.docById.get(store.selection.docId) ?? null
      : null
  );
  let useUniformIcons = $derived(store.config.iconEffect !== "default");
  let folderStyle = $derived(
    UNIFORM_FOLDER_ICON_STYLES.find(
      (style) => style.value === store.config.uniformFolderIconStyle
    ) ?? UNIFORM_FOLDER_ICON_STYLES[0]
  );
  let docIconStrokeWidth = $derived(
    folderStyle.mode === "stroke" ? (folderStyle.strokeWidth ?? 1.3) : 1.3
  );

  $effect(() => {
    const req = store.revealPulse;
    if (!req || !listContainerEl) return;
    const targetId = req.docId;
    void tick().then(() => {
      const card = listContainerEl?.querySelector(
        `.nn-note-card[data-doc-id="${CSS.escape(targetId)}"]`
      ) as HTMLElement | null;
      scrollChildIntoView(listContainerEl, card, {
        behavior: "auto",
      });
    });
  });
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
    } else if (scopeDoc) {
      openDocContextMenu(store, scopeDoc, event);
    }
  }

  function handleRootGroupDragOver(event: DragEvent) {
    if (
      !store.draggingPayload &&
      !event.dataTransfer?.types.includes("application/x-siyuan-nn-doc")
    ) {
      return;
    }
    const scopeNode = store.currentScopeNode;
    if (!scopeNode && !scopeDoc) return;
    if (store.draggingPayload) {
      const ids = [
        store.draggingPayload.docId,
        ...(Array.isArray(store.draggingPayload.extraDocIds)
          ? store.draggingPayload.extraDocIds
          : []),
      ];
      const sources = ids
        .map((id) => store.treeData.docById.get(id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d));
      const targetDocId = scopeNode
        ? scopeNode.kind === "notebook"
          ? undefined
          : scopeNode.docId
        : scopeDoc?.id;
      const targetAncestors = targetDocId
        ? (store.treeData.docById.get(targetDocId)?.ancestorIds ?? [])
        : [];
      const evaluation = evaluateTransferTarget(
        sources,
        {
          notebookId: scopeNode ? scopeNode.notebookId : scopeDoc!.notebookId,
          docId: targetDocId,
          ancestorIds: targetAncestors,
        },
        "move"
      );
      if (!evaluation.allowed) {
        isRootGroupDragOver = false;
        return;
      }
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
    if (!scopeNode && !scopeDoc) return;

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

    if (scopeNode) {
      void store.moveDocsToTarget(
        payload,
        scopeNode.notebookId,
        scopeNode.path,
        scopeNode.docId
      );
    } else if (scopeDoc) {
      void store.moveDocsToTarget(
        payload,
        scopeDoc.notebookId,
        scopeDoc.path,
        scopeDoc.id
      );
    }
  }

  async function handleToggleSearch() {
    store.toggleSearchBar();
    if (store.config.showSearchBar) {
      await tick();
      searchInputEl?.focus();
    }
  }

  function handleCreateNoteInRootGroup(event: MouseEvent) {
    event.stopPropagation();
    if (store.selection.kind === "favorites") return;
    const scopeNode = store.currentScopeNode;
    let target: { notebookId: string; parentDoc?: DocItem } | undefined;
    if (scopeNode) {
      const parentDoc =
        scopeNode.kind === "notebook"
          ? undefined
          : scopeNode.docId
            ? store.treeData.docById.get(scopeNode.docId)
            : undefined;
      target = { notebookId: scopeNode.notebookId, parentDoc };
    } else if (scopeDoc) {
      target = { notebookId: scopeDoc.notebookId, parentDoc: scopeDoc };
    }
    if (!target) return;
    if (store.directGroupCollapseId && store.isListGroupCollapsed(store.directGroupCollapseId)) {
      store.toggleListGroupCollapse(store.directGroupCollapseId);
    }
    void store.createNote(undefined, target, false);
  }

  function handleListKeyDown(event: KeyboardEvent) {
    // Do not steal shortcuts from the search box or other inputs.
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable)
    ) {
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      store.selectAllVisibleDocs();
      return;
    }
    if (event.key === "Escape") {
      if (store.selectedDocCount > 0) {
        event.preventDefault();
        store.clearDocSelection();
      }
      return;
    }
    if (event.key === "Delete") {
      event.preventDefault();
      if (store.selectedDocCount > 0) {
        promptDeleteDocs(store, store.getSelectedDocs(), true);
      } else if (store.activeDocId) {
        const activeDoc =
          store.visibleListNotes.find((d) => d.id === store.activeDocId) ??
          store.treeData.docById.get(store.activeDocId);
        if (activeDoc) {
          promptDeleteDoc(store, activeDoc, true);
        }
      }
      return;
    }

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
        `.nn-note-card[data-doc-id="${CSS.escape(nextDoc.id)}"]`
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
      {#if store.config.listToolbarButtons.search}
        <button
          type="button"
          class="nn-icon-btn"
          class:is-toggled={store.config.showSearchBar}
          title={store.t("toggleSearch")}
          aria-label={store.t("toggleSearch")}
          onclick={() => void handleToggleSearch()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={LIST_TOOLBAR_ICON_PATHS.search} />
          </svg>
        </button>
      {/if}

      {#if store.config.listToolbarButtons.groupBySubfolder}
        <button
          type="button"
          class="nn-icon-btn"
          class:is-toggled={store.config.noteGrouping === "folder"}
          title={store.config.noteGrouping === "folder" ? store.t("groupBySubfolder") : store.t("flatCurrentFolder")}
          aria-label={store.t("groupBySubfolder")}
          onclick={() => store.toggleGroupBySubfolder()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={LIST_TOOLBAR_ICON_PATHS.groupBySubfolder} />
          </svg>
        </button>
      {/if}

      {#if store.config.listToolbarButtons.sort}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("sortBy")}
          aria-label={store.t("sortBy")}
          onclick={(e) => openSortMenu(store, e.currentTarget, e)}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={LIST_TOOLBAR_ICON_PATHS.sort} />
          </svg>
        </button>
      {/if}

      {#if store.config.listToolbarButtons.appearance}
        <button
          type="button"
          class="nn-icon-btn"
          class:is-toggled={store.effectiveAppearance.hasOverride}
          title={store.t("appearanceMenu")}
          aria-label={store.t("appearanceMenu")}
          onclick={(e) => openAppearanceMenu(store, e.currentTarget, e)}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={LIST_TOOLBAR_ICON_PATHS.appearance} />
          </svg>
        </button>
      {/if}

      {#if store.config.listToolbarButtons.newNote}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("newNote")}
          aria-label={store.t("newNote")}
          onclick={() => void store.createNote()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={LIST_TOOLBAR_ICON_PATHS.newNote} />
          </svg>
        </button>
      {/if}

      {#if store.config.listToolbarButtons.minimizeDock && !store.isSinglePaneActive}
        <button
          type="button"
          class="nn-icon-btn"
          title={store.t("minimizeDock")}
          aria-label={store.t("minimizeDock")}
          onclick={() => store.minimizeDock()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d={LIST_TOOLBAR_ICON_PATHS.minimizeDock} />
          </svg>
        </button>
      {/if}
    </div>
  </header>

  {#if store.selectedDocCount > 0}
    <div class="nn-selection-bar" role="toolbar" aria-label={store.t("multiSelectTitle")}>
      <span class="nn-selection-count" title={store.t("multiSelectHint")}>
        {store.t("selectedCount", { count: store.selectedDocCount })}
      </span>
      <div class="nn-selection-actions">
        <button
          type="button"
          class="nn-selection-btn is-primary"
          title={store.t("moveSelectedToFolder")}
          onclick={() => openMoveToFolderDialog(store)}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
          </svg>
          {store.t("moveSelectedToFolder")}
        </button>
        <button
          type="button"
          class="nn-selection-btn"
          title={store.t("copySelectedToFolder")}
          onclick={() => openTransferDialog(store, store.getSelectedDocs(), "copy")}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path fill="currentColor" d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z" />
            <path fill="currentColor" d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z" />
          </svg>
          {store.t("copySelectedToFolder")}
        </button>
        <button
          type="button"
          class="nn-selection-btn is-danger"
          title={store.t("deleteSelected")}
          onclick={() => promptDeleteDocs(store, store.getSelectedDocs(), true)}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path fill="currentColor" d="M6.5 1.75a.25.25 0 0 1 .25-.25h2.5a.25.25 0 0 1 .25.25V3h-3V1.75ZM11 3V1.75A1.75 1.75 0 0 0 9.25 0h-2.5A1.75 1.75 0 0 0 5 1.75V3H2.25a.75.75 0 0 0 0 1.5h.52l.66 8.59A2 2 0 0 0 5.424 15h5.152a2 2 0 0 0 1.994-1.91l.66-8.59h.52a.75.75 0 0 0 0-1.5H11Zm.73 1.5-.63 8.47a.5.5 0 0 1-.498.48H5.424a.5.5 0 0 1-.499-.48L4.296 4.5h7.434Z" />
          </svg>
          {store.t("deleteSelected")}
        </button>
        <button
          type="button"
          class="nn-selection-btn"
          title={store.t("selectAll")}
          onclick={() => store.selectAllVisibleDocs()}
        >
          {store.t("selectAll")}
        </button>
        <button
          type="button"
          class="nn-selection-btn"
          title={store.t("clearSelection")}
          onclick={() => store.clearDocSelection()}
        >
          {store.t("clearSelection")}
        </button>
      </div>
    </div>
  {/if}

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
      {#if store.groupedResult.directNotes.length === 0 && !store.groupedResult.rootFolderDoc && store.groupedResult.groups.length === 0}
        <div class="nn-state-box">
          {store.searchQuery.trim()
            ? store.t("emptySearch")
            : store.selection.kind === "favorites"
              ? store.t("emptyFavorites")
              : store.t("emptyList")}
        </div>
      {:else}
        {#if store.groupedResult.directNotes.length > 0 || store.groupedResult.rootFolderDoc}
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

              <span
                class="nn-group-icon"
                style={scopeNode?.customColor ? `color: ${scopeNode.customColor}` : ""}
                aria-hidden="true"
              >
                <IconEffect
                  {store}
                  applyEffect={store.selection.kind !== "favorites" && store.selection.kind !== "doc"}
                  isRoot={scopeNode?.kind === "notebook"}
                  size={13}
                >
                  {#if scopeNode?.icon.type === "emoji"}
                  <span class="nn-emoji-icon">{scopeNode.icon.value}</span>
                {:else if scopeNode?.icon.type === "image"}
                  <img class="nn-emoji-icon nn-doc-icon-img" src={scopeNode.icon.value} alt="" />
                {:else if store.selection.kind === "favorites"}
                  <svg viewBox="0 0 16 16" width="13" height="13">
                    <path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z" />
                  </svg>
                {:else if scopeNode?.kind === "notebook"}
                  <svg viewBox="0 0 16 16" width="13" height="13">
                    <path fill="currentColor" d="M3 2.5A1.5 1.5 0 0 1 4.5 1h7.75A1.75 1.75 0 0 1 14 2.75v10.5A1.75 1.75 0 0 1 12.25 15H4.5A1.5 1.5 0 0 1 3 13.5v-11Zm1.5 0v11h7.75a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25H4.5ZM6 5h5v1.25H6V5Zm0 2.75h5V9H6V7.75Z" />
                  </svg>
                {:else if scopeDoc}
                  {#if useUniformIcons}
                    <DocIconGlyph strokeWidth={docIconStrokeWidth} size={13} />
                  {:else if scopeDoc.icon.type === "emoji"}
                    <span class="nn-emoji-icon">{scopeDoc.icon.value}</span>
                  {:else if scopeDoc.icon.type === "image"}
                    <img class="nn-emoji-icon nn-doc-icon-img" src={scopeDoc.icon.value} alt="" />
                  {:else}
                    <svg viewBox="0 0 16 16" width="13" height="13">
                      <path fill="currentColor" d="M3.5 1.5A1.5 1.5 0 0 0 2 3v10a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 14 13V5.621a1.5 1.5 0 0 0-.44-1.06l-2.121-2.122A1.5 1.5 0 0 0 10.379 2H3.5v-.5Zm0 1.5h6v2.5A1.5 1.5 0 0 0 11 7h1.5v6h-9V3Z" />
                    </svg>
                  {/if}
                {:else}
                  <svg viewBox="0 0 16 16" width="13" height="13">
                    <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
                  </svg>
                {/if}
                </IconEffect>
              </span>

              <span class="nn-group-title" title={scopeNode?.hpath || scopeDoc?.hpath || store.currentScopeTitle}>
                {scopeNode?.name || scopeDoc?.title || store.currentScopeTitle}
              </span>

              <span class="nn-group-count">{store.groupedResult.directNotes.length + (store.groupedResult.rootFolderDoc ? 1 : 0)}</span>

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

              {#if store.selection.kind !== "favorites" && (scopeNode || scopeDoc)}
                <button
                  type="button"
                  class="nn-group-action-btn nn-group-new-btn"
                  title={store.t("newNote")}
                  aria-label={store.t("newNote")}
                  onclick={handleCreateNoteInRootGroup}
                >
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                    <path fill="currentColor" d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" />
                  </svg>
                </button>
              {/if}
            </div>

            {#if !isDirectGroupCollapsed}
              <div class="nn-group-body">
                {#if store.groupedResult.rootFolderDoc}
                  <NoteCard {store} doc={store.groupedResult.rootFolderDoc} isFolderDoc={true} />
                {/if}
                {#each store.groupedResult.directNotes as doc (doc.id)}
                  <NoteCard {store} {doc} />
                {/each}
              </div>
            {/if}
          </div>
        {/if}
        {#each store.groupedResult.groups as group (group.folder.id)}
          <NoteGroupSection {store} {group} depth={1} />
        {/each}
      {/if}
    {:else if store.isDateGroupedView}
      {#if store.dateGroups.length === 0 && !store.filteredResult.folderDoc}
        <div class="nn-state-box">
          {store.searchQuery.trim()
            ? store.t("emptySearch")
            : store.selection.kind === "favorites"
              ? store.t("emptyFavorites")
              : store.t("emptyList")}
        </div>
      {:else}
        {#if store.filteredResult.folderDoc}
          <NoteCard {store} doc={store.filteredResult.folderDoc} isFolderDoc={true} />
        {/if}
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
    {:else if store.filteredResult.notes.length === 0 && !store.filteredResult.folderDoc}
      <div class="nn-state-box">
        {store.searchQuery.trim()
          ? store.t("emptySearch")
          : store.selection.kind === "favorites"
            ? store.t("emptyFavorites")
            : store.t("emptyList")}
      </div>
    {:else}
      {#if store.filteredResult.folderDoc}
        <NoteCard {store} doc={store.filteredResult.folderDoc} isFolderDoc={true} />
      {/if}
      {#each store.filteredResult.notes as doc (doc.id)}
        <NoteCard {store} {doc} />
      {/each}
    {/if}
  </div>
</section>
