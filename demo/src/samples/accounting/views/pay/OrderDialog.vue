<script setup lang="ts">
// The question before money leaves: to whom, when, how much, from which account. It stays open with the
// bank's reason when the bank does not take the order. What it shows is set when it opens.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useBillActs } from '../../acts/bills'
import { useWords } from '../../parts/words'
import { sum } from '../../rules/money'
import type { Row } from './payments'

const emit = defineEmits<{ ordered: [] }>()
const { t } = useI18n()
const { money, date } = useWords()
const { orderPayments } = useBillActs()

const open = ref(false)
const payments = ref<readonly Row[]>([])
const { form, busy, error, clear } = useSubmit(async () => {
  await orderPayments(payments.value.map(({ id }) => id), new Map(payments.value.map(({ id, on, amount }) => [id, { on, amount }])))
  open.value = false
  emit('ordered')
})
defineExpose({
  show(rows: readonly Row[]): void {
    payments.value = [...rows].sort((a, b) => a.on.localeCompare(b.on))
    clear()
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model="open" :title="t('accounting.pay.dialog.title', { n: payments.length }, payments.length)" :description="t('accounting.pay.dialog.from', { account: t('accounting.bank.account') })" :form="form" :busy="busy" :error="error">
    <table>
      <caption class="ui-visually-hidden">{{ t('accounting.pay.dialog.caption') }}</caption>
      <thead class="ui-visually-hidden"><tr><th scope="col">{{ t('accounting.pay.column.supplier') }}</th><th scope="col">{{ t('accounting.pay.column.payOn') }}</th><th scope="col">{{ t('accounting.pay.column.amount') }}</th></tr></thead>
      <tbody>
        <tr v-for="row in payments" :key="row.id"><th scope="row">{{ row.supplier }}<span class="no">{{ row.number }}</span></th><td class="day">{{ date(row.on) }}</td><td class="figure">{{ money(row.amount) }}</td></tr>
      </tbody>
      <tfoot><tr><th scope="row" colspan="2">{{ t('accounting.pay.dialog.total') }}</th><td class="figure"><span class="sum">{{ money(sum(payments.map(({ amount }) => amount))) }}</span></td></tr></tfoot>
    </table>
    <template #actions="{ close }">
      <Button variant="ghost" @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="orderPayments" :loading="busy">{{ t('accounting.pay.dialog.order', { amount: money(sum(payments.map(({ amount }) => amount))) }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
table { inline-size: 100%; border-collapse: collapse; }
th, td { padding-block: var(--ui-space-2); text-align: start; vertical-align: top; font-weight: var(--ui-weight-normal); }
tbody tr { border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
.no { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.day { padding-inline: var(--ui-space-3); color: var(--ui-ink-2); white-space: nowrap; }
.figure { text-align: end; font-family: var(--ui-font-figures); white-space: nowrap; }
.sum { font-weight: var(--ui-weight-semibold); border-block-end: calc(3 * var(--ui-border-width)) double var(--ui-ink); }
</style>
