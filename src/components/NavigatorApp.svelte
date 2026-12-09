<script lang="ts">
  import { onMount } from "svelte";
  import NavTreePane from "./NavTreePane.svelte";
  import NoteListPane from "./NoteListPane.svelte";
  import {
    clampSwipeDelta,
    computeSinglePaneProgress,
    decideSwipeTarget,
    getCompactFontSize,
    getNavFontSize,
    getToolbarHeight,
  } from "../core/mapper";
  import type { NavigatorStore } from "../core/store.svelte";

  interface Props {
    store: NavigatorStore;
  }

  let { store }: Props = $props();

  let rootEl: HTMLDivElement | undefined = $state();
  let isResizing = $state(false);
  let containerWidth = $state(360);
  let isSwiping = $state(false);
  let swipeOffsetPx = $state(0);
  let suppressTransition = $state(false);
  let prevSinglePane: boolean | null = null;
  let dragStartPos = 0;
  let dragStartSize = 215;

  const compactThreshold = () =>
    store.isMobile
      ? Math.max(store.config.narrowBreakpoint, 600)
      : store.config.narrowBreakpoint;

  let isVertical = $derived(
    !store.isSinglePaneActive && store.config.dualPaneOrientation === "vertical"
  );

  let singlePaneProgress = $derived.by(() =>
    computeSinglePaneProgress(store.mobileView, swipeOffsetPx, containerWidth)
  );

  let leftColStyle = $derived.by(() => {
    if (store.isSinglePaneActive) {
      const tx = (-singlePaneProgress * 30).toFixed(3);
      const opacity = (1 - singlePaneProgress * 0.22).toFixed(3);
      return `transform: translate3d(${tx}%, 0, 0); opacity: ${opacity};`;
    }
    return isVertical
      ? `width: 100%; height: ${store.config.topPaneHeight}px`
      : `width: ${store.config.leftPaneWidth}px; height: 100%`;
  });

  let middleColStyle = $derived.by(() => {
    if (store.isSinglePaneActive) {
      const tx = ((1 - singlePaneProgress) * 100).toFixed(3);
      return `transform: translate3d(${tx}%, 0, 0);`;
    }
    return "";
  });

  let shellStyle = $derived(
    [
      `--nn-nav-item-height: ${store.config.navItemHeight}px`,
      `--nn-nav-toolbar-icon-size: ${store.config.navToolbarIconSize}px`,
      `--nn-nav-toolbar-icon-gap: ${store.config.navToolbarIconGap}px`,
      `--nn-nav-toolbar-height: ${getToolbarHeight(
        store.config.navToolbarHeight,
        store.config.navToolbarIconSize
      )}px`,
      `--nn-list-toolbar-icon-size: ${store.config.listToolbarIconSize}px`,
      `--nn-list-toolbar-icon-gap: ${store.config.listToolbarIconGap}px`,
      `--nn-list-toolbar-height: ${getToolbarHeight(
        store.config.listToolbarHeight,
        store.config.listToolbarIconSize
      )}px`,
      `--nn-nav-indent: ${store.config.navIndent}px`,
      `--nn-nav-font-size: ${getNavFontSize(
        store.config.navFontSize,
        store.config.navItemHeight,
        store.config.navItemHeightScaleText
      )}px`,
      `--nn-nav-line-height: ${store.config.navLineHeight}`,
      `--nn-list-font-size: ${store.config.listFontSize}px`,
      `--nn-compact-item-height: ${store.config.compactItemHeight}px`,
      `--nn-compact-font-size: ${getCompactFontSize(
        store.config.listFontSize,
        store.config.compactItemHeight,
        store.config.compactItemHeightScaleText
      )}px`,
      `--nn-list-indent: ${store.config.listIndent}px`,
      `--nn-list-guide-display: ${store.config.listShowIndentGuides ? "block" : "none"}`,
      `--nn-preview-lines: ${store.effectiveAppearance.previewRows}`,
      `--nn-title-lines: ${store.effectiveAppearance.titleRows}`,
      `--nn-thumb-size: ${store.config.featureImageSize}px`,
      `--nn-ui-scale: ${store.config.uiScale / 100}`,
      `--nn-accent: ${store.config.accentColor || "var(--b3-theme-primary)"}`,
    ].join("; ")
  );

  function shouldIgnoreTouchStart(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    if (
      target.closest(
        'input, textarea, select, [contenteditable="true"], [data-no-swipe]'
      )
    ) {
      return true;
    }
    let cur: Element | null = target;
    while (cur && cur !== rootEl) {
      if (cur.scrollWidth > cur.clientWidth + 4) {
        const style = window.getComputedStyle(cur);
        if (style.overflowX === "auto" || style.overflowX === "scroll") {
          return true;
        }
      }
      cur = cur.parentElement;
    }
    return false;
  }

  onMount(() => {
    void store.init();

    if (!rootEl) return;
    const el = rootEl;

    const ensureMobileHeight = () => {
      if (!store.isMobile) {
        if (el.style.minHeight) el.style.minHeight = "";
        return;
      }
      if (el.closest(".fn__none")) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      if (rect.height < 120) {
        const parentH = el.parentElement?.clientHeight ?? 0;
        const winAvail = Math.max(0, window.innerHeight - rect.top);
        const safeH = Math.max(320, Math.round(parentH || winAvail || 480));
        el.style.minHeight = `${safeH}px`;
      } else if (el.style.minHeight && el.parentElement && el.parentElement.clientHeight >= 120) {
        el.style.minHeight = "";
      }
    };

    const updateWidth = (w?: number) => {
      const measured = w !== undefined ? w : el.getBoundingClientRect().width;
      if (measured <= 0) {
        if (store.isMobile) {
          store.isCompactMode = true;
        }
        return;
      }
      containerWidth = measured;
      store.isCompactMode = measured < compactThreshold();
      ensureMobileHeight();
    };
    updateWidth();
    const rafId = window.requestAnimationFrame(() => updateWidth());

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === el) {
          updateWidth(entry.contentRect.width);
        } else {
          updateWidth();
        }
      }
    });
    observer.observe(el);
    if (el.parentElement) {
      observer.observe(el.parentElement);
    }

    const hostAttrObserver = el.parentElement
      ? new MutationObserver(() => {
          updateWidth();
        })
      : null;
    if (hostAttrObserver && el.parentElement) {
      hostAttrObserver.observe(el.parentElement, {
        attributes: true,
        attributeFilter: ["class", "style"],
      });
    }

    let touchStartX = 0;
    let touchStartY = 0;
    let prevTouchX = 0;
    let prevTouchTime = 0;
    let velocityX = 0;
    let gestureState: "idle" | "undecided" | "horizontal" | "vertical" | "passthrough" = "idle";

    const resetGesture = () => {
      gestureState = "idle";
      isSwiping = false;
      swipeOffsetPx = 0;
      velocityX = 0;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (!store.isSinglePaneActive || e.touches.length !== 1) {
        resetGesture();
        return;
      }
      if (shouldIgnoreTouchStart(e.target)) {
        resetGesture();
        return;
      }
      if (store.mobileView === "nav") {
        e.stopPropagation();
      }
      const touch = e.touches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      prevTouchX = touch.clientX;
      prevTouchTime = performance.now();
      velocityX = 0;
      gestureState = "undecided";
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (gestureState === "idle" || gestureState === "passthrough") return;
      if (gestureState === "vertical") {
        e.stopPropagation();
        return;
      }
      if (!store.isSinglePaneActive || e.touches.length !== 1) {
        resetGesture();
        return;
      }

      const touch = e.touches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;

      if (gestureState === "undecided") {
        if (store.mobileView === "nav") {
          e.stopPropagation();
        }
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          // In list view, let left-swipe (dx < 0) bubble to SiYuan to close sidebar back to editor.
          if (store.mobileView === "list" && dx < 0) {
            gestureState = "passthrough";
            isSwiping = false;
            return;
          }
          gestureState = "horizontal";
          isSwiping =
            (store.mobileView === "list" && dx > 0) ||
            (store.mobileView === "nav" && dx < 0);
        } else {
          gestureState = "vertical";
          e.stopPropagation();
          return;
        }
      }

      if (gestureState === "horizontal") {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();

        if (isSwiping) {
          const now = performance.now();
          const dt = Math.max(1, now - prevTouchTime);
          const instantVelocity = (touch.clientX - prevTouchX) / dt;
          velocityX = velocityX * 0.6 + instantVelocity * 0.4;
          prevTouchX = touch.clientX;
          prevTouchTime = now;

          swipeOffsetPx = clampSwipeDelta(store.mobileView, dx, containerWidth);
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (gestureState === "horizontal") {
        e.stopPropagation();
        if (isSwiping && e.type === "touchend") {
          store.mobileView = decideSwipeTarget({
            currentView: store.mobileView,
            deltaX: swipeOffsetPx,
            velocityX,
            containerWidth,
          });
        }
      } else if (
        gestureState === "vertical" ||
        (gestureState === "undecided" && store.mobileView === "nav" && store.isSinglePaneActive)
      ) {
        e.stopPropagation();
      }
      resetGesture();
    };

    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    el.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      hostAttrObserver?.disconnect();
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("touchcancel", handleTouchEnd);
    };
  });

  $effect(() => {
    const threshold = compactThreshold();
    if (rootEl) {
      const rect = rootEl.getBoundingClientRect();
      if (rect.width > 0) {
        containerWidth = rect.width;
        store.isCompactMode = rect.width < threshold;
        if (store.isMobile && rect.height < 120) {
          const parentH = rootEl.parentElement?.clientHeight ?? 0;
          const winAvail = Math.max(0, window.innerHeight - rect.top);
          rootEl.style.minHeight = `${Math.max(320, Math.round(parentH || winAvail || 480))}px`;
        }
      } else if (store.isMobile) {
        store.isCompactMode = true;
      }
    }
  });

  $effect(() => {
    const current = store.isSinglePaneActive;
    if (prevSinglePane !== null && prevSinglePane !== current) {
      suppressTransition = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          suppressTransition = false;
        });
      });
    }
    prevSinglePane = current;
  });

  function startResize(event: PointerEvent) {
    event.preventDefault();
    isResizing = true;
    dragStartPos = isVertical ? event.clientY : event.clientX;
    dragStartSize = isVertical ? store.config.topPaneHeight : store.config.leftPaneWidth;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function handleResizeMove(event: PointerEvent) {
    if (!isResizing) return;
    const currentPos = isVertical ? event.clientY : event.clientX;
    const delta = currentPos - dragStartPos;
    if (isVertical) {
      store.setTopPaneHeight(dragStartSize + delta);
    } else {
      store.setLeftPaneWidth(dragStartSize + delta);
    }
  }

  function stopResize(event: PointerEvent) {
    if (!isResizing) return;
    isResizing = false;
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      // ignore if capture already released
    }
  }
</script>

<div
  class="nn-shell"
  class:is-mobile={store.isMobile}
  class:is-compact={store.isSinglePaneActive}
  class:is-swiping={isSwiping}
  class:is-suppress-transition={suppressTransition}
  class:is-vertical={isVertical}
  class:is-unified-bg={store.config.desktopBackground === "unified"}
  class:is-resizing={isResizing}
  style={shellStyle}
  bind:this={rootEl}
>
  <div
    class="nn-left-col"
    class:is-inactive-pane={store.isSinglePaneActive && !isSwiping && store.mobileView === "list"}
    aria-hidden={store.isSinglePaneActive && store.mobileView === "list"}
    style={leftColStyle}
  >
    <NavTreePane {store} />
  </div>

  {#if !store.isSinglePaneActive}
    <div
      class="nn-splitter"
      class:is-horizontal-bar={isVertical}
      role="separator"
      aria-orientation={isVertical ? "horizontal" : "vertical"}
      onpointerdown={startResize}
      onpointermove={handleResizeMove}
      onpointerup={stopResize}
      onpointercancel={stopResize}
    ></div>
  {/if}

  <div
    class="nn-middle-col"
    class:is-inactive-pane={store.isSinglePaneActive && !isSwiping && store.mobileView === "nav"}
    class:has-slide-shadow={store.isSinglePaneActive && (isSwiping || store.mobileView === "list")}
    aria-hidden={store.isSinglePaneActive && store.mobileView === "nav"}
    style={middleColStyle}
  >
    <NoteListPane {store} />
  </div>
</div>
