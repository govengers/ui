<script setup lang="ts">
// Profit and loss as a table: a group opens to its accounts, an account leads to its sheet, and a
// figure to the sheet of its own month, or of the year it is about.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import Table, { type TableColumn, type TableKey } from '../../../../../../ui/Table/Table.vue'
import { formatNumber } from '../../../../../../ui/format'
import { useWords } from '../../parts/words'
import { linkTo } from '../../routes'
import { periodOfColumn, type FigureKey, type Row } from './result'

const props = defineProps<{ month: string; columns: TableColumn[]; rows: Row[]; sums: Row; /** The account that moved the month most. */ driver?: string | undefined; loading: boolean }>()
defineEmits<{ /** What there is no room for now. */ absent: [keys: string[]] }>()
/** The keys of the open groups. */
const opened = defineModel<TableKey[]>('opened', { required: true })
const { t } = useI18n()
const router = useRouter()
const { money, monthYear, month: nameOf, locale } = useWords()
const figures: FigureKey[] = ['second', 'first', 'month', 'change', 'total', 'average', 'share']

/** The month the change is against. */
const before = computed(() => nameOf(periodOfColumn('first', props.month)!))
const written = (key: FigureKey, value: number | undefined): string =>
  value === undefined ? '' : key === 'share' ? formatNumber(value, locale.value, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '\u2212') : money(value, { signed: key === 'change' })
/** The sheet of an account in the period of the column. */
const sheet = (row: Row, key: FigureKey) => {
  const period = periodOfColumn(key, props.month)
  return row.no && period && row.figures[key] !== undefined ? linkTo('reports.account', { no: row.no }, { period }) : undefined
}
/** Whoever presses beside a figure means that figure: its cell leads where its link does, the rest of the row to the month on the page. */
let pressed: string | null | undefined
function aim(event: MouseEvent): void {
  pressed = (event.target as HTMLElement).closest('td')?.querySelector('a.amount')?.getAttribute('data-period')
  // For this press only: the next one may come from a key.
  setTimeout(() => { pressed = undefined })
}
function press({ key, no }: Row): void {
  if (no) void router.push(linkTo('reports.account', { no }, { period: pressed ?? props.month }))
  else opened.value = opened.value.includes(key) ? opened.value.filter((other) => other !== key) : [...opened.value, key]
}
</script>

<template>
  <Table
    v-model:opened="opened" class="result" :columns="columns" :rows="rows" row-key="key" one-stop :children="(row) => row.children" :loading="loading" :loading-rows="9" :caption="t('accounting.reports.caption', { month: monthYear(month) })"
    :row-attrs="({ no }) => ({ 'data-group': no ? undefined : '', 'data-driver': no && no === driver ? '' : undefined })" @click.capture="aim" @row-click="press" @absent="$emit('absent', $event)"
  >
    <template v-for="key in figures" :key="key" #[`cell-${key}`]="{ row }">
      <component :is="sheet(row, key) ? RouterLink : 'span'" :to="sheet(row, key)" class="amount" :data-period="periodOfColumn(key, month)" :data-now="key === 'month' || undefined" :data-change="key === 'change' || undefined" :data-none="row.figures[key] === 0 || undefined">{{ written(key, row.figures[key]) }}</component>
      <span v-if="key === 'month' && row.figures.change !== undefined" class="against">{{ written('change', row.figures.change) }}<span class="ui-visually-hidden"> {{ t('accounting.reports.against', { month: before }) }}</span></span>
    </template>
    <template #total-name>{{ sums.name }}</template>
    <template v-for="key in figures" :key="key" #[`total-${key}`]>{{ written(key, sums.figures[key]) }}<span v-if="key === 'month' && sums.figures.change !== undefined" class="against">{{ written('change', sums.figures.change) }}<span class="ui-visually-hidden"> {{ t('accounting.reports.against', { month: before }) }}</span></span></template>
  </Table>
</template>

<style scoped>
.amount { color: inherit; text-decoration: none; }
a.amount:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (hover: hover) { a.amount:hover { text-decoration: underline; } }
.amount[data-now] { font-weight: var(--ui-weight-semibold); }
.amount[data-none] { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
/* The group leads, its accounts step back, but for the one that moved the month: its name and its change. */
.result :deep(tbody tr:not([data-group], [data-driver]) th) { font-weight: var(--ui-weight-normal); }
.result :deep([data-driver]) :is(.amount[data-change], .against) { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
/* A phone has one column of figures: the month, and under it what is new about it. */
.against { display: none; }
@container (max-width: 34rem) { .against { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); } }
</style>
