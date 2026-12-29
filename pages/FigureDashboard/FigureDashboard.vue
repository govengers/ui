<script setup lang="ts">
// FigureDashboard recipe (D126): one headline figure with its year and the year before, then the money
// still to come in and where the rest came from. No boxes: rules and space do the grouping. Every
// figure leads to the orders it was added up from, and every column adds up to its last line. As a line
// over two columns, or as the two pages of an open account book.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live, type RevenueMonth } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import BarList from '../../ui/BarList/BarList.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Chart from '../../ui/Chart/Chart.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { useFailure } from '../../ui/failure'
import { formatCurrency, formatDateTime, formatNumber, formatPercent } from '../../ui/format'
import Waiting from './Waiting.vue'
import YearAccount from './YearAccount.vue'
import { messages } from './messages'

const props = withDefaults(defineProps<{
  /** `line`: the figure over its line. `account`: a line for each month and the figure as their sum, the columns beside it. */
  arrange?: 'line' | 'account' | undefined
}>(), { arrange: 'line' })
const { t, locale } = useI18n({ useScope: 'global', messages })

// The server adds up (D117): twelve whole months, the same ones for both, and the month that runs.
const year = useLive(live.revenueYear)
const by = useLive(live.revenueByCustomer, { limit: 6 })
const waiting = useTemplateRef<InstanceType<typeof Waiting>>('waiting')

const money = (value: number): string => formatCurrency(value, locale.value, 'EUR')
const whole = (value: number): string => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
/** In the account the month that runs has its cents, as the lines over it have. */
const told = (value: number): string => (props.arrange === 'account' ? money(value) : whole(value))
const cents = (value: number): number => Math.round(value * 100)
/** A difference of less than a euro has its cents, or it would be none. */
const apart = (value: number): string => (value < 1 ? money(value) : whole(value))
const short = (value: number): string => formatCurrency(value, locale.value, 'EUR', { notation: 'compact', maximumFractionDigits: 1 })
const counted = (key: string, n: number, more: Record<string, string> = {}): string => t(`home.figure.${key}`, { n: formatNumber(n, locale.value), ...more }, n)
const start = ({ from }: { from: string }): Date => new Date(`${from}T00:00`)
const monthName = (month: { from: string }, year?: 'numeric'): string => formatDateTime(start(month), locale.value, { month: 'long', year })
/** The orders a figure is the sum of. */
const behind = ({ from, to }: { from: string; to: string }, customerId?: string) => ({ path: '/orders', query: { status: 'paid,shipped', t: `${from}..${to}`, ...(customerId === undefined ? {} : { customerId }) } })

const months = computed<RevenueMonth[]>(() => year.data.value?.months ?? [])
const monthOf = (from: string): RevenueMonth | undefined => months.value.find(month => month.from === from)
const categories = computed(() => months.value.map(month => ({ key: month.from, label: monthName(month, 'numeric'), short: formatDateTime(start(month), locale.value, { month: 'short' }) })))
const series = computed(() => [
  { key: 'revenue', label: t('home.figure.title'), values: months.value.map(({ revenue }) => revenue) },
  ...(months.value.some(({ before }) => before !== null) ? [{ key: 'before', label: t('home.figure.before'), values: months.value.map(({ before }) => before), compare: 'line' as const, dashed: true }] : []),
])
/** How it stands against the twelve months before, and which of its months do not; with nothing to hold it against, which did most for it. */
const says = computed(() => {
  const { total, before } = year.data.value!
  const change = before ? total / before - 1 : undefined
  // So little that its share would be 0% is told in money.
  const share = (part: number): string => (Math.abs(part) < 0.0005 ? apart(Math.abs(total - before!)) : formatPercent(Math.abs(part), locale.value, 1))
  const held = change === undefined ? undefined : cents(total - before!) === 0 ? t('home.figure.same') : t(change > 0 ? 'home.figure.more' : 'home.figure.less', { share: share(change) })
  if (held === undefined) {
    const earning = months.value.filter(({ revenue }) => revenue > 0)
    const best = earning.length > 1 ? earning.reduce((top, month) => (month.revenue > top.revenue ? month : top)) : undefined
    return best ? t('home.figure.best', { month: monthName(best), value: whole(best.revenue) }) : ''
  }
  const short = (month: RevenueMonth): number => (month.before ?? 0) - month.revenue
  const below = months.value.filter((month) => cents(short(month)) > 0).sort((one, other) => short(other) - short(one))
  return `${held} ${below[0] ? counted('below', below.length, { month: monthName(below[0]), value: apart(short(below[0])) }) : t('home.figure.noneBelow')}`
})
const running = computed(() => (year.data.value?.running.orders ? year.data.value.running : undefined))
/** No whole month has brought money in yet: one sentence says what comes, and no ranking repeats it. What waits for its payment is shown all the same. */
const blank = computed(() => year.data.value?.orders === 0 && unread.value === undefined)
/** Until it has come again: what was so before the failure is no answer. */
const { failure: unread } = useFailure(year)
/** Nothing came at all: one notice and one Retry, not three. */
const failed = computed(() => [year, by].every(read => read.error.value && !read.data.value) && waiting.value?.failed === true)
function retry(): void {
  year.retry()
  by.retry()
  waiting.value?.retry()
}
const stale = computed(() => [year, by].some(read => read.stale.value && read.data.value !== undefined) || waiting.value?.stale)
</script>

<template>
  <Page data-page="home.dashboard" :data-arrange="arrange">
    <PageHeader :title="t('home.figure.title')">
      <template v-if="year.data.value?.orders" #subtitle><RouterLink class="paid" :to="behind(year.data.value)">{{ counted('paid', year.data.value.orders) }}</RouterLink>{{ t('home.figure.period', { from: monthName(year.data.value, 'numeric'), to: monthName({ from: year.data.value.to }, 'numeric') }) }}</template>
      <template v-else-if="!year.data.value && !year.error.value" #subtitle><Skeleton width="min(28rem, 100%)" /></template>
      <template v-if="stale" #actions><Badge variant="warning" dot>{{ t('ui.stale') }}</Badge></template>
    </PageHeader>

    <EmptyState v-if="failed" kind="failed" :title="t('home.figure.unread')"><template #action><Button data-action="retry" @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <div class="book">
      <section v-if="!failed" class="lead" :aria-label="t('home.figure.months')">
        <!-- In the very first month the money that is there leads; the year begins when the month is over. -->
        <EmptyState v-if="blank" kind="first-use" class="nothing" :title="running ? t('home.figure.begun', { month: monthName(running), value: told(running.revenue) }) : t('home.figure.nothing')" :description="t(running ? 'home.figure.begins' : 'home.figure.empty')">
          <template #action><Button :to="running ? behind(running) : '/orders'">{{ t('home.figure.first') }}</Button></template>
        </EmptyState>
        <YearAccount
          v-else-if="arrange === 'account'" :year="year.data.value" :loading="year.loading.value" :behind="behind" :error="unread ? t('ui.emptyFailed') : undefined" @retry="year.retry()"
        />
        <Chart
          v-else :label="t('home.figure.months')" type="area" size="figure" height="clamp(11rem, 22cqi, 16rem)" :by="t('home.figure.month')" :loading="year.loading.value" :categories="categories"
          :series="series" :format="money" :tick-format="short" :rest="year.data.value && { value: whole(year.data.value.total), label: says }" :error="unread ? t('ui.emptyFailed') : undefined" @retry="year.retry()"
        >
          <!-- Beside the value of the month that is read: the way to its orders. -->
          <template #reading="{ category }"><RouterLink v-if="monthOf(category.key)?.orders" class="month" :to="behind(monthOf(category.key)!)">{{ counted('orders', monthOf(category.key)!.orders) }}{{ ' ' }}<span class="ui-visually-hidden">{{ category.label }}</span></RouterLink></template>
        </Chart>
        <!-- The month that has just begun is told, never drawn: it would look like a fall. -->
        <p v-if="running && !blank" class="now">
          <span>{{ t('home.figure.soFar', { month: monthName(running) }) }}</span>
          <RouterLink class="now__figure" :to="behind(running)">{{ told(running.revenue) }}</RouterLink>
          <span v-if="running.before">{{ t('home.figure.whole', { month: monthName({ from: months[0]!.from }, 'numeric'), value: told(running.before) }) }}</span>
        </p>
        <p v-if="arrange === 'account' && year.data.value?.orders" class="says">{{ says }}</p>
      </section>

      <!-- Hidden, not gone: who waits reads on, or nobody would know when it is back. -->
      <div v-show="!failed && (!blank || waiting?.some || waiting?.failed)" class="columns">
        <Waiting ref="waiting" />
        <Card v-if="!blank" as="section" :title="t('home.figure.largest')" :description="t('home.figure.share')">
          <BarList
            :label="t('home.figure.largest')" :items="by.data.value?.largest.map(({ id, name, revenue }) => ({ key: id, label: name, value: revenue, to: behind(by.data.value!, id) })) ?? []" :format="money" :total="by.data.value?.total"
            :others="by.data.value && counted('others', by.data.value.customers - by.data.value.largest.length)" :whole="by.data.value && by.data.value.customers > 1 ? { label: counted('allCustomers', by.data.value.customers), to: behind(by.data.value) } : undefined" :rows="8" :loading="by.loading.value" :error="by.error.value && t('ui.emptyFailed')" @retry="by.retry()"
          />
        </Card>
      </div>
    </div>
  </Page>
</template>

<style scoped>
.paid { color: var(--ui-link-name); text-decoration-color: var(--ui-border-strong); }
/* The parts one below the other, as far apart as the parts of any page. */
.book { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-page-p); }
/* What stands beside the headline does not push it: both have the first line of the chart for themselves. */
.lead { display: grid; container-type: inline-size; }
.lead > * { grid-area: 1 / 1; min-width: 0; }
.nothing { margin-block-end: var(--ui-space-8); }
.now { display: grid; justify-self: end; align-self: start; justify-items: end; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.now__figure { color: var(--ui-ink); font-family: var(--ui-font-display); font-size: var(--ui-text-xl); font-weight: var(--ui-weight-display); text-decoration-color: var(--ui-border-strong); }
@media (pointer: coarse) {
  .now__figure { position: relative; }
  .now__figure::after { content: ""; position: absolute; inset: min(0px, (100% - var(--ui-touch-min)) / 2) 0; }
}
@container (max-width: 47.99rem) {
  .now { grid-area: 2 / 1; justify-self: stretch; justify-items: start; margin-block-start: var(--ui-space-4); }
}
/* Sections under a rule in every look, never boxes. They keep the distance they have from each other also from the chart. */
.columns { margin-block-start: max(0px, calc(var(--ui-grid-gap) - var(--ui-page-p))); --ui-card-box: 0; --ui-card-shadow: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(24rem, 100%), 1fr)); gap: var(--ui-space-8) var(--ui-space-12); container-type: normal; }
.columns > * { container-type: inline-size; }
/* A grid that goes on on the next sheet lays its columns over each other there. */
@media print { .columns { display: block; } .columns > * { break-inside: avoid; } .columns > * + * { margin-block-start: var(--ui-space-8); } }

/* The account is the left page of the book and the columns are the right one, so all of it is seen at once, on lines of
   one height. Under the sum the next account begins: the month that runs. */
[data-arrange="account"] {
  & .book { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-8) var(--ui-space-12); }
  & .lead { flex: 5 1 36rem; display: block; }
  & .columns { --ui-control-h: var(--ui-table-row-min); flex: 4 1 26rem; margin: 0; }
  & :is(.lead, .columns) { min-width: 0; }
  & .now { grid-template-columns: minmax(0, 1fr) auto; align-items: baseline; justify-self: stretch; justify-items: start; column-gap: var(--ui-space-4); margin: 0; padding: var(--ui-space-3) var(--ui-table-inset); border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
  & .now > :not(.now__figure) { grid-column: 1; }
  & .now__figure { grid-area: 1 / 2; font-size: var(--ui-text-lg); }
}
.says { margin: 0; padding: var(--ui-space-4) var(--ui-table-inset) 0; color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
@media (pointer: coarse) { .month { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } .now__figure { padding-block: calc((var(--ui-touch-min) - 1lh) / 2); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
@media (hover: hover) { .now__figure:hover, .paid:hover { text-decoration-color: currentColor; } }
</style>
