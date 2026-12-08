<script lang="ts">
  import type { FolderIconStyleDefinition } from "../core/types";

  interface Props {
    style: FolderIconStyleDefinition;
    size?: number;
  }

  let { style, size = 14 }: Props = $props();

  let outlined = $derived(style.mode === "stroke");
</script>

<svg
  class="nn-uniform-folder-icon"
  viewBox="0 0 16 16"
  width={size}
  height={size}
  fill={outlined ? "none" : "currentColor"}
  stroke={outlined ? "currentColor" : "none"}
  stroke-width={style.strokeWidth ?? 1.3}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={style.path} />
</svg>
