<script lang="ts">
  import type { Snippet } from "svelte";
  import FolderIconGlyph from "./FolderIconGlyph.svelte";
  import type { NavigatorStore } from "../core/store.svelte";
  import { UNIFORM_FOLDER_ICON_STYLES } from "../core/toolbarIcons";

  interface Props {
    store: NavigatorStore;
    /** Rows that are not folder-like (e.g. a star shortcut) opt out. */
    applyEffect?: boolean;
    size?: number;
    /** The unmodified SiYuan icon rendering, used for every non-effect mode. */
    children: Snippet;
  }

  let { store, applyEffect = true, size = 14, children }: Props = $props();

  // Effects are display-only: no icon attribute is ever written back to SiYuan.
  let uniformFolder = $derived(
    applyEffect && store.config.iconEffect === "uniformFolder"
  );
  let folderStyle = $derived(
    UNIFORM_FOLDER_ICON_STYLES.find(
      (style) => style.value === store.config.uniformFolderIconStyle
    ) ?? UNIFORM_FOLDER_ICON_STYLES[0]
  );
</script>

{#if uniformFolder}
  <FolderIconGlyph style={folderStyle} {size} />
{:else}
  {@render children()}
{/if}
