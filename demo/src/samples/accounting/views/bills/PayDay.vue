<script setup lang="ts">
// The day on which a bill is paid: in its row, and in the drawer. Only days on which a bank pays; the
// two or three that make sense are one press away.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '../../../../../../ui/DateField/DateField.vue'
import { useBillActs } from '../../acts/bills'
import { useWords } from '../../parts/words'
import type { Bill } from '../../rules/types'
import { today } from '../../state/books'
import { bankingDay, isBankingDay, paymentOf, supplierOf } from '../../state/derived'

const props = defineProps<{ bill: Bill; size?: 'sm' | 'md' }>()
const { t } = useI18n()
const { date, shortDate } = useWords()
const { setPayDate } = useBillActs()

const on = computed(() => paymentOf(props.bill).on)
const refuse = (day: string): string | undefined => (isBankingDay(day) ? undefined : t('accounting.refused.noBankingDay', { date: date(day) }))
const choices = computed(() => {
  const { due, discount } = props.bill
  const days = [
    { key: 'today', day: today() },
    ...(discount && bankingDay(discount.until) > today() ? [{ key: 'withDiscount', day: bankingDay(discount.until) }] : []),
    ...(bankingDay(due) > today() ? [{ key: 'onDue', day: bankingDay(due) }] : []),
  ]
  return days.map(({ key, day }) => ({ label: t(`accounting.pay.${key}`, { date: shortDate(day) }), day }))
})
</script>

<template>
  <DateField
    :model-value="on" :name="`payOn-${bill.id}`" :aria-label="t('accounting.pay.dayOf', { party: supplierOf(bill.supplier)?.name })" :size="size" region="de" :min="today()" :blocked="refuse" :choices="choices"
    data-action="setPayDate" @update:model-value="$event && $event !== on && setPayDate(bill.id, $event)"
  />
</template>
