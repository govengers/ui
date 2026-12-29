<script setup lang="ts">
// Order against invoice, line by line; what differs carries the difference, what agrees stays quiet.
// Four short columns that fit a phone, so they stay columns there (ui/Table puts a row into two lines).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Body } from '../../model'
import { invoiced } from '../../rules/desk'
import { useWords } from '../../parts/words'

const props = defineProps<{ body: Extract<Body, { kind: 'difference' }> }>()
const { t } = useI18n()
const { euro, number, price, percent } = useWords()
const sums = computed(() => invoiced(props.body))

interface Row { label: string; ordered: string; billed: string; more: string }
const rows = computed<Row[]>(() => props.body.fields.map(({ label, ordered, invoiced: billed, unit }) => {
  const show = unit === 'litres' ? (value: number) => `${number(value)} l` : price
  return { label, ordered: show(ordered), billed: show(billed), more: billed === ordered ? '' : `+${show(Math.round((billed - ordered) * 1000) / 1000)}` }
}))
</script>

<template>
  <table>
    <caption>{{ body.supplier }}</caption>
    <thead>
      <tr>
        <td />
        <th scope="col">{{ t('agents.desk.columns.order', { n: body.order }) }}</th>
        <th scope="col">{{ t('agents.desk.columns.invoice', { n: body.invoice }) }}</th>
        <th scope="col">{{ t('agents.desk.columns.difference') }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.label">
        <th scope="row">{{ row.label }}</th><td>{{ row.ordered }}</td><td :class="{ differs: row.more }">{{ row.billed }}</td><td class="more">{{ row.more }}</td>
      </tr>
    </tbody>
    <tfoot>
      <tr><th scope="row">{{ t('agents.desk.sum') }}</th><td>{{ euro(sums.ordered) }}</td><td>{{ euro(sums.invoiced) }}</td><td class="more">+{{ euro(sums.more) }} <span>{{ percent(sums.share) }}</span></td></tr>
    </tfoot>
  </table>
</template>

<style scoped>
table { inline-size: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums lining-nums; }
caption { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
th, td { padding: var(--ui-space-2) 0 var(--ui-space-2) var(--ui-space-4); border-block-end: var(--ui-border-width) solid var(--ui-divider); text-align: end; vertical-align: baseline; }
td { font-family: var(--ui-font-figures); }
th:first-child, td:first-child { padding-inline-start: 0; text-align: start; }
thead th { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
tbody th { font-weight: var(--ui-weight-normal); }
tfoot > tr > * { border-block-end: 0; font-weight: var(--ui-weight-semibold); }
.differs { font-weight: var(--ui-weight-semibold); }
.more { color: var(--ui-warning-ink); }
.more span { display: block; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
@container (max-width: 34rem) { table { font-size: var(--ui-text-sm); } th, td { padding-inline-start: var(--ui-space-2); } }
@container (max-width: 20rem) { table, thead th, .more span { font-size: var(--ui-text-xs); } th, td { padding-inline-start: var(--ui-space-1); } }
</style>
