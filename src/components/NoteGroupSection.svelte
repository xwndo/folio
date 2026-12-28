<script lang="ts">
  import Self from "./NoteGroupSection.svelte";
  import NoteCard from "./NoteCard.svelte";
  import IconEffect from "./IconEffect.svelte";
  import { openFolderNodeContextMenu } from "../core/actions";
  import { evaluateTransferTarget } from "../core/mapper";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DragPayload, FolderNode, NoteFolderGroup } from "../core/types";

  interface Props {
    store: NavigatorStore;
    group: NoteFolderGroup;
    depth?: number;
  }

  let { store, group, depth = 0 }: Props = $props();

  let isDragOver = $state(false);
  let isNotebookGroup = $derived(group.folder.id.startsWith("nb:"));
  let forceExpanded = $derived(Boolean(store.searchQuery.trim()));
  let isCollapsed = $derived(!forceExpanded && store.isListGroupCollapsed(group.folder.id));

  function toFolderNode(): FolderNode {
    const existing = store.treeData.folderNodeById.get(group.folder.id);
    if (existing) return existing;
    return {
      kind: "folder",
      nodeId: group.folder.id,
      notebookId: group.folder.notebookId,
      docId: group.folder.id,
      path: group.folder.path,
      hpath: group.folder.hpath,
      name: group.folder.title,
      icon: group.folder.icon,
      isExplicitFolder: group.folder.isExplicitFolder,
      directNoteCount: group.notes.length,
      totalNoteCount: group.totalNoteCount,
      directLeafCount: group.notes.length,
      totalLeafCount: group.totalNoteCount,
      latestUpdated: group.folder.updated,
      children: [],
    };
  }

  function handleHeaderClick() {
    store.toggleListGroupCollapse(group.folder.id);
  }

  function handleFocusFolder(event: MouseEvent) {
    event.stopPropagation();
    store.expandNode(`nb:${group.folder.notebookId}`);
    if (isNotebookGroup) {
      store.selectTarget({ kind: "notebook", notebookId: group.folder.notebookId });
      return;
    }
    for (const ancId of group.folder.ancestorIds) {
      store.expandNode(ancId);
    }
    store.selectTarget({
      kind: "folder",
      notebookId: group.folder.notebookId,
      docId: group.folder.id,
      path: group.folder.path,
    });
  }

  function handleOpenFolderNote(event: MouseEvent) {
    event.stopPropagation();
    store.openDoc(group.folder.id);
  }

  function handleCreateNoteInGroup(event: MouseEvent) {
    event.stopPropagation();
    const target = isNotebookGroup
      ? { notebookId: group.folder.notebookId }
      : { notebookId: group.folder.notebookId, parentDoc: group.folder };
    if (store.isListGroupCollapsed(group.folder.id)) {
      store.toggleListGroupCollapse(group.folder.id);
    }
    void store.createNote(undefined, target, false);
  }

  function handleContextMenu(event: MouseEvent) {
    openFolderNodeContextMenu(store, toFolderNode(), event);
  }

  function handleDragOver(event: DragEvent) {
    if (!store.draggingPayload && !event.dataTransfer?.types.includes("application/x-siyuan-nn-doc")) {
      return;
    }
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
      const evaluation = evaluateTransferTarget(
        sources,
        {
          notebookId: group.folder.notebookId,
          docId: isNotebookGroup ? undefined : group.folder.id,
          ancestorIds: isNotebookGroup ? [] : group.folder.ancestorIds,
        },
        "move"
      );
      if (!evaluation.allowed) {
        isDragOver = false;
        return;
      }
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    isDragOver = true;
  }

  function handleDragLeave() {
    isDragOver = false;
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    isDragOver = false;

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

    void store.moveDocsToTarget(
      payload,
      group.folder.notebookId,
      group.folder.path,
      isNotebookGroup ? undefined : group.folder.id
    );
  }
</script>

<div
  class="nn-group-section"
  class:is-nested={depth > 0}
  style="--nn-group-depth: {depth}"
>
  <div
    class="nn-group-header"
    class:is-drag-over={isDragOver}
    class:is-sticky={store.config.stickyGroupHeaders}
    role="button"
    tabindex="0"
    aria-expanded={!isCollapsed}
    onclick={handleHeaderClick}
    ondblclick={handleFocusFolder}
    oncontextmenu={handleContextMenu}
    ondragover={handleDragOver}
    ondragleave={handleDragLeave}
    ondrop={handleDrop}
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleHeaderClick();
      }
    }}
  >
    <svg
      class="nn-chevron-svg nn-group-chevron"
      class:is-collapsed={isCollapsed}
      viewBox="0 0 16 16"
      width="12"
      height="12"
      aria-hidden="true"
    >
      <path fill="currentColor" d="M4.2 5.5a.75.75 0 0 1 1.06 0L8 8.24l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 6.56a.75.75 0 0 1 0-1.06Z" />
    </svg>

    <span
      class="nn-group-icon"
      style={group.folder.customColor ? `color: ${group.folder.customColor}` : ""}
      aria-hidden="true"
    >
      <IconEffect {store} isRoot={isNotebookGroup} size={13}>
        {#if group.folder.icon.type === "emoji"}
          <span class="nn-emoji-icon">{group.folder.icon.value}</span>
        {:else if group.folder.icon.type === "image"}
          <img class="nn-emoji-icon nn-doc-icon-img" src={group.folder.icon.value} alt="" />
        {:else if isNotebookGroup}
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

    <span class="nn-group-title" title={group.folder.hpath}>
      {group.folder.title || store.t("untitledNote")}
    </span>

    <span class="nn-group-count">{group.totalNoteCount}</span>

    <span class="nn-group-actions">
      {#if !isNotebookGroup}
        <button
          type="button"
          class="nn-group-action-btn"
          title={store.t("openFolderNote")}
          aria-label={store.t("openFolderNote")}
          onclick={handleOpenFolderNote}
        >
          <svg viewBox="0 0 16 16" width="12" height="12">
            <path fill="currentColor" d="M4 2.5A1.5 1.5 0 0 1 5.5 1h4.879a1.5 1.5 0 0 1 1.06.44l2.122 2.12A1.5 1.5 0 0 1 14 4.622V13.5A1.5 1.5 0 0 1 12.5 15h-7A1.5 1.5 0 0 1 4 13.5v-11ZM5.5 2.5v11h7V5H10a1 1 0 0 1-1-1V2.5H5.5Z" />
          </svg>
        </button>
      {/if}
      <button
        type="button"
        class="nn-group-action-btn"
        title={store.t("drillIntoFolder")}
        aria-label={store.t("drillIntoFolder")}
        onclick={handleFocusFolder}
      >
        <svg viewBox="0 0 16 16" width="12" height="12">
          <path fill="currentColor" d="M4.22 11.78a.75.75 0 0 1 0-1.06L9.44 5.5H5.75a.75.75 0 0 1 0-1.5h5.5a.75.75 0 0 1 .75.75v5.5a.75.75 0 0 1-1.5 0V6.56l-5.22 5.22a.75.75 0 0 1-1.06 0Z" />
        </svg>
      </button>
    </span>

    <button
      type="button"
      class="nn-group-action-btn nn-group-new-btn"
      title={store.t("newNote")}
      aria-label={store.t("newNote")}
      onclick={handleCreateNoteInGroup}
    >
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
        <path fill="currentColor" d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" />
      </svg>
    </button>

    {#if store.isMobile}
      <button
        type="button"
        class="nn-mobile-more-btn"
        title={store.t("moreActions")}
        aria-label={store.t("moreActions")}
        onclick={handleContextMenu}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path fill="currentColor" d="M8 3.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Z" />
        </svg>
      </button>
    {/if}
  </div>

  {#if !isCollapsed}
    <div class="nn-group-body" class:nn-group-nested={depth > 0}>
      {#if !group.folderDoc && group.notes.length === 0 && group.subgroups.length === 0}
        <div class="nn-group-empty">{store.t("emptySubfolder")}</div>
      {:else}
        {#if group.folderDoc}
          <NoteCard {store} doc={group.folderDoc} isFolderDoc={true} />
        {/if}
        {#each group.notes as doc (doc.id)}
          <NoteCard {store} {doc} />
        {/each}
        {#each group.subgroups as sub (sub.folder.id)}
          <Self {store} group={sub} depth={depth + 1} />
        {/each}
      {/if}
    </div>
  {/if}
</div>
