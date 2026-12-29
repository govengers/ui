<script setup lang="ts">
// Where the money went: are we inside the budget, on which day, who, and what got out of hand.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Figure from '../../../../../ui/Figure/Figure.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import PeriodPicker from '../../../../../ui/blocks/PeriodPicker/PeriodPicker.vue'
import { labelOf } from '../../../../../ui/blocks/PeriodPicker/period'
import { dayOf } from '../../../../../ui/dates'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { addDays, startOfMonth } from '../rules/time'
import { useReading, useStore } from '../store'
import AgentCosts from './AgentCosts.vue'
import CostsChart from './CostsChart.vue'
import CostsTable from './CostsTable.vue'
import StandsOut from './StandsOut.vue'
import { csvOf, download } from './csv'
import { firstMonth, lastMonth, useCosts } from './useCosts'

const { t, locale } = useI18n()
const { euro, now, longDay, monthName } = useWords()
const { loading, failed, retry } = useReading()
const { late } = useStore()
const shown = useCosts()
const { month, current, isNow, before, unused, costs, spent, budget, rows, open } = shown

const name = computed(() => labelOf(month.value, t, locale.value))
const lastDay = computed(() => longDay(addDays(startOfMonth(now.value.getTime()), costs.value.of - 1)))
/** What one comes for: of a month that is over whether the budget was kept, of the present one whether it will be. */
const note = computed(() => {
  if (!isNow.value) return t(spent.value > budget.value ? 'agents.costs.over' : 'agents.costs.kept', { of: euro(budget.value), rest: euro(Math.abs(budget.value - spent.value)) })
  const { pace } = costs.value
  return t(pace > budget.value ? 'agents.costs.willBeOver' : 'agents.costs.willBeUnder', { cost: euro(pace), last: lastDay.value, rest: euro(Math.abs(budget.value - pace)), of: euro(budget.value) })
})
const pace = computed(() => t('agents.costs.pace', { day: costs.value.day, of: costs.value.of, month: monthName(addDays(startOfMonth(now.value.getTime()), -1)), cost: euro(lastMonth) }))
/** Where the figures end as long as today has not been reported. */
const yesterday = computed(() => addDays(now.value.getTime(), -1))
function save(): void {
  const until = isNow.value && late.value ? `-until-${dayOf(new Date(yesterday.value)).slice(8)}` : ''
  download(`tillerway-costs-${month.value}${until}.csv`, csvOf(month.value, isNow.value ? costs.value : null, rows.value))
}
</script>

<template>
  <Page data-page="costs.month">
    <PageHeader :title="t('agents.nav.costs')" :actions="loading || failed || before || unused ? [] : [{ label: t('agents.costs.export', { month: name }), icon: 'download', action: 'exportCosts', run: save }]">
      <template v-if="!unused" #actions><PeriodPicker v-model="month" :kinds="['month']" :min="firstMonth" :max="current" :label="t('agents.costs.month')" /></template>
    </PageHeader>
    <EmptyState v-if="failed" kind="failed" :title="t('agents.costs.failed')" :description="t('agents.costs.failedText')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="unused" kind="first-use" :title="t('agents.costs.unused')" :description="t('agents.costs.unusedText')"><template #action><Button :to="linkTo('agents')!">{{ t('agents.agent.toList') }}</Button></template></EmptyState>
    <EmptyState v-else-if="before" kind="first-use" :title="t('agents.costs.before')" :description="t('agents.costs.beforeText')"><template v-if="!isNow" #action><Button @click="month = current">{{ t('agents.costs.toNow') }}</Button></template></EmptyState>
    <template v-else>
      <div class="top" data-panes :data-sums="!isNow || undefined">
        <section class="sum">
          <Figure :key="month" size="lg" :label="t('agents.costs.spent', { month: name })" :value="spent / 100" :format="(value) => euro(Math.round(value * 100))" :note="loading ? undefined : note" :loading="loading" />
          <Meter v-if="!loading" show="bar" :label="t('agents.costs.ofBudget')" :value="spent" :limit="budget" :format="euro" :warn-at="1" v-bind="isNow ? { note: pace, mark: { value: costs.pace, label: t('agents.costs.mark', { cost: euro(costs.pace), last: lastDay }) } } : { note: t('agents.costs.sumsOnly') }" />
          <p v-if="!loading && isNow && late" class="late">{{ t('agents.costs.late', { day: longDay(yesterday) }) }}</p>
          <StandsOut v-if="!loading && isNow" :shown="shown" />
        </section>
        <CostsChart v-if="isNow" :shown="shown" :loading="loading" />
      </div>
      <CostsTable :shown="shown" :loading="loading" />
    </template>
    <AgentCosts :id="loading || failed ? undefined : open" :shown="shown" />
  </Page>
</template>

<style scoped>
.top { display: grid; grid-template-columns: minmax(0, 24rem) minmax(0, 1fr); gap: var(--ui-space-8); }
/* A toast stands above the totals: they are what somebody looks at who has just changed a budget. */
@media (min-width: 48.0625rem) { :global(:root:has([data-page="costs.month"] tfoot)) { --ui-toast-lift: calc(var(--ui-table-row-min) + var(--ui-space-2)); } }
.late { margin: 0; color: var(--ui-warning-ink); font-size: var(--ui-text-sm); }
.sum { display: grid; align-content: start; gap: var(--ui-space-4); min-inline-size: 0; }
.top[data-sums] { grid-template-columns: minmax(0, 1fr); & > .sum > * { max-inline-size: 28rem; } }
@media (max-width: 64rem) { .top { grid-template-columns: minmax(0, 1fr); } }
</style>
