<script lang="ts">
  import type { Snippet } from "svelte";
  import FolderIconGlyph from "./FolderIconGlyph.svelte";
  import type { NavigatorStore } from "../core/store.svelte";
  import { UNIFORM_FOLDER_ICON_STYLES } from "../core/toolbarIcons";

  interface Props {
    store: NavigatorStore;
    /** Rows that are not folder-like (e.g. a star shortcut) opt out. */
    applyEffect?: boolean;
    /** Root notebooks use their own style when the distinctRoot effect is active. */
    isRoot?: boolean;
    size?: number;
    /** The unmodified SiYuan icon rendering, used for every non-effect mode. */
    children: Snippet;
  }

  let { store, applyEffect = true, isRoot = false, size = 14, children }: Props = $props();

  // Effects are display-only: no icon attribute is ever written back to SiYuan.
  let effectActive = $derived(
    applyEffect &&
      (store.config.iconEffect === "uniformFolder" ||
        store.config.iconEffect === "distinctRoot")
  );
  let useRootStyle = $derived(
    store.config.iconEffect === "distinctRoot" && isRoot
  );
  let activeStyleValue = $derived(
    useRootStyle
      ? store.config.rootFolderIconStyle
      : store.config.uniformFolderIconStyle
  );
  let folderStyle = $derived(
    UNIFORM_FOLDER_ICON_STYLES.find((style) => style.value === activeStyleValue) ??
      UNIFORM_FOLDER_ICON_STYLES[0]
  );
</script>

{#if effectActive}
  <FolderIconGlyph style={folderStyle} {size} />
{:else}
  {@render children()}
{/if}
