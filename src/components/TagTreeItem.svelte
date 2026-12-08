<script lang="ts">
  import Self from "./TagTreeItem.svelte";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { TagNode } from "../core/types";

  interface Props {
    store: NavigatorStore;
    tagNode: TagNode;
    depth?: number;
  }

  let { store, tagNode, depth = 0 }: Props = $props();

  let collapseKey = $derived(`tag:${tagNode.fullPath}`);
  let isCollapsed = $derived(store.isCollapsed(collapseKey));
  let hasChildren = $derived(tagNode.children.length > 0);
  let isSelected = $derived(
    store.selection.kind === "tag" && store.selection.tag === tagNode.fullPath
  );

  function handleSelect() {
    store.selectTarget({ kind: "tag", tag: tagNode.fullPath });
    if (store.config.navExpandMode === "click" && hasChildren) {
      if (store.isSinglePaneActive) {
        if (isCollapsed) store.toggleCollapse(collapseKey);
      } else {
        store.toggleCollapse(collapseKey);
      }
    }
  }

  function handleDoubleClick() {
    if (store.config.navExpandMode === "doubleClick" && hasChildren) {
      store.toggleCollapse(collapseKey);
    }
  }

  function handleToggle(event: MouseEvent) {
    event.stopPropagation();
    store.toggleCollapse(collapseKey);
  }
</script>

<div class="nn-tree-branch">
  <div
    class="nn-tree-row"
    class:is-selected={isSelected}
    style="padding-left: {8 + depth * 14}px"
    role="treeitem"
    aria-selected={isSelected}
    tabindex="0"
    onclick={handleSelect}
    ondblclick={handleDoubleClick}
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSelect();
      }
    }}
  >
    {#if hasChildren}
      <button type="button" class="nn-chevron-btn" aria-label="Toggle" onclick={handleToggle}>
        <svg class="nn-chevron-svg" class:is-collapsed={isCollapsed} viewBox="0 0 16 16" width="12" height="12">
          <path fill="currentColor" d="M4.2 5.5a.75.75 0 0 1 1.06 0L8 8.24l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 6.56a.75.75 0 0 1 0-1.06Z" />
        </svg>
      </button>
    {:else}
      <span class="nn-chevron-spacer"></span>
    {/if}

    <span class="nn-node-icon nn-tag-hash" aria-hidden="true">#</span>
    <span class="nn-node-label" title={tagNode.fullPath}>{tagNode.name}</span>
    <span class="nn-count-badge">{tagNode.count}</span>
  </div>

  {#if hasChildren && !isCollapsed}
    <div class="nn-tree-children" role="group">
      {#each tagNode.children as child (child.fullPath)}
        <Self {store} tagNode={child} depth={depth + 1} />
      {/each}
    </div>
  {/if}
</div>
