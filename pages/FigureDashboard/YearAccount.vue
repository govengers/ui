<script setup lang="ts">
// The year as an account in a book: a line for each month, held against the one a year earlier, and at the foot
// the figure all of it adds up to. The figure of the page is its last sum; the line of Chart is another drawing
// of the same months.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import type { RevenueMonth, RevenueYear } from '@/api/api'
import type { RevenueMonth, RevenueYear } from '@/fake/api'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import { formatCurrency, formatDateTime, formatNumber } from '../../ui/format'

const props = defineProps<{
  year: RevenueYear | undefined
  loading: boolean
  /** Why it could not be read. */
  error?: string | undefined
  /** The orders behind a line. */
  behind: (month: RevenueMonth) => { path: string; query: Record<string, string> }
}>()
const emit = defineEmits<{ retry: [] }>()
const { t, locale } = useI18n()

const months = computed(() => props.year?.months ?? [])
/** Without a year before there is nothing to hold it against, and two columns less. */
const compared = computed(() => months.value.some(({ before }) => before !== null))
const columns = computed<TableColumn[]>(() => [
  { key: 'from', label: t('home.figure.month'), phone: 'title' },
  { key: 'orders', label: t('home.figure.count'), align: 'end', from: 30, hideOnPhone: true },
  ...(compared.value ? [
    { key: 'before', label: t('home.figure.before'), align: 'end', hideOnPhone: true } as const,
    { key: 'change', label: t('home.figure.change'), align: 'end', from: 38, hideOnPhone: true } as const,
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
  const [, euros = '', small = '', sign = ''] = /^(.*?)([.,]\d{2})(\D*)$/.exec(euro(props.year?.total ?? 0)) ?? []
  return { euros, small, sign }
})
const nameOf = ({ from }: { from: string }): string => formatDateTime(new Date(`${from}T00:00`), locale.value, { month: 'long', year: 'numeric' })
</script>

<template>
  <Table
    class="account" :columns="columns" :rows="months" row-key="from" :row-to="behind" :caption="t('home.figure.months')" :phone-bar="false" one-stop
    :loading="loading" :loading-rows="12" :error="error" @retry="emit('retry')"
  >
    <template #cell-from="{ row }">{{ nameOf(row) }}</template>
    <template #cell-orders="{ row }">{{ count(row.orders) }}</template>
    <template #cell-before="{ row }"><span class="account__before">{{ row.before === null ? '' : euro(row.before) }}</span></template>
    <template #cell-change="{ row }"><span v-if="changeOf(row) !== undefined" :data-less="changeOf(row)! < 0 || undefined">{{ euro(changeOf(row)!, { signDisplay: 'exceptZero' }) }}</span></template>
    <template #cell-revenue="{ row }">{{ euro(row.revenue) }}</template>
    <template #total-from>{{ t('home.figure.year') }}</template>
    <template #total-orders>{{ count(year!.orders) }}</template>
    <template #total-before><span class="account__before">{{ year!.before === null ? '' : euro(year!.before) }}</span></template>
    <template #total-change><span v-if="changeOf(whole!) !== undefined" :data-less="changeOf(whole!)! < 0 || undefined">{{ euro(changeOf(whole!)!, { signDisplay: 'exceptZero' }) }}</span></template>
    <template #total-revenue><strong class="account__sum">{{ sum.euros }}<small>{{ sum.small }}</small>{{ sum.sign }}</strong></template>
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
.account__sum > small { font-size: 0.5em; font-weight: var(--ui-weight-semibold); }
</style>
