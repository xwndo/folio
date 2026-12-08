<script lang="ts">
  import DocIconGlyph from "./DocIconGlyph.svelte";
  import { openDocContextMenu } from "../core/actions";
  import { formatRelativeTime } from "../core/mapper";
  import type { NavigatorStore } from "../core/store.svelte";
  import type { DocItem, DragPayload } from "../core/types";
  import { UNIFORM_FOLDER_ICON_STYLES } from "../core/toolbarIcons";

  interface Props {
    store: NavigatorStore;
    doc: DocItem;
  }

  let { store, doc }: Props = $props();

  const DOC_MIME = "application/x-siyuan-nn-doc";

  let imageFailed = $state(false);
  let dropPosition = $state<"before" | "after" | null>(null);

  let isActive = $derived(store.activeDocId === doc.id);
  let effective = $derived(store.effectiveAppearance);
  let isCompact = $derived(effective.mode === "compact");
  let showThumbnail = $derived(
    !isCompact && store.config.showFeatureImage && Boolean(doc.featureImageUrl) && !imageFailed
  );
  let uniformFolder = $derived(store.config.iconEffect === "uniformFolder");
  let folderStyle = $derived(
    UNIFORM_FOLDER_ICON_STYLES.find(
      (style) => style.value === store.config.uniformFolderIconStyle
    ) ?? UNIFORM_FOLDER_ICON_STYLES[0]
  );
  // The uniform effect supplies an icon even for documents without a native one.
  let showDocIcon = $derived(
    store.config.showDocIcons && (uniformFolder || doc.icon.type !== "none")
  );
  let docIconStrokeWidth = $derived(
    folderStyle.mode === "stroke" ? (folderStyle.strokeWidth ?? 1.3) : 1.3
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

  function handleDragOver(event: DragEvent) {
    if (
      !store.draggingPayload &&
      !event.dataTransfer?.types.includes(DOC_MIME)
    ) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    dropPosition = event.clientY - rect.top < rect.height / 2 ? "before" : "after";
  }

  function handleDragLeave() {
    dropPosition = null;
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    const position = dropPosition ?? "after";
    dropPosition = null;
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
    void store.reorderDocToTarget(payload, doc.id, position);
  }
</script>

<div
  class="nn-note-card"
  class:is-active={isActive}
  class:is-pinned={doc.isPinned}
  class:is-compact={isCompact}
  class:is-drop-before={dropPosition === "before"}
  class:is-drop-after={dropPosition === "after"}
  data-doc-id={doc.id}
  role="option"
  aria-selected={isActive}
  tabindex="0"
  draggable={!store.isMobile}
  onclick={handleOpen}
  oncontextmenu={handleContextMenu}
  ondragstart={handleDragStart}
  ondragend={handleDragEnd}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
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

        {#if showDocIcon}
          {#if uniformFolder}
            <DocIconGlyph strokeWidth={docIconStrokeWidth} size={14} />
          {:else if doc.icon.type === "emoji"}
            <span class="nn-card-emoji" aria-hidden="true">{doc.icon.value}</span>
          {:else if doc.icon.type === "image"}
            <img
              class="nn-card-emoji nn-doc-icon-img"
              src={doc.icon.value}
              alt=""
              aria-hidden="true"
            />
          {/if}
        {/if}

        <span class="nn-card-title" class:is-multiline={effective.titleRows > 1} title={doc.hpath}>
          {doc.title || store.t("untitledNote")}
          {#if inlineCountText}
            <span class="nn-inline-text-count">{inlineCountText}</span>
          {/if}
        </span>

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
