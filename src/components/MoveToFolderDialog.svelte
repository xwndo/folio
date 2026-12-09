<script lang="ts">
  import type { NavigatorStore } from "../core/store.svelte";
  import type { FolderNode } from "../core/types";

  interface Props {
    store: NavigatorStore;
    onClose: () => void;
  }
  let { store, onClose }: Props = $props();

  interface MoveTarget {
    key: string;
    label: string;
    hint: string;
    notebookId: string;
    path: string;
    docId?: string;
    depth: number;
    isNotebook: boolean;
  }

  let query = $state("");
  let busy = $state(false);

  let entries = $derived.by<MoveTarget[]>(() => {
    const list: MoveTarget[] = [];
    const walk = (nodes: FolderNode[], depth: number) => {
      for (const node of nodes) {
        list.push({
          key: node.nodeId,
          label: node.name || store.t("untitledNote"),
          hint: node.kind === "notebook" ? "" : node.hpath || "",
          notebookId: node.notebookId,
          path: node.path,
          docId: node.kind === "notebook" ? undefined : node.docId,
          depth,
          isNotebook: node.kind === "notebook",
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

  async function pick(entry: MoveTarget) {
    if (busy) return;
    busy = true;
    await store.moveSelectedDocsTo(entry.notebookId, entry.path, entry.docId);
    onClose();
  }
</script>

<div class="nn-move-dialog">
  <input
    type="text"
    class="nn-move-dialog-search b3-text-field"
    placeholder={store.t("moveToFolderSearch")}
    bind:value={query}
    onkeydown={(e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Enter" && entries.length > 0) {
        e.preventDefault();
        void pick(entries[0]);
      }
    }}
  />

  <div class="nn-move-dialog-list" role="listbox" aria-label={store.t("moveToFolderTitle")}>
    {#each entries as entry (entry.key)}
      <button
        type="button"
        class="nn-move-dialog-item"
        style="padding-left: {8 + entry.depth * 16}px"
        disabled={busy}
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
      </button>
    {:else}
      <div class="nn-move-dialog-empty">{store.t("moveToFolderEmpty")}</div>
    {/each}
  </div>

  <div class="nn-move-dialog-footer">
    <span class="nn-move-dialog-count">
      {store.t("selectedCount", { count: store.selectedDocCount })}
    </span>
    <button type="button" class="b3-button b3-button--outline" onclick={onClose}>
      {store.t("cancel")}
    </button>
  </div>
</div>
