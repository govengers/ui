<script setup lang="ts">
// LinesRead: the lines to read, on the screen and on paper. A plain table with the columns the fields
// had, each only as wide as what stands in it: the words get the rest. On paper its head comes again on every
// page and no line is cut in two.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Skeleton from '../../Skeleton/Skeleton.vue'
import type { Line, LineField, Sums } from './lines'
import LineTotals from './LineTotals.vue'
import type { LineWords } from './words'

const props = defineProps<{
  lines: readonly Line[]
  sums: Sums
  fields: readonly LineField[]
  places: ReadonlyMap<string, { number: number | undefined }>
  title: (field: LineField) => string
  money: (cents: number) => string
  words: LineWords
  currency: string
  taxed?: boolean | undefined
  gross?: boolean | undefined
  taxLabel?: string | undefined
  label?: string | undefined
  loading?: boolean | undefined
  frameless?: boolean | undefined
}>()

const { t } = useI18n()
const rest = computed(() => props.fields.slice(1))
</script>

<template>
  <div class="ui-lines-read" :data-frameless="frameless || undefined" :aria-busy="loading || undefined">
    <table class="ui-lines-read__table">
      <caption class="ui-visually-hidden">{{ label ?? t('ui.lines') }}</caption>
      <thead>
        <tr>
          <th scope="col" class="ui-lines-read__no"><span class="ui-visually-hidden">{{ t('ui.lineNo') }}</span></th>
          <th v-for="field in fields" :key="field" scope="col" :data-field="field">{{ title(field) }}</th>
          <th scope="col" data-field="amount">{{ t('ui.lineAmount') }}</th>
        </tr>
      </thead>
      <tbody v-if="loading">
        <tr v-for="width in ['58%', '42%', '66%']" :key="width"><td /><td><Skeleton :width="width" /></td><td :colspan="fields.length" /></tr>
      </tbody>
      <tbody v-else>
        <tr v-if="lines.length === 0"><td :colspan="fields.length + 2" class="ui-lines-read__none">{{ t('ui.linesNone') }}</td></tr>
        <tr v-for="line in lines" :key="line.id" :data-kind="line.kind">
          <td class="ui-lines-read__no">{{ places.get(line.id)?.number }}</td>
          <td data-field="text" :colspan="line.kind === 'text' ? fields.length + 1 : undefined">
            <span class="ui-lines-read__words">{{ line.text || (line.kind === 'discount' ? t('ui.lineDiscount') : '') }}</span>
            <span class="ui-lines-read__how">{{ words.how(line, sums.above[line.id]) }}</span>
          </td>
          <td v-if="line.kind === 'discount'" :colspan="rest.length" data-field="off">{{ words.how(line, sums.above[line.id]) }}</td>
          <template v-else-if="!line.kind"><td v-for="field in rest" :key="field" :data-field="field">{{ words.cell(line, field) }}</td></template>
          <td v-if="line.kind !== 'text'" data-field="amount">{{ sums.amounts[line.id] == null ? '' : money(sums.amounts[line.id]!) }}</td>
        </tr>
      </tbody>
    </table>
    <LineTotals v-if="!loading" class="ui-lines-read__totals" :sums="sums" :money="money" :currency="currency" :taxed="taxed" :gross="gross" :tax-label="taxLabel" />
  </div>
</template>

<style scoped>
.ui-lines-read { container-type: inline-size; display: flex; flex-direction: column; color: var(--ui-ink); }
.ui-lines-read__table { width: 100%; border-collapse: separate; border-spacing: 0; background: var(--ui-table-ground); border: var(--ui-table-frame) solid var(--ui-border); border-radius: var(--ui-table-radius); font-size: var(--ui-table-text); }
.ui-lines-read[data-frameless] > .ui-lines-read__table { border: 0; border-radius: 0; background: none; }
th, td { padding: calc((var(--ui-table-row-min) - 1lh - var(--ui-border-width)) / 2) var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-table-rule); text-align: start; vertical-align: top; overflow-wrap: anywhere; }
th { background: var(--ui-table-head); color: var(--ui-on-table-head); font-weight: var(--ui-weight-medium); }
thead th { border-block-end-color: var(--ui-border-strong); border-block-start: var(--ui-table-edge) solid var(--ui-ink); }
/* The ground of the head ends where the frame turns. */
thead th:first-child { border-start-start-radius: max(0px, calc(var(--ui-table-radius) - var(--ui-table-frame))); }
thead th:last-child { border-start-end-radius: max(0px, calc(var(--ui-table-radius) - var(--ui-table-frame))); }
tbody > tr:last-child > td { border-block-end: var(--ui-table-edge) solid var(--ui-ink); }
.ui-lines-read__no { width: 2.25rem; color: var(--ui-muted); }
th.ui-lines-read__no { color: inherit; }
[data-field="text"] { width: 100%; }
:is(th, td):not([data-field="text"], .ui-lines-read__none) { white-space: nowrap; }
:is([data-field="quantity"], [data-field="price"], [data-field="discount"], [data-field="amount"], [data-field="off"]) { text-align: end; }
td:is([data-field="quantity"], [data-field="price"], [data-field="discount"], [data-field="amount"], [data-field="off"]) { font-family: var(--ui-font-figures); }
td[data-field="off"] { color: var(--ui-muted); }
[data-kind="text"] .ui-lines-read__words { font-weight: var(--ui-weight-medium); }
.ui-lines-read__words { white-space: pre-line; }
.ui-lines-read__how { display: none; }
.ui-lines-read__none { padding-block: var(--ui-space-6); color: var(--ui-muted); text-align: center; }
.ui-lines-read__totals { --_edge: var(--ui-space-3); align-self: flex-end; margin-block-start: var(--ui-space-2); }

@container (max-width: 38rem) {
  /* No room for columns: how much at what price stands under the words, the amount at the end. */
  .ui-lines-read__table, tbody { display: block; }
  tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
  tr:last-child { border-block-end: 0; }
  thead, .ui-lines-read__no, td:not([data-field="text"], [data-field="amount"], .ui-lines-read__none) { display: none; }
  tbody > tr > td, tbody > tr:last-child > td { width: auto; padding: var(--ui-space-3); border-block-end: 0; }
  tbody > tr > td.ui-lines-read__none { grid-column: 1 / -1; padding-block: var(--ui-space-6); }
  .ui-lines-read__how { display: block; color: var(--ui-muted); }
  .ui-lines-read__totals { width: 100%; }
}

@media print {
  .ui-lines-read { color-scheme: light; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  /* Never the head alone on a page, nor the total. */
  .ui-lines-read__totals, tbody > tr:is(:first-child, :last-child) { break-before: avoid; }
}
</style>
