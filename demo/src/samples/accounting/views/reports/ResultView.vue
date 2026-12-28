<script setup lang="ts">
// Did we earn anything, and if not, what was it? What a month left, what moved it most, how the months
// went, and below it the accounts beside each other, every figure with the way to its entries.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import Chart from '../../../../../../ui/Chart/Chart.vue'
import { useMedia } from '../../../../../../ui/blocks/RangePicker/media'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'
import Figure from '../../../../../../ui/Figure/Figure.vue'
import { useAddress } from '../../parts/address'
import Button from '../../../../../../ui/Button/Button.vue'
import { csvOf, downloadText } from '../../parts/csv'
import { firstMonth, runningMonth } from '../../parts/period'
import { useWords } from '../../parts/words'
import { addMonths } from '../../rules/money'
import { monthsOf, resultChange, resultOf } from '../../rules/result'
import { linkTo } from '../../routes'
import { missingIn, result } from '../../state/derived'
import { reading } from '../../state/start'
import ResultTable from './ResultTable.vue'
import { useResultRows } from './result'

const props = defineProps<{ month: string }>()
const emit = defineEmits<{ month: [to: string] }>()
const { t } = useI18n()
const { money, euros, account, month: nameOf, monthYear, monthShort, locale } = useWords()

const loading = computed(() => reading.value === 'loading')
const running = computed(() => props.month === runningMonth())
const at = useAddress('reports', { open: 'Revenue' })
const opened = computed({ get: () => (at.open === '' ? [] : at.open.split('.')), set: (keys) => { at.open = keys.join('.') } })
const { rows, sums, choice } = useResultRows(() => props.month)

// ---- What was left ----
const before = computed(() => addMonths(props.month, -1))
/** A month that is still running is held against nothing. */
const compare = computed(() => (running.value || before.value < firstMonth() ? undefined : { value: resultOf(result.value, before.value), label: t('accounting.reports.than', { month: nameOf(before.value) }) }))
const driver = computed(() => {
  const moved = compare.value === undefined ? undefined : resultChange(result.value, props.month).driver
  if (moved === undefined) return undefined
  const income = moved.no.startsWith('8')
  return { no: moved.no, text: t(`accounting.reports.driver.${moved.change > 0 === income ? 'more' : 'less'}${income ? 'From' : 'For'}`, { amount: money(Math.abs(moved.change)) }) }
})

// ---- What is not in it yet ----
const missing = computed(() => {
  const { lines, bills } = missingIn(props.month)
  if (loading.value || lines + bills === 0) return undefined
  const parts = [lines > 0 ? t('accounting.reports.missing.lines', { n: lines }, lines) : '', bills > 0 ? t('accounting.reports.missing.bills', { n: bills }, bills) : ''].filter(Boolean)
  const to = lines > 0 ? linkTo('bank') : linkTo('bills')
  return {
    text: t('accounting.reports.missing.text', { what: new Intl.ListFormat(locale.value).format(parts), month: nameOf(props.month) }, lines + bills),
    ...(to ? { to, action: t(`accounting.reports.missing.${lines > 0 ? 'toBank' : 'toBills'}`, lines || bills) } : {}),
  }
})

// ---- How the months went ----
/** Those that have ended, and the running one only while it is looked at: half a month beside whole ones says something wrong. */
const months = computed(() => monthsOf(props.month.slice(0, 4), runningMonth()).filter((month) => month >= firstMonth() && (running.value || month < runningMonth())))
const categories = computed(() => months.value.map((month) => ({ key: month, label: month === runningMonth() ? t('accounting.reports.soFar', { month: monthYear(month) }) : monthYear(month), short: monthShort(month) })))
const series = computed(() => [{ key: 'result', label: t('accounting.reports.result'), values: loading.value ? [] : months.value.map((month) => resultOf(result.value, month)) }])
/** Over a bar whole euros are enough; to the cent it stands in the table. */
const rounded = (value: number): string => euros(Math.round(value / 100) * 100)
const phone = useMedia('(max-width: 39.99rem)')
const nothing = computed(() => !loading.value && rows.value.length === 0)

defineExpose({
  /** Which columns stand there: the button for it is in the head of the page. */
  choice,
  save: () => {
    const columns = choice.shown.value
    const line = (no: string, name: string, figures: Record<string, number | undefined>) => [no, name, ...columns.filter(({ key }) => key !== 'name').map(({ key }) => (key === 'share' ? Math.round((figures[key] ?? 0) * 10_000) || 0 : figures[key]))]
    downloadText(t('accounting.reports.file.result', { month: props.month }), csvOf([
      [t('accounting.reports.column.no'), t('accounting.reports.column.name'), ...columns.filter(({ key }) => key !== 'name').map(({ label }) => label)],
      ...rows.value.flatMap((group) => [line('', group.name, group.figures), ...(group.children ?? []).map((row) => line(row.no ?? '', row.name.replace(/^\d+ /, ''), row.figures))]),
      line('', t('accounting.reports.result'), sums.value.figures),
    ]))
  },
})
</script>

<template>
  <EmptyState v-if="nothing" kind="first-use" :title="t('accounting.reports.none.title', { month: nameOf(month) })" :description="t('accounting.reports.none.text')" />
  <template v-else>
    <Banner v-if="missing" variant="warning" live="off">
      {{ missing.text }}
      <template v-if="missing.to" #action><Button size="sm" :to="missing.to">{{ missing.action }}</Button></template>
    </Banner>

    <section class="top" :aria-label="t('accounting.reports.result')">
      <div class="left">
        <Figure :key="month" size="lg" :label="t(running ? 'accounting.reports.leftSoFar' : 'accounting.reports.left', { month: nameOf(month) })" :value="sums.figures.month ?? 0" :format="money" :compare="compare" :loading="loading" />
        <p v-if="driver && !loading" class="driver">{{ driver.text }} <component :is="linkTo('reports.account') ? RouterLink : 'span'" :to="linkTo('reports.account', { no: driver.no }, { period: month })">{{ account(driver.no) }}</component></p>
      </div>
      <Chart
        class="months" type="bar" size="sm" values :label="t('accounting.reports.chart', { year: month.slice(0, 4) })" :by="t('accounting.reports.month')" :categories="categories" :series="series" :format="rounded"
        :picked="month" :loading="loading" @update:picked="emit('month', $event)"
      />
    </section>

    <p v-if="phone && sums.figures.change !== undefined && !loading" class="legend" aria-hidden="true">{{ t('accounting.reports.legend', { month: nameOf(month), before: nameOf(before) }) }}</p>
    <ResultTable v-model:opened="opened" :month="month" :columns="choice.shown.value" :rows="rows" :sums="sums" :loading="loading" />
  </template>
</template>

<style scoped>
.top { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6) var(--ui-space-10); align-items: start; }
.left { display: grid; gap: var(--ui-space-2); }
.legend { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.driver { margin: 0; color: var(--ui-ink-2); text-wrap: pretty; }
@media (min-width: 64rem) { .top { grid-template-columns: minmax(0, 22rem) minmax(0, 1fr); } }
</style>
