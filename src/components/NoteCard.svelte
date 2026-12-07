<script lang="ts">
  import { openDocContextMenu } from "../core/actions";
  import { formatRelativeTime } from "../core/mapper";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DocItem, DragPayload } from "../core/types";

  interface Props {
    store: NavigatorStore;
    doc: DocItem;
  }

  let { store, doc }: Props = $props();

  let imageFailed = $state(false);

  let isActive = $derived(store.activeDocId === doc.id);
  let effective = $derived(store.effectiveAppearance);
  let isCompact = $derived(effective.mode === "compact");
  let showThumbnail = $derived(
    !isCompact && store.config.showFeatureImage && Boolean(doc.featureImageUrl) && !imageFailed
  );
  let inlineCountText = $derived.by(() => {
    if (effective.textCount === "none" || !doc.textStats) return "";
    const val = effective.textCount === "words" ? doc.textStats.words : doc.textStats.chars;
    return val > 0 ? `(${val})` : "";
  });

  $effect(() => {
    void doc.featureImageUrl;
    imageFailed = false;
  });

  let dateLabel = $derived.by(() => {
    const raw =
      store.config.sortBy.startsWith("created") ? doc.created || doc.updated : doc.updated;
    return formatRelativeTime(raw, new Date(), {
      today: store.t("today"),
      yesterday: store.t("yesterday"),
    });
  });

  function handleOpen(event: MouseEvent) {
    const splitRight = event.ctrlKey || event.metaKey;
    store.openDoc(doc.id, splitRight);
  }

  function handleDrillDown(event: MouseEvent) {
    event.stopPropagation();
    store.expandNode(`nb:${doc.notebookId}`);
    store.selectTarget({
      kind: "folder",
      notebookId: doc.notebookId,
      docId: doc.id,
      path: doc.path,
    });
  }

  function handleTagClick(event: MouseEvent, tag: string) {
    event.stopPropagation();
    store.selectTarget({ kind: "tag", tag });
  }

  function handleContextMenu(event: MouseEvent) {
    openDocContextMenu(store, doc, event);
  }

  function handleDragStart(event: DragEvent) {
    const payload: DragPayload = {
      kind: "doc",
      docId: doc.id,
      notebookId: doc.notebookId,
      path: doc.path,
      title: doc.title || store.t("untitledNote"),
    };
    store.draggingPayload = payload;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("application/x-siyuan-nn-doc", JSON.stringify(payload));
      event.dataTransfer.setData("text/plain", payload.title);
    }
  }

  function handleDragEnd() {
    store.draggingPayload = null;
  }
</script>

<div
  class="nn-note-card"
  class:is-active={isActive}
  class:is-pinned={doc.isPinned}
  class:is-compact={isCompact}
  data-doc-id={doc.id}
  role="option"
  aria-selected={isActive}
  tabindex="0"
  draggable={!store.isMobile}
  onclick={handleOpen}
  oncontextmenu={handleContextMenu}
  ondragstart={handleDragStart}
  ondragend={handleDragEnd}
  onkeydown={(e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      store.openDoc(doc.id, e.ctrlKey || e.metaKey);
    }
  }}
>
  <div class="nn-card-layout">
    <div class="nn-card-main">
      <div class="nn-card-title-row">
        {#if doc.isPinned}
          <span class="nn-pin-indicator" title={store.t("pinnedNotes")} aria-hidden="true">
            <svg viewBox="0 0 16 16" width="12" height="12">
              <path fill="currentColor" d="M9.828 1.672a.75.75 0 0 1 1.06 0l3.44 3.44a.75.75 0 0 1-.275 1.233l-2.646.882-.74 2.957a.75.75 0 0 1-1.258.348L7.28 8.404l-3.75 3.75a.75.75 0 0 1-1.06-1.06l3.75-3.75-2.128-2.129a.75.75 0 0 1 .348-1.258l2.957-.74.882-2.646a.75.75 0 0 1 1.233-.275l.316.376Z" />
            </svg>
          </span>
        {/if}

        {#if doc.icon.type === "emoji"}
          <span class="nn-card-emoji" aria-hidden="true">{doc.icon.value}</span>
        {/if}

        <span class="nn-card-title" class:is-multiline={!isCompact && effective.titleRows > 1} title={doc.hpath}>
          {doc.title || store.t("untitledNote")}
          {#if inlineCountText}
            <span class="nn-inline-text-count">{inlineCountText}</span>
          {/if}
        </span>

        {#if store.config.showQuickActions}
          <span class="nn-quick-actions">
            <button
              type="button"
              class="nn-quick-btn"
              title={doc.isPinned ? store.t("unpinNote") : store.t("pinNote")}
              aria-label={doc.isPinned ? store.t("unpinNote") : store.t("pinNote")}
              onclick={(e) => {
                e.stopPropagation();
                void store.togglePin(doc);
              }}
            >
              <svg viewBox="0 0 16 16" width="11" height="11">
                <path fill="currentColor" d="M9.828 1.672a.75.75 0 0 1 1.06 0l3.44 3.44a.75.75 0 0 1-.275 1.233l-2.646.882-.74 2.957a.75.75 0 0 1-1.258.348L7.28 8.404l-3.75 3.75a.75.75 0 0 1-1.06-1.06l3.75-3.75-2.128-2.129a.75.75 0 0 1 .348-1.258l2.957-.74.882-2.646a.75.75 0 0 1 1.233-.275l.316.376Z" />
              </svg>
            </button>
            <button
              type="button"
              class="nn-quick-btn"
              title={store.t("openInSplitRight")}
              aria-label={store.t("openInSplitRight")}
              onclick={(e) => {
                e.stopPropagation();
                store.openDoc(doc.id, true);
              }}
            >
              <svg viewBox="0 0 16 16" width="11" height="11">
                <path fill="currentColor" d="M2 3.5A1.5 1.5 0 0 1 3.5 2h9A1.5 1.5 0 0 1 14 3.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12.5v-9Zm1.5 0v9h4v-9h-4Zm5.5 0v9h3.5v-9H9Z" />
              </svg>
            </button>
            <button
              type="button"
              class="nn-quick-btn"
              title={store.t("quickActionReveal")}
              aria-label={store.t("quickActionReveal")}
              onclick={(e) => {
                e.stopPropagation();
                store.revealDoc(doc.id, false);
              }}
            >
              <svg viewBox="0 0 16 16" width="11" height="11">
                <path fill="currentColor" d="M8 1.5a.75.75 0 0 1 .75.75v1.31a4.5 4.5 0 0 1 3.69 3.69h1.31a.75.75 0 0 1 0 1.5h-1.31a4.5 4.5 0 0 1-3.69 3.69v1.31a.75.75 0 0 1-1.5 0v-1.31a4.5 4.5 0 0 1-3.69-3.69H2.25a.75.75 0 0 1 0-1.5h1.31a4.5 4.5 0 0 1 3.69-3.69V2.25A.75.75 0 0 1 8 1.5ZM8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
              </svg>
            </button>
          </span>
        {/if}

        {#if isCompact && store.config.showDate && dateLabel}
          <span class="nn-card-date">{dateLabel}</span>
        {/if}

        {#if doc.subFileCount > 0}
          <button
            type="button"
            class="nn-subdoc-pill"
            title={store.t("subdocsCount", { count: doc.subFileCount })}
            onclick={handleDrillDown}
          >
            <svg viewBox="0 0 16 16" width="11" height="11">
              <path fill="currentColor" d="M1.75 3A1.75 1.75 0 0 0 0 4.75v6.5C0 12.216.784 13 1.75 13h12.5A1.75 1.75 0 0 0 16 11.25v-5.5A1.75 1.75 0 0 0 14.25 4H7.53a.25.25 0 0 1-.18-.076L6.428 3.07A1.75 1.75 0 0 0 5.19 2.55H1.75V3Z" />
            </svg>
            <span>{doc.subFileCount}</span>
          </button>
        {/if}
      </div>

      {#if !isCompact && store.config.showPreview && doc.preview}
        <div class="nn-card-preview">{doc.preview}</div>
      {/if}

      {#if !isCompact && ((store.config.showDate && dateLabel) || (store.config.showTaskProgress && doc.taskProgress) || (store.config.showTags && doc.tags.length > 0))}
        <div class="nn-card-meta">
          {#if store.config.showDate && dateLabel}
            <span class="nn-card-date">{dateLabel}</span>
          {/if}

          {#if store.config.showTaskProgress && doc.taskProgress}
            <span
              class="nn-task-pill"
              class:is-complete={doc.taskProgress.done === doc.taskProgress.total}
            >
              ☑ {doc.taskProgress.done}/{doc.taskProgress.total}
            </span>
          {/if}

          {#if store.config.showTags && doc.tags.length > 0}
            <div class="nn-card-tags">
              {#each doc.tags.slice(0, 3) as tag (tag)}
                <button
                  type="button"
                  class="nn-tag-pill"
                  onclick={(e) => handleTagClick(e, tag)}
                >
                  #{tag}
                </button>
              {/each}
              {#if doc.tags.length > 3}
                <span class="nn-tag-more">+{doc.tags.length - 3}</span>
              {/if}
            </div>
          {/if}
        </div>
      {/if}
    </div>

    {#if showThumbnail}
      <div class="nn-card-thumb">
        <img
          src={doc.featureImageUrl}
          alt=""
          loading="lazy"
          onerror={() => (imageFailed = true)}
        />
      </div>
    {/if}
  </div>
</div>
