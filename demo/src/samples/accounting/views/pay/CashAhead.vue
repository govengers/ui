<script setup lang="ts">
// The account until wages are due, with the ticked bills taken off: what is committed, and the same with
// every open invoice paid on its day. A tick redraws it at once.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Card from '../../../../../../ui/Card/Card.vue'
import Chart from '../../../../../../ui/Chart/Chart.vue'
import Checkbox from '../../../../../../ui/Checkbox/Checkbox.vue'
import { own } from '../../../../../../ui/changed'
import { formatNumber } from '../../../../../../ui/format'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { useWords } from '../../parts/words'
import { linkTo } from '../../routes'
import { overdueSum } from '../../state/cash'
import { bank } from '../../state/derived'
import { reading } from '../../state/start'
import { counted, type Payments } from './payments'

const props = defineProps<{ payments: Payments }>()
const { t } = useI18n()
const { money, date, shortDate, locale } = useWords()
const { days, lowestSure, lowestHoped, horizon } = props.payments

const euro = (value: number): string => money(Math.round(value * 100))
const categories = computed(() => days.value.map((day) => ({ key: day.date, label: date(day.date), short: shortDate(day.date) })))
const series = computed(() => (reading.value === 'loading' ? [] : [
  ...(counted.value ? [{ key: 'withInvoices', label: t('accounting.pay.cash.withInvoices'), values: days.value.map((day) => day.withInvoices / 100), tone: 1 as const, dashed: true, below: 'danger' as const }] : []),
  { key: 'committed', label: t('accounting.pay.cash.committed'), values: days.value.map((day) => day.committed / 100), tone: counted.value ? 'quiet' as const : 1 as const, below: 'danger' as const },
]))
/** The one sentence the picture leaves to do something about. */
const warning = computed(() => {
  const [sure, hoped] = [lowestSure.value, lowestHoped.value]
  if (sure.committed >= 0) return undefined
  const anyway = hoped.withInvoices < 0
  const { date: day, amount } = anyway ? { date: hoped.date, amount: hoped.withInvoices } : { date: sure.date, amount: sure.committed }
  return { anyway, text: t(`accounting.pay.cash.${anyway ? 'shortAnyway' : 'short'}`, { amount: money(-amount), date: date(day) }) }
})
const remind = computed(() => (overdueSum.value > 0 ? linkTo('invoices') : undefined))
</script>

<template>
  <Card :title="t('accounting.pay.cash.title', { date: date(horizon) })" :description="reading === 'loading' ? undefined : t('accounting.pay.cash.now', { date: date(bank.asOf), amount: money(bank.statement) })">
    <div class="ahead">
      <Checkbox :model-value="counted" name="countInvoices" :label="t('accounting.pay.cash.count')" @update:model-value="own(() => { counted = $event === true })" />
      <Chart
        type="step" :label="t('accounting.pay.cash.chart', { date: date(horizon) })" :categories="categories" :series="series" :format="euro" :tick-format="(value) => formatNumber(value, locale)" :by="t('accounting.pay.cash.by')"
        :loading="reading === 'loading'"
      />
      <p v-if="warning && reading !== 'loading'" class="short" :data-anyway="warning.anyway || undefined">
        <Icon :name="warning.anyway ? 'circle-exclamation-point' : 'triangle-exclamation-point'" size="sm" />
        <span>{{ warning.text }}<template v-if="overdueSum > 0">{{ ' ' }}{{ t('accounting.pay.cash.overdue', { amount: money(overdueSum) }) }} <RouterLink v-if="remind" :to="remind">{{ t('accounting.pay.cash.remind') }}</RouterLink></template></span>
      </p>
    </div>
  </Card>
</template>

<style scoped>
.ahead { display: grid; gap: var(--ui-space-4); }
.short { display: flex; gap: var(--ui-space-2); margin: 0; font-size: var(--ui-text-sm); color: var(--ui-ink-2); text-wrap: pretty; }
.short > .ui-icon { flex: none; margin-block-start: .15em; color: var(--ui-warning-ink); }
.short[data-anyway] > .ui-icon { color: var(--ui-danger); }
</style>
