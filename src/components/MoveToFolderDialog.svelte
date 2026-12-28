<script lang="ts">
  import { onMount } from "svelte";
  import { evaluateTransferTarget } from "../core/mapper";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DocItem, FolderNode } from "../core/types";

  interface Props {
    store: NavigatorStore;
    mode: "move" | "copy";
    docs: DocItem[];
    onClose: () => void;
  }
  let { store, mode, docs, onClose }: Props = $props();

  interface MoveTarget {
    key: string;
    label: string;
    hint: string;
    notebookId: string;
    path: string;
    docId?: string;
    ancestorIds: string[];
    depth: number;
    isNotebook: boolean;
    allowed: boolean;
    isCurrentParent: boolean;
    reason?: "self" | "descendant" | "sameParent";
  }

  let query = $state("");
  let busy = $state(false);
  let searchInputEl: HTMLInputElement | undefined = $state();

  onMount(() => {
    if (!store.isMobile) {
      searchInputEl?.focus();
    }
  });

  let sharedCurrentParent = $derived.by(() => {
    if (docs.length === 0) return null;
    const firstNb = docs[0].notebookId;
    const firstParent = docs[0].parentDocId ?? null;
    if (!docs.every((d) => d.notebookId === firstNb && (d.parentDocId ?? null) === firstParent)) {
      return null;
    }
    const parentDoc = firstParent ? store.treeData.docById.get(firstParent) : undefined;
    return {
      notebookId: firstNb,
      path: parentDoc ? parentDoc.path : "/",
      docId: parentDoc?.id,
    };
  });

  let entries = $derived.by<MoveTarget[]>(() => {
    const list: MoveTarget[] = [];
    const walk = (nodes: FolderNode[], depth: number) => {
      for (const node of nodes) {
        const docId = node.kind === "notebook" ? undefined : node.docId;
        const ancestorIds = docId ? (store.treeData.docById.get(docId)?.ancestorIds ?? []) : [];
        const evaluation = evaluateTransferTarget(
          docs,
          { notebookId: node.notebookId, docId, ancestorIds },
          mode
        );
        list.push({
          key: node.nodeId,
          label: node.name || store.t("untitledNote"),
          hint: node.kind === "notebook" ? "" : node.hpath || "",
          notebookId: node.notebookId,
          path: node.path,
          docId,
          ancestorIds,
          depth,
          isNotebook: node.kind === "notebook",
          allowed: evaluation.allowed,
          isCurrentParent: evaluation.isCurrentParent,
          reason: evaluation.reason,
        });
        walk(node.children, depth + 1);
      }
    };
    walk(store.treeData.notebookNodes, 0);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (entry) =>
        entry.label.toLowerCase().includes(q) || entry.hint.toLowerCase().includes(q)
    );
  });

  let summaryText = $derived.by(() => {
    if (busy) {
      return mode === "copy" ? store.t("copyingInProgress") : store.t("movingInProgress");
    }
    if (docs.length === 1) {
      const title = docs[0].title || store.t("untitledNote");
      return store.t(
        mode === "copy" ? "transferSingleCopyHint" : "transferSingleMoveHint",
        { title }
      );
    }
    return store.t("selectedCount", { count: docs.length });
  });

  async function pickTarget(target: { notebookId: string; path: string; docId?: string }) {
    if (busy) return;
    busy = true;
    try {
      if (mode === "copy") {
        await store.copyDocsToTarget(docs, target.notebookId, target.path, target.docId);
      } else {
        await store.moveSpecificDocsTo(docs, target.notebookId, target.path, target.docId);
      }
      onClose();
    } finally {
      busy = false;
    }
  }

  async function pick(entry: MoveTarget) {
    if (busy || !entry.allowed) return;
    await pickTarget(entry);
  }
</script>

<div class="nn-move-dialog" class:is-mobile={store.isMobile}>
  <input
    type="text"
    class="nn-move-dialog-search b3-text-field"
    placeholder={store.t("moveToFolderSearch")}
    bind:this={searchInputEl}
    bind:value={query}
    onkeydown={(e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Enter") {
        const firstAllowed = entries.find((entry) => entry.allowed);
        if (firstAllowed) {
          e.preventDefault();
          void pick(firstAllowed);
        }
      }
    }}
  />

  {#if mode === "copy" && sharedCurrentParent && !query.trim()}
    <button
      type="button"
      class="nn-move-dialog-quick-btn"
      disabled={busy}
      onclick={() => void pickTarget(sharedCurrentParent)}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path fill="currentColor" d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z" />
        <path fill="currentColor" d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z" />
      </svg>
      <span>{store.t("copyToCurrentFolder")}</span>
    </button>
  {/if}

  <div
    class="nn-move-dialog-list"
    role="listbox"
    aria-label={mode === "copy" ? store.t("copyToFolderTitle") : store.t("moveToFolderTitle")}
  >
    {#each entries as entry (entry.key)}
      <button
        type="button"
        class="nn-move-dialog-item"
        class:is-disabled={!entry.allowed}
        style="padding-left: {8 + entry.depth * 16}px"
        disabled={busy || !entry.allowed}
        onclick={() => void pick(entry)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          {#if entry.isNotebook}
            <path fill="currentColor" d="M3.5 2A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14h9a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 12.5 2h-9ZM5 3.5h7.5v9H5v-9Zm-1.5 0H4v9h-.5a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5Z" />
          {:else}
            <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
          {/if}
        </svg>
        <span class="nn-move-dialog-label">{entry.label}</span>
        {#if entry.hint && entry.hint !== entry.label}
          <span class="nn-move-dialog-hint">{entry.hint}</span>
        {/if}
        {#if entry.isCurrentParent}
          <span class="nn-move-dialog-badge">{store.t("transferTargetCurrent")}</span>
        {:else if !entry.allowed}
          <span class="nn-move-dialog-badge is-blocked">{store.t("transferTargetBlocked")}</span>
        {/if}
      </button>
    {:else}
      <div class="nn-move-dialog-empty">{store.t("moveToFolderEmpty")}</div>
    {/each}
  </div>

  <div class="nn-move-dialog-footer">
    <span class="nn-move-dialog-count" title={summaryText}>
      {summaryText}
    </span>
    <button type="button" class="b3-button b3-button--outline" disabled={busy} onclick={onClose}>
      {store.t("cancel")}
    </button>
  </div>
</div>
