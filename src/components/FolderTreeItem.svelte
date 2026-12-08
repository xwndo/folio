<script lang="ts">
  import Self from "./FolderTreeItem.svelte";
  import { openFolderNodeContextMenu } from "../core/actions";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DragPayload, FolderNode } from "../core/types";

  interface Props {
    store: NavigatorStore;
    node: FolderNode;
    depth?: number;
    rainbowColor?: string;
  }

  let { store, node, depth = 0, rainbowColor = "" }: Props = $props();

  let isDragOver = $state(false);

  let isSelected = $derived.by(() => {
    const sel = store.selection;
    if (node.kind === "notebook") {
      return sel.kind === "notebook" && sel.notebookId === node.notebookId;
    }
    return sel.kind === "folder" && sel.docId === node.docId;
  });

  let isCollapsed = $derived(store.isCollapsed(node.nodeId));
  let hasChildren = $derived(node.children.length > 0);
  let isHiddenNode = $derived(store.isNodeHidden(node.nodeId));
  let effectiveAccent = $derived(
    node.customColor || (store.config.navRainbowMode !== "none" ? rainbowColor : "")
  );
  let iconColorStyle = $derived(
    node.customColor || (store.config.navRainbowMode === "icon" && rainbowColor)
      ? `color: ${node.customColor || rainbowColor}`
      : ""
  );
  let rowBarStyle = $derived(
    store.config.navRainbowMode === "bar" && effectiveAccent
      ? `box-shadow: inset 3px 0 0 ${effectiveAccent};`
      : ""
  );
  let displayCountText = $derived.by(() => {
    if (!store.config.showNoteCount) return "";
    if (store.config.noteGrouping === "folder" || store.config.includeSubdocs) {
      if (
        store.config.separateNoteCounts &&
        node.directLeafCount > 0 &&
        node.totalLeafCount > node.directLeafCount
      ) {
        return `${node.directLeafCount} · ${node.totalLeafCount}`;
      }
      return node.totalNoteCount > 0 ? String(node.totalNoteCount) : "";
    }
    return node.directNoteCount > 0 ? String(node.directNoteCount) : "";
  });

  function handleSelect() {
    if (node.kind === "notebook") {
      store.selectTarget({ kind: "notebook", notebookId: node.notebookId });
    } else if (node.docId) {
      store.selectTarget({
        kind: "folder",
        notebookId: node.notebookId,
        docId: node.docId,
        path: node.path,
      });
    }
    if (store.config.navExpandMode === "click" && hasChildren) {
      if (store.isSinglePaneActive) {
        if (isCollapsed) store.expandNode(node.nodeId);
      } else {
        store.toggleCollapse(node.nodeId);
      }
    }
  }

  function handleDoubleClick() {
    if (store.config.navExpandMode === "doubleClick") {
      if (hasChildren) {
        store.toggleCollapse(node.nodeId);
      } else if (node.kind === "folder" && node.docId) {
        store.openDoc(node.docId);
      }
      return;
    }
    if (node.kind === "folder" && node.docId && !hasChildren) {
      store.openDoc(node.docId);
    }
  }

  function handleToggle(event: MouseEvent) {
    event.stopPropagation();
    store.toggleCollapse(node.nodeId);
  }

  function handleOpenFolderNote(event: MouseEvent) {
    event.stopPropagation();
    if (node.docId) {
      store.openDoc(node.docId);
    }
  }

  function handleContextMenu(event: MouseEvent) {
    openFolderNodeContextMenu(store, node, event);
  }

  function handleDragOver(event: DragEvent) {
    if (!store.draggingPayload && !event.dataTransfer?.types.includes("application/x-siyuan-nn-doc")) {
      return;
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

    void store.moveDocumentToTarget(payload, node.notebookId, node.path, node.docId);
  }
</script>

<div class="nn-tree-branch">
  <div
    class="nn-tree-row"
    class:is-selected={isSelected}
    class:is-drag-over={isDragOver}
    class:is-hidden-node={isHiddenNode}
    style="padding-left: {(store.isMobile ? 2 : 4) + depth * store.config.navIndent}px; {rowBarStyle}"
    role="treeitem"
    aria-selected={isSelected}
    aria-expanded={hasChildren ? !isCollapsed : undefined}
    tabindex="0"
    onclick={handleSelect}
    ondblclick={handleDoubleClick}
    oncontextmenu={handleContextMenu}
    ondragover={handleDragOver}
    ondragleave={handleDragLeave}
    ondrop={handleDrop}
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSelect();
      } else if (e.key === "ArrowRight" && hasChildren && isCollapsed) {
        e.preventDefault();
        store.toggleCollapse(node.nodeId);
      } else if (e.key === "ArrowLeft" && hasChildren && !isCollapsed) {
        e.preventDefault();
        store.toggleCollapse(node.nodeId);
      }
    }}
  >
    {#if hasChildren}
      <button
        type="button"
        class="nn-chevron-btn"
        aria-label="Toggle"
        onclick={handleToggle}
      >
        <svg class="nn-chevron-svg" class:is-collapsed={isCollapsed} viewBox="0 0 16 16" width="12" height="12">
          <path fill="currentColor" d="M4.2 5.5a.75.75 0 0 1 1.06 0L8 8.24l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 6.56a.75.75 0 0 1 0-1.06Z" />
        </svg>
      </button>
    {:else}
      <span class="nn-chevron-spacer"></span>
    {/if}

    <span class="nn-node-icon" style={iconColorStyle} aria-hidden="true">
      {#if node.icon.type === "emoji"}
        <span class="nn-emoji-icon">{node.icon.value}</span>
      {:else if node.kind === "notebook"}
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M3.5 2A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 12.5 2h-9ZM5 3.5h7.5v9H5v-9Zm-1.5 0H4v9h-.5a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5Z" />
        </svg>
      {:else}
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
        </svg>
      {/if}
    </span>

    <span class="nn-node-label" title={node.name}>
      {node.name || store.t("untitledNote")}
    </span>

    {#if isHiddenNode}
      <span class="nn-hidden-pill">{store.t("hiddenTag")}</span>
    {/if}

    {#if node.kind === "folder" && node.docId}
      <button
        type="button"
        class="nn-folder-note-btn"
        title={store.t("openFolderNote")}
        aria-label={store.t("openFolderNote")}
        onclick={handleOpenFolderNote}
      >
        <svg viewBox="0 0 16 16" width="12" height="12">
          <path fill="currentColor" d="M4 2.5A1.5 1.5 0 0 1 5.5 1h4.879a1.5 1.5 0 0 1 1.06.44l2.122 2.12A1.5 1.5 0 0 1 14 4.622V13.5A1.5 1.5 0 0 1 12.5 15h-7A1.5 1.5 0 0 1 4 13.5v-11ZM5.5 2.5v11h7V5H10a1 1 0 0 1-1-1V2.5H5.5Z" />
        </svg>
      </button>
    {/if}

    {#if displayCountText}
      <span class="nn-count-badge">{displayCountText}</span>
    {/if}
  </div>

  {#if hasChildren && !isCollapsed}
    <div
      class="nn-tree-children"
      class:has-guides={store.config.showIndentGuides}
      style="--nn-guide-x: {16 + depth * store.config.navIndent}px"
      role="group"
    >
      {#each node.children as child (child.nodeId)}
        <Self {store} node={child} depth={depth + 1} {rainbowColor} />
      {/each}
    </div>
  {/if}
</div>
