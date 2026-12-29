<script setup lang="ts">
// What stands over the sheet of an account: what is still missing on it, and for costs and revenue what
// they came to, beside the other months of the year. A balance is not asked by month: its course is the
// last column of the sheet.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import { daysOf, labelOf } from '../../../../../../ui/blocks/PeriodPicker/period'
import Button from '../../../../../../ui/Button/Button.vue'
import { useMedia } from '../../../../../../ui/media'
import { runningMonth } from '../../parts/period'
import { placeOf } from '../../parts/places'
import { useWords } from '../../parts/words'
import { sum } from '../../rules/money'
import { linkTo } from '../../routes'
import { accountOf, missingOn, result, supplierOf } from '../../state/derived'
import Months from './Months.vue'

const props = defineProps<{ no: string; period: string; /** Debit less credit of the period. */ moved: number; loading: boolean }>()
const emit = defineEmits<{ month: [to: string] }>()
const { t, locale } = useI18n()
const { money, account } = useWords()

const missing = computed(() => {
  const { bills, lines } = missingOn(props.no, daysOf(props.period))
  if (props.loading || bills.length + lines.length === 0) return undefined
  const [bill] = bills
  return bill === undefined
    ? { text: t('accounting.reports.sheet.missing.lines', { n: lines.length, amount: money(sum(lines.map(({ amount }) => amount)), { signed: true }) }, lines.length), to: linkTo('bank'), action: t('accounting.reports.missing.toBank', lines.length) }
    : { text: t('accounting.reports.sheet.missing.bills', { n: bills.length, supplier: supplierOf(bill.supplier)?.name ?? '', number: bill.no, amount: money(sum(bills.map(({ net }) => net))) }, bills.length), to: placeOf.bills(bill.id), action: t('accounting.reports.missing.toBills', bills.length) }
})

/** Per month, as it counts for the result; nothing for an account that carries a balance, or one nobody has used. */
const months = computed(() => result.value.get(props.no))
/** Costs are shown as people say them, without a sign. */
const costs = computed(() => accountOf(props.no)?.group !== 'Revenue')
const signed = (amount: number): number => (costs.value ? 0 - amount : amount)
const spoken = computed(() => (props.period === runningMonth() ? t('accounting.reports.soFar', { month: labelOf(props.period, t, locale.value) }) : labelOf(props.period, t, locale.value)))
/** On a phone the entries are what one came for; from month to month lead the arrows in the head. */
const phone = useMedia('(max-width: 39.99rem)')
</script>

<template>
  <Banner v-if="missing" variant="warning" live="off">{{ missing.text }}<template #action><Button size="sm" :to="missing.to">{{ missing.action }}</Button></template></Banner>
  <Months
    v-if="months && (loading || months.size > 0)" :period="period" :label="t(`accounting.reports.sheet.${costs ? 'spent' : 'earned'}`, { period: spoken })" :value="costs ? moved : 0 - moved" :of="(month) => signed(months?.get(month) ?? 0)"
    :chart="t('accounting.reports.sheet.chart', { account: account(no), year: period.slice(0, 4) })" :plain="phone" :loading="loading" @month="emit('month', $event)"
  />
</template>
