<script lang="ts">
  import type { NavigatorStore } from "../core/store.svelte";

  interface Props {
    store: NavigatorStore;
  }

  let { store }: Props = $props();

  interface CalendarCell {
    day: number | null;
    dateKey: string;
    isToday: boolean;
    count: number;
  }

  interface CalendarRow {
    key: string;
    weekNumber: number;
    cells: CalendarCell[];
  }

  const today = new Date();

  function dateKeyOf(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  /** ISO-8601 week number with Monday as the first day of the week. */
  function isoWeekNumber(date: Date): number {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const weekday = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - weekday);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }

  const todayKey = dateKeyOf(today);
  /** Any date inside the displayed week / month. */
  let anchor = $state(new Date(today.getFullYear(), today.getMonth(), today.getDate()));

  let weekdays = $derived(store.t("calendarWeekdays").split(","));
  let months = $derived(store.t("calendarMonths").split(","));
  let isMonth = $derived(store.config.calendarViewMode === "month");
  let showWeekNumber = $derived(store.config.calendarShowWeekNumber);
  let showQuarterNumber = $derived(store.config.calendarShowQuarterNumber);

  /** Monday of the displayed week. */
  let weekStart = $derived.by(() => {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    const dayIndex = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - dayIndex);
    return start;
  });

  /** Calendar is rendered row by row so each row can carry its own week number. */
  let calendarRows = $derived.by<CalendarRow[]>(() => {
    const dayCell = (date: Date): CalendarCell => {
      const dateKey = dateKeyOf(date);
      return {
        day: date.getDate(),
        dateKey,
        isToday: dateKey === todayKey,
        count: store.dateActivityMap.get(dateKey) ?? 0,
      };
    };

    if (!isMonth) {
      const cells = Array.from({ length: 7 }, (_, index) =>
        dayCell(
          new Date(
            weekStart.getFullYear(),
            weekStart.getMonth(),
            weekStart.getDate() + index
          )
        )
      );
      return [
        {
          key: `w-${dateKeyOf(weekStart)}`,
          weekNumber: isoWeekNumber(weekStart),
          cells,
        },
      ];
    }

    const year = anchor.getFullYear();
    const month = anchor.getMonth();
    const firstDay = new Date(year, month, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const flat: CalendarCell[] = [];
    for (let i = 0; i < offset; i++) {
      flat.push({ day: null, dateKey: `pad-${i}`, isToday: false, count: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      flat.push(dayCell(new Date(year, month, d)));
    }
    while (flat.length % 7 !== 0) {
      flat.push({
        day: null,
        dateKey: `pad-end-${flat.length}`,
        isToday: false,
        count: 0,
      });
    }

    const rows: CalendarRow[] = [];
    for (let i = 0; i < flat.length; i += 7) {
      const monday = new Date(year, month, 1 - offset + i);
      rows.push({
        key: `r-${i}`,
        weekNumber: isoWeekNumber(monday),
        cells: flat.slice(i, i + 7),
      });
    }
    return rows;
  });

  /** Week view labels the mid-week month; month view labels the current month. */
  let labelMonth = $derived.by(() => {
    if (isMonth) {
      return { month: anchor.getMonth(), year: anchor.getFullYear() };
    }
    const date = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + 3
    );
    return { month: date.getMonth(), year: date.getFullYear() };
  });

  let quarter = $derived(Math.floor(labelMonth.month / 3) + 1);

  function shift(delta: number) {
    if (isMonth) {
      anchor = new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1);
    } else {
      anchor = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + delta * 7);
    }
  }

  function jumpToday() {
    anchor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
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

<div class="nn-calendar-box" class:is-month={isMonth} aria-label={store.t("calendarTitle")}>
  <div class="nn-calendar-header">
    <div class="nn-calendar-heading">
      <span class="nn-calendar-month">
        {months[labelMonth.month] ?? labelMonth.month + 1} {labelMonth.year}
      </span>
      {#if showQuarterNumber}
        <span
          class="nn-calendar-quarter"
          title={store.t("calendarQuarterFull", { quarter })}
        >{store.t("calendarQuarterShort", { quarter })}</span>
      {/if}
    </div>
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
        title={isMonth ? store.t("calendarPrevMonth") : store.t("calendarPrevWeek")}
        aria-label={isMonth ? store.t("calendarPrevMonth") : store.t("calendarPrevWeek")}
        onclick={() => shift(-1)}
      >
        ‹
      </button>
      <button
        type="button"
        class="nn-icon-btn"
        title={isMonth ? store.t("calendarNextMonth") : store.t("calendarNextWeek")}
        aria-label={isMonth ? store.t("calendarNextMonth") : store.t("calendarNextWeek")}
        onclick={() => shift(1)}
      >
        ›
      </button>
    </div>
  </div>

  <div class="nn-calendar-weekdays" class:with-weeknum={showWeekNumber}>
    {#if showWeekNumber}
      <span class="nn-calendar-weeknum-head">{store.t("calendarWeekHead")}</span>
    {/if}
    {#each weekdays as wd, idx (`${idx}-${wd}`)}
      <span>{wd}</span>
    {/each}
  </div>

  <div class="nn-calendar-grid" class:with-weeknum={showWeekNumber}>
    {#each calendarRows as row (row.key)}
      {#if showWeekNumber}
        <span
          class="nn-calendar-weeknum"
          title={store.t("calendarWeekFull", { week: row.weekNumber })}
        >{store.t("calendarWeekShort", { week: row.weekNumber })}</span>
      {/if}
      {#each row.cells as cell (cell.dateKey)}
        {#if cell.day === null}
          <span class="nn-calendar-pad"></span>
        {:else}
          <button
            type="button"
            class="nn-calendar-day"
            class:is-today={cell.isToday}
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
    {/each}
  </div>
</div>
