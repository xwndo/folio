<script lang="ts">
  import { UNIFORM_DOC_ICON_PATH } from "../core/toolbarIcons";

  interface Props {
    /** Line weight follows the selected uniform folder style. */
    strokeWidth?: number;
    size?: number;
  }

  let { strokeWidth = 1.3, size = 14 }: Props = $props();
</script>

<svg
  class="nn-uniform-doc-icon"
  viewBox="0 0 16 16"
  width={size}
  height={size}
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={UNIFORM_DOC_ICON_PATH} />
</svg>
