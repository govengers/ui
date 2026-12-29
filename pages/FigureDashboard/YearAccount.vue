<script setup lang="ts">
// The year as an account in a book: a line for each month, held against the one a year earlier, and at the foot
// the figure all of it adds up to. The figure of the page is its last sum; the line of Chart is another drawing
// of the same months.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
// In a project: import type { RevenueMonth, RevenueYear } from '@/api/api'
import type { RevenueMonth, RevenueYear } from '@/fake/api'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import { formatCurrency, formatDateTime, formatNumber } from '../../ui/format'

const props = defineProps<{
  year: RevenueYear | undefined
  loading: boolean
  /** Why it could not be read. */
  error?: string | undefined
  /** The orders behind a line. */
  behind: (month: Pick<RevenueMonth, 'from' | 'to'>) => { path: string; query: Record<string, string> }
}>()
const emit = defineEmits<{ retry: [] }>()
const { t, locale } = useI18n()

const months = computed(() => props.year?.months ?? [])
/** Without a year before there is nothing to hold it against, and two columns less. */
const compared = computed(() => months.value.some(({ before }) => before !== null))
const columns = computed<TableColumn[]>(() => [
  { key: 'from', label: t('home.figure.month'), phone: 'title' },
  { key: 'orders', label: t('home.figure.count'), align: 'end', from: 42, hideOnPhone: true },
  ...(compared.value ? [
    { key: 'before', label: t('home.figure.before'), align: 'end', hideOnPhone: true } as const,
    { key: 'change', label: t('home.figure.change'), align: 'end', hideOnPhone: true } as const,
  ] : []),
  { key: 'revenue', label: t('home.figure.title'), align: 'end', phone: 'figure' },
])

const euro = (value: number, sign: Intl.NumberFormatOptions = {}): string => formatCurrency(value, locale.value, 'EUR', sign)
const count = (value: number): string => formatNumber(value, locale.value)
const cents = (value: number): number => Math.round(value * 100)
/** What a month brought more or less than the one a year earlier; undefined when nobody knows. */
const changeOf = ({ revenue, before }: Pick<RevenueMonth, 'revenue' | 'before'>): number | undefined => (before === null ? undefined : (cents(revenue) - cents(before)) / 100)
const whole = computed(() => props.year && { revenue: props.year.total, before: props.year.before })
/** The large figure: its cents are read when somebody adds up, and stand back until then. */
const sum = computed(() => {
  const parts = new Intl.NumberFormat(locale.value, { style: 'currency', currency: 'EUR' }).formatToParts(props.year?.total ?? 0)
  const at = (type: string): number => parts.findIndex((part) => part.type === type)
  const text = (from: number, to?: number): string => parts.slice(from, to).map(({ value }) => value).join('')
  return { euros: text(0, at('decimal')), small: text(at('decimal'), at('fraction') + 1), sign: text(at('fraction') + 1) }
})
const nameOf = ({ from }: { from: string }): string => formatDateTime(new Date(`${from}T00:00`), locale.value, { month: 'long', year: 'numeric' })
</script>

<template>
  <!-- A phone shows the first months only: with the sum at their foot the account did not add up there. So the figure of the page
       leads, and the sum stands where the column ends. -->
  <p class="account__lead">
    <template v-if="year"><strong class="account__sum"><RouterLink :to="behind(year)">{{ sum.euros }}<small>{{ sum.small }}</small>{{ sum.sign }}</RouterLink></strong><span v-if="changeOf(whole!) !== undefined" :data-less="changeOf(whole!)! < 0 || undefined">{{ t('home.figure.onBefore', { change: euro(changeOf(whole!)!, { signDisplay: 'exceptZero' }) }) }}</span></template>
    <Skeleton v-else-if="loading" width="16rem" height="2.75rem" />
  </p>
  <!-- For the eye alone: every figure is read with the name of its column. -->
  <p v-if="year && !error" class="account__heads" aria-hidden="true"><span>{{ t('home.figure.month') }}</span><span v-if="compared">{{ t('home.figure.change') }}</span><span>{{ t('home.figure.title') }}</span></p>
  <Table
    class="account" :columns="columns" :rows="months" row-key="from" :row-to="behind" :caption="t('home.figure.months')" :phone-bar="false" one-stop
    :loading="loading" :loading-rows="12" :error="error" @retry="emit('retry')"
  >
    <template #cell-from="{ row }">{{ nameOf(row) }}</template>
    <template #cell-orders="{ row }">{{ count(row.orders) }}</template>
    <template #cell-before="{ row }"><span class="account__before">{{ row.before === null ? '' : euro(row.before) }}</span></template>
    <template #cell-change="{ row }"><span v-if="changeOf(row) !== undefined" :data-less="changeOf(row)! < 0 || undefined">{{ euro(changeOf(row)!, { signDisplay: 'exceptZero' }) }}</span></template>
    <template #cell-revenue="{ row }"><span class="account__month">{{ euro(row.revenue) }}<small v-if="changeOf(row) !== undefined" :data-less="changeOf(row)! < 0 || undefined"><span class="ui-visually-hidden">{{ `${t('home.figure.change')} ` }}</span>{{ euro(changeOf(row)!, { signDisplay: 'exceptZero' }) }}</small></span></template>
    <template #total-from>{{ t('home.figure.year') }}</template>
    <template #total-orders>{{ count(year!.orders) }}</template>
    <template #total-before><span class="account__before">{{ year!.before === null ? '' : euro(year!.before) }}</span></template>
    <template #total-change><span v-if="changeOf(whole!) !== undefined" :data-less="changeOf(whole!)! < 0 || undefined">{{ euro(changeOf(whole!)!, { signDisplay: 'exceptZero' }) }}</span></template>
    <template #total-revenue><strong class="account__sum"><RouterLink :to="behind(year!)">{{ sum.euros }}<small>{{ sum.small }}</small>{{ sum.sign }}</RouterLink></strong></template>
  </Table>
</template>

<style scoped>
.account__before { color: var(--ui-muted); }
/* What is missing is written in red, with its minus. */
[data-less] { color: var(--ui-danger); }
/* The names of the sums stand on the line of the large one. */
.account :deep(.ui-table__foot > tr) { align-items: baseline; & > * { vertical-align: baseline; } }
/* The bottom line, and the figure this page is about. */
.account__sum { display: inline-block; font-family: var(--ui-font-display); font-size: calc(var(--ui-text-2xl) * 1.35); font-weight: var(--ui-weight-display); line-height: 1.15; letter-spacing: var(--ui-tracking-display); padding-block: var(--ui-space-1); }
.account__sum > a { color: inherit; text-decoration: none; }
@media (hover: hover) { .account__sum > a:hover { text-decoration: underline; text-decoration-thickness: 0.05em; text-underline-offset: 0.14em; } }
.account__sum small { font-size: 0.5em; font-weight: var(--ui-weight-semibold); }
/* A phone has no column for the change: it stands before the amount, and the line under the figure says against what. */
.account__lead, .account__heads, .account__month > small { display: none; }
.account__month > small { color: var(--ui-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); }
.account__month > small[data-less] { color: var(--ui-danger); }
@container (max-width: 34rem) {
  .account__lead { display: grid; gap: var(--ui-space-1); margin-block-end: var(--ui-space-5); color: var(--ui-muted); font-size: var(--ui-text-sm); }
  .account__lead > .account__sum { padding: 0; color: var(--ui-ink); }
  .account__month { display: inline-flex; flex-direction: row-reverse; align-items: baseline; gap: 0 var(--ui-space-3); }
  .account__month > small { display: inline; }
  .account__heads { display: flex; gap: var(--ui-space-3); padding: 0 var(--ui-space-3) var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-xs); & > :first-child { flex: 1; } & > :last-child { min-width: 6.5em; text-align: end; } }
  /* As wide as the amounts under it, so the changes stand under their name. */
  .account :deep(.ui-table__foot) { position: static; }
  .account .account__sum { font-size: var(--ui-text-lg); }
  .account .account__sum small { font-size: 1em; }
}
/* Under the amount the change needs no name: the line over the months says against what. */
@container (max-width: 21rem) { .account__month { flex-direction: column; align-items: end; } .account__heads > :nth-child(2):not(:last-child) { display: none; } }
/* For a finger the sum is as high as a control, and its row stays as it is. */
@media (pointer: coarse) {
  .account__sum a { position: relative; }
  .account__sum a::after { content: ""; position: absolute; inset: min(0px, (100% - var(--ui-touch-min)) / 2) 0; }
}
</style>
