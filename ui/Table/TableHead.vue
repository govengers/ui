<script setup lang="ts">
// The head of a Table: the names of the columns on the edge of what stands under them, the buttons that
// sort, the box that ticks all, the edges that make a column wider.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Checkbox from '../Checkbox/Checkbox.vue'
import Icon from '../Icon/Icon.vue'
import { isDay, nextSort, type TableColumn, type TableSort } from './table'
import type { Ticked } from '../selection'
import { least, type Widths } from './useWidths'

defineProps<{
  columns: readonly TableColumn[]
  sort: TableSort | null
  selectable: boolean
  ticked: Ticked
  disabled: boolean
  /** A column of buttons that open a row. */
  opens: boolean
  actions: boolean
  resizable: boolean
  /** How wide the columns are now, in px, for who hears the edge instead of seeing it. */
  now: Widths
  /** How wide one can get. */
  most: (key: string) => number
}>()
const emit = defineEmits<{ sort: [sort: TableSort]; all: []; drag: [event: PointerEvent, key: string]; press: [event: KeyboardEvent, key: string]; reset: []; hold: [] }>()
const { t } = useI18n()

const ariaSort = (column: TableColumn, sort: TableSort | null) => (sort?.key !== column.key ? undefined : sort.direction === 'asc' ? 'ascending' : 'descending')
/** One way only where the rows are in that order. */
const arrow = (column: TableColumn, sort: TableSort | null) => (sort?.key !== column.key ? 'arrow-up-down' : sort.direction === 'asc' ? 'arrow-up' : 'arrow-down')

/** All edges are one stop of the Tab key, or a table of many columns has as many before its first row. Left and right move
    an edge, so up and down go to the next one. */
const stop = ref(0)
function onEdge(event: KeyboardEvent, key: string): void {
  // With one of these an arrow is the browser's: a page back.
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const to = { ArrowUp: -1, ArrowDown: 1 }[event.key]
  if (!to) return emit('press', event, key)
  event.preventDefault()
  const edges = [...(event.currentTarget as HTMLElement).closest('tr')!.querySelectorAll<HTMLElement>('.ui-table-head__edge')]
  edges[edges.indexOf(event.currentTarget as HTMLElement) + to]?.focus()
}
</script>

<template>
  <thead class="ui-table-head" role="rowgroup">
    <tr role="row">
      <th v-if="selectable" class="ui-table-head__select" role="columnheader" scope="col">
        <Checkbox class="ui-table-head__check" :model-value="ticked === 'all'" :indeterminate="ticked === 'some'" :disabled="disabled" :label="t('ui.selectAll')" hide-label @update:model-value="emit('all')" />
      </th>
      <th v-if="opens" class="ui-table-head__opener" role="columnheader" scope="col"><span class="ui-visually-hidden">{{ t('ui.tableDetails') }}</span></th>
      <th v-for="(column, index) in columns" :key="column.key" role="columnheader" scope="col" :data-column="column.key" :data-align="column.align" :data-day="isDay(column)" :data-first="index === 0 || undefined" :aria-sort="ariaSort(column, sort)">
        <button v-if="column.sortable" type="button" class="ui-table-head__sort" @click="emit('sort', nextSort(column, sort))">
          <span class="ui-table-head__name">{{ column.label }}</span>
          <Icon :name="arrow(column, sort)" size="sm" class="ui-table-head__arrow" />
        </button>
        <span v-else class="ui-table-head__name">{{ column.label }}</span>
        <span v-if="resizable && index < columns.length - 1" class="ui-table-head__edge" role="separator" aria-orientation="vertical" :tabindex="index === Math.min(stop, columns.length - 2) ? 0 : -1" :aria-label="t('ui.columnWidth', { column: column.label })"
          :aria-valuemin="least()" :aria-valuemax="most(column.key)" :aria-valuenow="now[column.key] ?? least()" :aria-valuetext="`${now[column.key] ?? least()} px`" @focus="stop = index; emit('hold')"
          @pointerdown="emit('drag', $event, column.key)" @keydown="onEdge($event, column.key)" @dblclick="emit('reset')" />
      </th>
      <th v-if="actions" class="ui-table-head__actions" role="columnheader" scope="col"><span class="ui-visually-hidden">{{ t('ui.actions') }}</span></th>
    </tr>
  </thead>
</template>

<style scoped>
/* It stays in sight while its rows pass under it: under the bars of the page, or in the table's own box. */
.ui-table-head { position: sticky; top: calc(var(--_top) + var(--_under)); z-index: var(--ui-z-sticky); }
.ui-table-head th {
  height: var(--ui-table-row-min);
  padding: 0 var(--ui-space-3);
  background: var(--ui-table-head);
  border-block-start: var(--ui-table-edge) solid var(--ui-ink);
  border-block-end: var(--ui-border-width) solid var(--ui-border);
  color: var(--ui-on-table-head);
  font-family: var(--ui-font-table-head);
  font-size: var(--ui-table-head-text);
  font-weight: var(--ui-table-head-weight);
  letter-spacing: var(--ui-table-head-tracking);
  text-align: start;
  text-transform: var(--ui-table-head-case);
  white-space: nowrap;
}
.ui-table-head th[data-first] { padding-inline-start: var(--_name); }
.ui-table-head th:last-child { padding-inline-end: var(--ui-table-inset); }
.ui-table-head th[data-align="end"] { text-align: end; }
.ui-table-head th[data-align="end"]:not([data-day]) { border-inline-start: var(--ui-table-figure-rule); }
.ui-table-head th[data-align="end"]:not([data-day]) + th[data-align="end"]:not([data-day]) { border-inline-start: var(--ui-table-figure-part); }
.ui-table-head th[data-align="end"] + th[data-column]:not([data-align="end"]) { padding-inline-start: var(--ui-space-6); }
.ui-table-head th[data-column] { position: relative; }
/* Its line ends with the text where those of the rows do (rows.css). */
@container style(--ui-table-rule-out: 0) {
  .ui-table-head th:is(:first-child, :last-child) { border-image: linear-gradient(var(--_way), transparent var(--_from), var(--ui-border) 0 calc(100% - var(--_to)), transparent 0) 1 0; }
  .ui-table-head th:first-child { --_from: var(--_bleed); }
  .ui-table-head th:last-child { --_to: var(--_bleed); }
  [dir="rtl"] .ui-table-head { --_way: -90deg; }
  @media (forced-colors: active) { .ui-table-head th:is(:first-child, :last-child) { border-image-source: none; } }
}
.ui-table-head :focus-visible { outline-color: var(--ui-on-table-head-active); outline-offset: -2px; }
.ui-table-head__name { display: block; overflow: hidden; text-overflow: ellipsis; }

/* It is in sight wherever it sticks: the room the page leaves over a field that gets the focus (base.css) would scroll for nothing. */
.ui-table-head__sort, .ui-table-head__edge, .ui-table-head__check :deep(input) { scroll-margin-block-start: calc(-1 * var(--ui-space-3)); }

/* The whole cell is the button; the arrow has its room before anything is sorted, on the side away from
   the edge the name stands on. */
.ui-table-head__sort {
  display: flex;
  align-items: center;
  gap: var(--ui-space-1);
  width: calc(100% + 2 * var(--ui-space-2));
  height: 100%;
  min-height: var(--ui-table-row-min);
  margin-inline: calc(-1 * var(--ui-space-2));
  padding: 0 var(--ui-space-2);
  background: none;
  border: 0;
  border-radius: var(--ui-radius-control);
}
[data-align="end"] > .ui-table-head__sort { flex-direction: row-reverse; }
/* A button that is as wide as its cell counts for nothing in the width of the column, so it says what it needs. */
table:not([data-held]) .ui-table-head__sort { min-width: max-content; }
.ui-table-head__arrow { flex: none; opacity: 0; }
[aria-sort] > .ui-table-head__sort { color: var(--ui-on-table-head-active); }
[aria-sort] > .ui-table-head__sort > .ui-table-head__arrow { opacity: 1; }
.ui-table-head__sort:focus-visible { color: var(--ui-on-table-head-active); }
th:not([aria-sort]) > .ui-table-head__sort:focus-visible > .ui-table-head__arrow { opacity: 0.6; }
@media (hover: hover) {
  .ui-table-head__sort:hover { color: var(--ui-on-table-head-active); }
  th:not([aria-sort]) > .ui-table-head__sort:hover > .ui-table-head__arrow { opacity: 0.6; }
}
/* No pointer rests on a head here, so what sorts says so from the start. */
@media (hover: none) { th:not([aria-sort]) > .ui-table-head__sort > .ui-table-head__arrow { opacity: 0.6; } }

.ui-table-head .ui-table-head__select { width: var(--_select); padding: 0; }
.ui-table-head .ui-table-head__check { color-scheme: var(--ui-table-head-scheme); align-items: center; justify-content: center; width: var(--ui-touch-min); min-height: max(var(--ui-table-row-min) - var(--ui-border-width), var(--ui-touch-floor)); margin-inline: var(--_shift) 0; padding-block: 0; }
.ui-table-head .ui-table-head__opener { width: var(--_open); padding: 0; }
.ui-table-head .ui-table-head__actions { width: 1%; }

/* The names stay with their column while the others pass by. Only then: in a box around the table that scrolls and has a
   padding they would leave it. */
:where(.ui-table__box)[data-wide] .ui-table-head .ui-table-head__select { position: sticky; inset-inline-start: 0; z-index: 3; }
:where(.ui-table__box)[data-wide] .ui-table-head .ui-table-head__opener { position: sticky; inset-inline-start: var(--_select); z-index: 3; }
:where(.ui-table__box)[data-wide] .ui-table-head th[data-first] { position: sticky; inset-inline-start: calc(var(--_select) + var(--_open)); z-index: 3; }

:where(.ui-table__box)[data-scrolled] .ui-table-head th[data-first]::after { content: ""; position: absolute; inset-block: 0; inset-inline-start: 100%; width: var(--ui-space-6); background: inherit; mask-image: linear-gradient(var(--_way, 90deg), black 25%, transparent); pointer-events: none; }
[dir="rtl"] .ui-table-head { --_way: -90deg; }
/* Scrolled sideways it comes to rest where a column begins. */
.ui-table-head th[data-column]:not([data-first]) { scroll-snap-align: start; }

/* A wide place to take hold of, a thin line to see. */
.ui-table-head__edge { --_hold: var(--ui-space-6); position: absolute; inset-block: 0; inset-inline-end: calc(-0.5 * var(--_hold)); z-index: 2; width: var(--_hold); cursor: col-resize; touch-action: none; }
.ui-table-head__edge::after { content: ""; position: absolute; inset-block: 30%; inset-inline-start: calc(50% - 1px); width: 1px; background: color-mix(in srgb, var(--ui-on-table-head) 40%, transparent); }
/* Half of a column is left for what sorts it. */
@media (pointer: coarse) {
  .ui-table-head__edge { --_hold: var(--ui-touch-min); }
  .ui-table-head th:has(> .ui-table-head__edge) { min-width: calc(2 * var(--ui-touch-min)); }
}
@media (hover: hover) { .ui-table-head__edge:hover::after { inset-block: 0; width: 2px; background: var(--ui-on-table-head-active); } }
.ui-table-head__edge:active::after { inset-block: 0; width: 2px; background: var(--ui-on-table-head-active); }

/* A narrow row has no columns: Sort and Select all stand in the bar over the rows. */
@container (max-width: 34rem) { .ui-table-head { display: none; } }
/* A browser repeats the head on every sheet, but nothing of a button in it. */
@media print {
  /* Without a ground: paper has none, and names in the ink of a dark one are not read on it. */
  .ui-table-head { position: static; --ui-table-head: transparent; --ui-on-table-head: var(--ui-muted); --ui-on-table-head-active: var(--ui-ink); }
  .ui-table-head__sort { display: contents; text-align: inherit; }
  .ui-table-head__sort > .ui-table-head__name { display: inline; }
  th > .ui-table-head__sort > .ui-table-head__arrow { display: none; }
  [aria-sort] > .ui-table-head__sort > .ui-table-head__arrow { display: inline-block; margin-inline: var(--ui-space-1); vertical-align: -0.2em; }
  .ui-table-head th:is(.ui-table-head__select, .ui-table-head__opener, .ui-table-head__actions), .ui-table-head__edge { display: none; }
}
</style>
