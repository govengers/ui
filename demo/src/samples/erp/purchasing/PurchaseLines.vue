<script setup lang="ts">
// What is bought and for how much: every price beside the one last paid, freight and services as lines
// of their own, the sum under them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { formatNumber } from '../../../../../ui/format'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import type { Purchase } from '../world/incoming'

const props = defineProps<{ purchase: Purchase }>()
const { t, locale } = useI18n()
const words = useWords()

interface Line { key: string; name: string; item: string | null; quantity: string; price: number | null; last: number | null; received: string | null; sum: number }
const rows = computed((): Line[] => [
  ...props.purchase.order.lines.map((line): Line => {
    const unit = props.purchase.reach.find((each) => each.item === line.item)?.unit ?? 'pcs'
    return { key: line.item, name: line.name, item: line.item, quantity: words.value.quantity(line.quantity, unit), price: line.price, last: line.last === line.price ? null : line.last, received: line.received > 0 && line.received < line.quantity ? words.value.quantity(line.received, unit) : null, sum: line.sum }
  }),
  ...props.purchase.order.charges.map((charge): Line => ({ key: charge.text, name: charge.text, item: null, quantity: '', price: null, last: null, received: null, sum: charge.amount })),
])
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('erp.buy.item'), wrap: true },
  ...(props.purchase.order.lines.length === 0 ? [] : [{ key: 'quantity', label: t('erp.buy.quantity'), align: 'end' as const }, { key: 'price', label: t('erp.buy.price'), align: 'end' as const }]),
  { key: 'sum', label: t('erp.buy.sum'), align: 'end' },
])
/** "+4.2 %" against the price last paid. */
const change = ({ price, last }: Line): string => `${price! > last! ? '+' : '−'}${formatNumber(Math.round(Math.abs(price! / last! - 1) * 1000) / 10, locale.value)} %`
</script>

<template>
  <Table class="lines" frameless :columns="columns" :rows="rows" row-key="key" :caption="t('erp.buy.lines', { order: purchase.order.id })">
    <template #cell-name="{ row }">{{ row.name }}<small v-if="row.item">{{ ' ' }}<RecordLink :id="row.item" /></small></template>
    <template #cell-quantity="{ row }">{{ row.quantity }}<small v-if="row.received">{{ ' ' + t('erp.buy.receivedOf', { quantity: row.received }) }}</small></template>
    <template #cell-price="{ row }"><template v-if="row.price !== null"><small v-if="row.last !== null" class="last" :data-dearer="row.price > row.last || undefined">{{ t('erp.buy.lastPaid', { price: words.money(row.last), change: change(row) }) }}</small>{{ words.money(row.price) }}</template></template>
    <template #cell-sum="{ row }">{{ words.money(row.sum) }}</template>
    <template v-if="rows.length > 1" #total-sum>{{ words.money(purchase.order.total) }}</template>
  </Table>
</template>

<style scoped>
/* Two lines each and no head: they begin where the text around them begins. */
@container purchase (max-width: 34rem) { .lines { margin-inline: calc(-1 * var(--lines-bleed, var(--ui-table-inset))); width: auto; } }
small { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.last { margin-inline-end: var(--ui-space-3); }
[data-dearer] { color: var(--ui-warning-ink); }
</style>
