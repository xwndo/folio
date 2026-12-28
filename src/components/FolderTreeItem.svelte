<script lang="ts">
  import { onDestroy } from "svelte";
  import Self from "./FolderTreeItem.svelte";
  import DocIconGlyph from "./DocIconGlyph.svelte";
  import IconEffect from "./IconEffect.svelte";
  import { openDocContextMenu, openFolderNodeContextMenu, promptDeleteDoc } from "../core/actions";
  import {
    getNotebookTreeEntries,
    resolveTreeDropAction,
    type TreeDragDocInfo,
  } from "../core/mapper";
  import { UNIFORM_FOLDER_ICON_STYLES } from "../core/toolbarIcons";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DocItem, DragPayload, FolderNode } from "../core/types";

  interface Props {
    store: NavigatorStore;
    node: FolderNode;
    depth?: number;
    rainbowColor?: string;
  }

  let { store, node, depth = 0, rainbowColor = "" }: Props = $props();

  const DOC_MIME = "application/x-siyuan-nn-doc";
  const NOTEBOOK_MIME = "application/x-siyuan-nn-notebook";

  let isDragOver = $state(false);
  let dropPosition = $state<"before" | "after" | "into" | null>(null);
  let dragOverDocId = $state<string | null>(null);
  let dragOverDocPos = $state<"before" | "after" | "into" | null>(null);
  let autoExpandTimer: number | null = null;

  function clearAutoExpand() {
    if (autoExpandTimer !== null) {
      window.clearTimeout(autoExpandTimer);
      autoExpandTimer = null;
    }
  }

  onDestroy(() => {
    clearAutoExpand();
  });

  let isSelected = $derived.by(() => {
    const sel = store.selection;
    if (node.kind === "notebook") {
      return sel.kind === "notebook" && sel.notebookId === node.notebookId;
    }
    return sel.kind === "folder" && sel.docId === node.docId;
  });

  let isCollapsed = $derived(store.isCollapsed(node.nodeId));
  let treeEntries = $derived.by(() =>
    getNotebookTreeEntries(
      node,
      store.config.navSortBy,
      store.config.showNotebookDocsInTree
    )
  );
  let hasChildren = $derived(treeEntries.length > 0);
  let useUniformIcons = $derived(store.config.iconEffect !== "default");
  let folderStyle = $derived(
    UNIFORM_FOLDER_ICON_STYLES.find(
      (style) => style.value === store.config.uniformFolderIconStyle
    ) ?? UNIFORM_FOLDER_ICON_STYLES[0]
  );
  let docIconStrokeWidth = $derived(
    folderStyle.mode === "stroke" ? (folderStyle.strokeWidth ?? 1.3) : 1.3
  );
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

  function pointerRatio(event: DragEvent): number {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    return (event.clientY - rect.top) / Math.max(1, rect.height);
  }

  function isNotebookDrag(event: DragEvent): boolean {
    return Boolean(
      store.draggingNotebookId || event.dataTransfer?.types.includes(NOTEBOOK_MIME)
    );
  }

  function getDraggedDocs(payload: DragPayload | null): TreeDragDocInfo[] {
    if (!payload) return [];
    const ids = [payload.docId, ...(Array.isArray(payload.extraDocIds) ? payload.extraDocIds : [])];
    const result: TreeDragDocInfo[] = [];
    for (const id of ids) {
      const doc = store.treeData.docById.get(id);
      if (doc) result.push(doc);
    }
    return result;
  }

  function handleDragStart(event: DragEvent) {
    if (store.isMobile) return;
    if (node.kind === "notebook") {
      store.draggingNotebookId = node.notebookId;
      event.dataTransfer?.setData(NOTEBOOK_MIME, node.notebookId);
      event.dataTransfer?.setData("text/plain", node.name);
    } else if (node.docId) {
      const payload: DragPayload = {
        kind: "doc",
        docId: node.docId,
        notebookId: node.notebookId,
        path: node.path,
        title: node.name,
      };
      store.draggingPayload = payload;
      event.dataTransfer?.setData(DOC_MIME, JSON.stringify(payload));
      event.dataTransfer?.setData("text/plain", node.name);
    }
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  }

  function handleDragEnd() {
    clearAutoExpand();
    store.draggingPayload = null;
    store.draggingNotebookId = null;
  }

  function handleDragOver(event: DragEvent) {
    const notebookDrag = isNotebookDrag(event);
    const hasDocMime = Boolean(
      store.draggingPayload || event.dataTransfer?.types.includes(DOC_MIME)
    );
    if (!notebookDrag && !hasDocMime) return;

    const ratio = pointerRatio(event);
    let action: "before" | "after" | "into" | null = null;

    if (notebookDrag) {
      action = resolveTreeDropAction({
        dragKind: "notebook",
        sourceNotebookId: store.draggingNotebookId ?? undefined,
        targetKind: node.kind === "notebook" ? "notebook" : "folder",
        targetNotebookId: node.notebookId,
        pointerRatio: ratio,
      });
    } else if (store.draggingPayload) {
      const targetDoc =
        node.kind === "folder" && node.docId
          ? store.treeData.docById.get(node.docId)
          : undefined;
      action = resolveTreeDropAction({
        dragKind: "doc",
        sourceDocs: getDraggedDocs(store.draggingPayload),
        targetKind: node.kind === "notebook" ? "notebook" : "folder",
        targetNotebookId: node.notebookId,
        targetDoc,
        pointerRatio: ratio,
      });
    } else {
      action = "into";
    }

    if (!action) {
      isDragOver = false;
      dropPosition = null;
      clearAutoExpand();
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    dropPosition = action;
    isDragOver = true;

    if (action === "into" && hasChildren && isCollapsed) {
      if (autoExpandTimer === null) {
        autoExpandTimer = window.setTimeout(() => {
          autoExpandTimer = null;
          store.expandNode(node.nodeId);
        }, 600);
      }
    } else {
      clearAutoExpand();
    }
  }

  function handleDragLeave() {
    clearAutoExpand();
    isDragOver = false;
    dropPosition = null;
  }

  function handleDrop(event: DragEvent) {
    clearAutoExpand();
    const ratio = pointerRatio(event);
    isDragOver = false;
    dropPosition = null;

    if (isNotebookDrag(event)) {
      const sourceId =
        store.draggingNotebookId || event.dataTransfer?.getData(NOTEBOOK_MIME);
      store.draggingNotebookId = null;
      if (!sourceId) return;
      const action = resolveTreeDropAction({
        dragKind: "notebook",
        sourceNotebookId: sourceId,
        targetKind: node.kind === "notebook" ? "notebook" : "folder",
        targetNotebookId: node.notebookId,
        pointerRatio: ratio,
      });
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      void store.reorderNotebookToTarget(
        sourceId,
        node.notebookId,
        action === "after" ? "after" : "before"
      );
      return;
    }

    let payload: DragPayload | null = store.draggingPayload;
    if (!payload) {
      const raw = event.dataTransfer?.getData(DOC_MIME);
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

    const targetDoc =
      node.kind === "folder" && node.docId
        ? store.treeData.docById.get(node.docId)
        : undefined;
    const action = resolveTreeDropAction({
      dragKind: "doc",
      sourceDocs: getDraggedDocs(payload),
      targetKind: node.kind === "notebook" ? "notebook" : "folder",
      targetNotebookId: node.notebookId,
      targetDoc,
      pointerRatio: ratio,
    });
    if (!action) return;

    event.preventDefault();
    event.stopPropagation();

    if (action === "into") {
      void store.moveDocsToTarget(
        payload,
        node.notebookId,
        node.path,
        node.kind === "notebook" ? undefined : node.docId
      );
    } else if (node.kind === "folder" && node.docId) {
      void store.reorderDocsToTarget(payload, node.docId, action, true);
    }
  }

  function handleSelectDoc(doc: DocItem, splitRight = false) {
    store.selectTarget({
      kind: "doc",
      notebookId: doc.notebookId,
      docId: doc.id,
      path: doc.path,
    });
    store.openDoc(doc.id, splitRight);
  }

  function handleDocDragStart(event: DragEvent, doc: DocItem) {
    if (store.isMobile) return;
    const title = doc.title || store.t("untitledNote");
    const payload: DragPayload = {
      kind: "doc",
      docId: doc.id,
      notebookId: doc.notebookId,
      path: doc.path,
      title,
    };
    store.draggingPayload = payload;
    event.dataTransfer?.setData(DOC_MIME, JSON.stringify(payload));
    event.dataTransfer?.setData("text/plain", title);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  }

  function handleDocDragEnd() {
    clearAutoExpand();
    store.draggingPayload = null;
    dragOverDocId = null;
    dragOverDocPos = null;
  }

  function handleDocDragOver(event: DragEvent, doc: DocItem) {
    if (
      !store.draggingPayload &&
      !event.dataTransfer?.types.includes(DOC_MIME)
    ) {
      return;
    }
    const ratio = pointerRatio(event);
    const action = store.draggingPayload
      ? resolveTreeDropAction({
          dragKind: "doc",
          sourceDocs: getDraggedDocs(store.draggingPayload),
          targetKind: "doc",
          targetNotebookId: doc.notebookId,
          targetDoc: doc,
          pointerRatio: ratio,
        })
      : "into";

    if (!action) {
      if (dragOverDocId === doc.id) {
        dragOverDocId = null;
        dragOverDocPos = null;
      }
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    dragOverDocId = doc.id;
    dragOverDocPos = action;
  }

  function handleDocDragLeave(doc: DocItem) {
    if (dragOverDocId === doc.id) {
      dragOverDocId = null;
      dragOverDocPos = null;
    }
  }

  function handleDocDrop(event: DragEvent, doc: DocItem) {
    const ratio = pointerRatio(event);
    dragOverDocId = null;
    dragOverDocPos = null;

    let payload: DragPayload | null = store.draggingPayload;
    if (!payload) {
      const raw = event.dataTransfer?.getData(DOC_MIME);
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

    const action = resolveTreeDropAction({
      dragKind: "doc",
      sourceDocs: getDraggedDocs(payload),
      targetKind: "doc",
      targetNotebookId: doc.notebookId,
      targetDoc: doc,
      pointerRatio: ratio,
    });
    if (!action) return;

    event.preventDefault();
    event.stopPropagation();

    if (action === "into") {
      void store.moveDocsToTarget(payload, doc.notebookId, doc.path, doc.id);
    } else {
      void store.reorderDocsToTarget(payload, doc.id, action, true);
    }
  }
</script>

<div class="nn-tree-branch">
  <div
    class="nn-tree-row"
    class:is-selected={isSelected}
    class:is-drag-over={isDragOver && dropPosition === "into"}
    class:is-drop-before={dropPosition === "before"}
    class:is-drop-after={dropPosition === "after"}
    class:is-hidden-node={isHiddenNode}
    draggable={!store.isMobile}
    ondragstart={handleDragStart}
    ondragend={handleDragEnd}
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
      } else if (e.key === "Delete" && node.kind === "folder" && node.docId) {
        e.preventDefault();
        const folderDoc = store.treeData.docById.get(node.docId);
        if (folderDoc) promptDeleteDoc(store, folderDoc, true);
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
        <svg class="nn-chevron-svg" class:is-collapsed={isCollapsed} viewBox="0 0 16 16" width="18" height="18">
          <path d="M4.5 6.25 L8 9.75 L11.5 6.25" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    {:else}
      <span class="nn-chevron-spacer"></span>
    {/if}

    <span class="nn-node-icon" style={iconColorStyle} aria-hidden="true">
      <IconEffect {store} isRoot={node.kind === "notebook"}>
        {#if node.icon.type === "emoji"}
          <span class="nn-emoji-icon">{node.icon.value}</span>
        {:else if node.icon.type === "image"}
          <img class="nn-emoji-icon nn-doc-icon-img" src={node.icon.value} alt="" />
        {:else if node.kind === "notebook"}
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d="M3.5 2A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 12.5 2h-9ZM5 3.5h7.5v9H5v-9Zm-1.5 0H4v9h-.5a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5Z" />
          </svg>
        {:else}
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
          </svg>
        {/if}
      </IconEffect>
    </span>

    <span class="nn-node-label" title={node.name}>
      {node.name || store.t("untitledNote")}
    </span>

    {#if isHiddenNode}
      <span class="nn-hidden-pill">{store.t("hiddenTag")}</span>
    {/if}

    {#if !store.isMobile && node.kind === "folder" && node.docId}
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

  {#if hasChildren && !isCollapsed}
    <div
      class="nn-tree-children"
      class:has-guides={store.config.showIndentGuides}
      style="--nn-guide-x: {22 + depth * store.config.navIndent}px"
      role="group"
    >
      {#each treeEntries as entry (entry.kind === "folder" ? entry.node.nodeId : `doc:${entry.doc.id}`)}
        {#if entry.kind === "folder"}
          <Self {store} node={entry.node} depth={depth + 1} {rainbowColor} />
        {:else}
          {@const doc = entry.doc}
          {@const isDocHidden = store.isNodeHidden(doc.id)}
          {@const isDocSelected = store.selection.kind === "doc" && store.selection.docId === doc.id}
          <div
            class="nn-tree-row nn-tree-doc-row"
            class:is-selected={isDocSelected}
            class:is-hidden-node={isDocHidden}
            class:is-drag-over={dragOverDocId === doc.id && dragOverDocPos === "into"}
            class:is-drop-before={dragOverDocId === doc.id && dragOverDocPos === "before"}
            class:is-drop-after={dragOverDocId === doc.id && dragOverDocPos === "after"}
            draggable={!store.isMobile}
            style="padding-left: {(store.isMobile ? 2 : 4) + (depth + 1) * store.config.navIndent}px"
            role="treeitem"
            aria-selected={isDocSelected}
            tabindex="0"
            onclick={() => handleSelectDoc(doc, false)}
            oncontextmenu={(e) => openDocContextMenu(store, doc, e)}
            ondragstart={(e) => handleDocDragStart(e, doc)}
            ondragend={handleDocDragEnd}
            ondragover={(e) => handleDocDragOver(e, doc)}
            ondragleave={() => handleDocDragLeave(doc)}
            ondrop={(e) => handleDocDrop(e, doc)}
            onkeydown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleSelectDoc(doc, e.ctrlKey || e.metaKey);
              } else if (e.key === "Delete") {
                e.preventDefault();
                promptDeleteDoc(store, doc, true);
              }
            }}
          >
            <span class="nn-chevron-spacer"></span>
            <span class="nn-node-icon nn-tree-doc-icon" aria-hidden="true">
              {#if useUniformIcons}
                <DocIconGlyph strokeWidth={docIconStrokeWidth} size={14} />
              {:else if doc.icon.type === "emoji"}
                <span class="nn-emoji-icon">{doc.icon.value}</span>
              {:else if doc.icon.type === "image"}
                <img class="nn-emoji-icon nn-doc-icon-img" src={doc.icon.value} alt="" />
              {:else}
                <svg viewBox="0 0 16 16" width="14" height="14">
                  <path fill="currentColor" d="M3.5 1.5A1.5 1.5 0 0 0 2 3v10a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 14 13V5.621a1.5 1.5 0 0 0-.44-1.06l-2.121-2.122A1.5 1.5 0 0 0 10.379 2H3.5v-.5Zm0 1.5h6v2.5A1.5 1.5 0 0 0 11 7h1.5v6h-9V3Z" />
                </svg>
              {/if}
            </span>
            <span class="nn-node-label" title={doc.title}>
              {doc.title || store.t("untitledNote")}
            </span>
            {#if isDocHidden}
              <span class="nn-hidden-pill">{store.t("hiddenTag")}</span>
            {/if}
            {#if store.config.showNoteCount && doc.subFileCount > 0}
              <span class="nn-count-badge">{doc.subFileCount}</span>
            {/if}
            {#if store.isMobile}
              <button
                type="button"
                class="nn-mobile-more-btn"
                title={store.t("moreActions")}
                aria-label={store.t("moreActions")}
                onclick={(e) => openDocContextMenu(store, doc, e)}
              >
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path fill="currentColor" d="M8 3.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Zm0 3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Z" />
                </svg>
              </button>
            {/if}
          </div>
        {/if}
      {/each}
    </div>
  {/if}
</div>
