<script lang="ts">
  import type { NavigatorStore } from "../core/store.svelte";

  interface Props {
    store: NavigatorStore;
  }

  let { store }: Props = $props();

  const today = new Date();
  let viewYear = $state(today.getFullYear());
  let viewMonth = $state(today.getMonth()); // 0-indexed

  let weekdays = $derived(store.t("calendarWeekdays").split(","));
  let todayKey = $derived(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
  );

  let daysGrid = $derived.by(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const offset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ day: number | null; dateKey: string; count: number }> = [];
    for (let i = 0; i < offset; i++) {
      cells.push({ day: null, dateKey: `pad-${i}`, count: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({
        day: d,
        dateKey,
        count: store.dateActivityMap.get(dateKey) ?? 0,
      });
    }
    return cells;
  });

  function prevMonth() {
    if (viewMonth === 0) {
      viewYear -= 1;
      viewMonth = 11;
    } else {
      viewMonth -= 1;
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      viewYear += 1;
      viewMonth = 0;
    } else {
      viewMonth += 1;
    }
  }

  function jumpToday() {
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    store.selectTarget({ kind: "date", dateKey: todayKey });
  }

  function selectDay(dateKey: string) {
    if (store.selection.kind === "date" && store.selection.dateKey === dateKey) {
      store.selectTarget({ kind: "all" });
    } else {
      store.selectTarget({ kind: "date", dateKey });
    }
  }
</script>

<div class="nn-calendar-box" aria-label={store.t("calendarTitle")}>
  <div class="nn-calendar-header">
    <span class="nn-calendar-month">
      {viewYear}-{String(viewMonth + 1).padStart(2, "0")}
    </span>
    <div class="nn-calendar-nav">
      <button
        type="button"
        class="nn-calendar-today-btn"
        onclick={jumpToday}
      >
        {store.t("calendarToday")}
      </button>
      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("calendarPrevMonth")}
        aria-label={store.t("calendarPrevMonth")}
        onclick={prevMonth}
      >
        ‹
      </button>
      <button
        type="button"
        class="nn-icon-btn"
        title={store.t("calendarNextMonth")}
        aria-label={store.t("calendarNextMonth")}
        onclick={nextMonth}
      >
        ›
      </button>
    </div>
  </div>

  <div class="nn-calendar-weekdays">
    {#each weekdays as wd, idx (`${idx}-${wd}`)}
      <span>{wd}</span>
    {/each}
  </div>

  <div class="nn-calendar-grid">
    {#each daysGrid as cell (cell.dateKey)}
      {#if cell.day === null}
        <span class="nn-calendar-pad"></span>
      {:else}
        <button
          type="button"
          class="nn-calendar-day"
          class:is-today={cell.dateKey === todayKey}
          class:is-selected={store.selection.kind === "date" &&
            store.selection.dateKey === cell.dateKey}
          class:has-notes={cell.count > 0}
          title={cell.count > 0 ? `${cell.dateKey} (${cell.count})` : cell.dateKey}
          onclick={() => selectDay(cell.dateKey)}
        >
          <span>{cell.day}</span>
          {#if cell.count > 0}
            <span class="nn-calendar-dot"></span>
          {/if}
        </button>
      {/if}
    {/each}
  </div>
</div>
