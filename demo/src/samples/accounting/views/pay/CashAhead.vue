<script setup lang="ts">
// The account until wages are due, with the ticked bills taken off: what is committed, and the same with
// every open invoice paid on its day. A tick redraws it at once.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../../../../../ui/Card/Card.vue'
import Chart from '../../../../../../ui/Chart/Chart.vue'
import Checkbox from '../../../../../../ui/Checkbox/Checkbox.vue'
import { own } from '../../../../../../ui/changed'
import { useWords } from '../../parts/words'
import { counted } from '../../state/cash'
import type { Payments } from './payments'

const props = defineProps<{ payments: Payments; loading: boolean }>()
const { t } = useI18n()
const { money, euros, date, shortDate } = useWords()
const { days, horizon } = props.payments

const euro = (value: number): string => money(Math.round(value * 100))
const categories = computed(() => days.value.map((day) => ({ key: day.date, label: date(day.date), short: shortDate(day.date) })))
const series = computed(() => (props.loading ? [] : [
  ...(counted.value ? [{ key: 'withInvoices', label: t('accounting.pay.cash.withInvoices'), values: days.value.map((day) => day.withInvoices / 100), tone: 1 as const, dashed: true, below: 'danger' as const }] : []),
  { key: 'committed', label: t('accounting.pay.cash.committed'), values: days.value.map((day) => day.committed / 100), tone: counted.value ? 'quiet' as const : 1 as const, below: 'danger' as const },
]))
</script>

<template>
  <Card :title="t('accounting.pay.cash.title', { date: date(horizon) })">
    <div class="ahead">
      <Chart
        type="step" :label="t('accounting.pay.cash.chart', { date: date(horizon) })" :categories="categories" :series="series" :format="euro" :tick-format="(value) => euros(value * 100)" :by="t('accounting.pay.cash.by')"
        :loading="loading"
      />
      <Checkbox :model-value="counted" name="countInvoices" :label="t('accounting.pay.cash.count')" @update:model-value="own(() => { counted = $event === true })" />
    </div>
  </Card>
</template>

<style scoped>
.ahead { display: grid; gap: var(--ui-space-3); }
</style>
