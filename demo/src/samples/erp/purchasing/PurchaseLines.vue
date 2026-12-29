<script setup lang="ts">
// What is bought and for how much: every price beside the one last paid, freight and services as lines
// of their own, the sum under them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { formatPercent } from '../../../../../ui/format'
import RecordLink from '../RecordLink.vue'
import RecordText from '../RecordText.vue'
import { useWords } from '../words'
import type { Purchase } from '../world/incoming'

const props = defineProps<{ purchase: Purchase }>()
const { t, locale } = useI18n()
const words = useWords()

interface Line { key: string; name: string; item: string | null; quantity: string; due: string; price: number | null; last: Purchase['order']['lines'][number]['last']; received: string | null; /** Before a yes: how many of them the days the plan knows ask for. */ enough: string | null; sum: number }
const rows = computed((): Line[] => [
  ...props.purchase.order.lines.map((line, index): Line => {
    const { unit = 'pcs', enough = line.quantity } = props.purchase.reach.find((each) => each.item === line.item) ?? {}
    const { status } = props.purchase.order
    return { key: `${line.item} ${index}`, due: line.received < line.quantity ? words.value.day(line.due) : '', name: line.name, item: line.item, quantity: words.value.quantity(line.quantity, unit), price: line.price, last: line.last, sum: line.sum,
      // Fewer than ordered, or more: the sum is for those that came.
      received: line.received > 0 && line.received !== line.quantity ? t(status === 'received' ? 'erp.buy.cameOf' : 'erp.buy.receivedOf', { quantity: words.value.quantity(line.received, unit) }) : null,
      enough: status !== 'approval' || enough >= line.quantity ? null : enough === 0 ? t('erp.buy.notNeeded', { day: words.value.day(props.purchase.days.at(-1)!) }) : t('erp.buy.enough', { quantity: words.value.quantity(enough, unit), day: words.value.day(props.purchase.days.at(-1)!) }),
    }
  }),
  ...props.purchase.order.charges.map(({ kind, text, amount }): Line => ({ key: kind, name: text ?? t(`erp.buy.charge.${kind}`), item: null, quantity: '', due: '', price: null, last: null, received: null, enough: null, sum: amount })),
])
/** An order that comes in parts: which of them comes when. */
const inParts = computed(() => props.purchase.order.status !== 'received' && new Set(props.purchase.order.lines.map((line) => line.due)).size > 1)
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('erp.buy.item'), wrap: true },
  ...(inParts.value ? [{ key: 'due', label: t('erp.buy.due') }] : []),
  ...(props.purchase.order.lines.length === 0 ? [] : [{ key: 'quantity', label: t('erp.buy.quantity'), align: 'end' as const }, { key: 'price', label: t('erp.buy.price'), align: 'end' as const }]),
  { key: 'sum', label: t('erp.buy.sum'), align: 'end' },
])
/** "+4.2%" against the price last paid. */
const change = ({ price, last }: Line): string => `${price! > last!.price ? '+' : '−'}${formatPercent(Math.abs(price! / last!.price - 1), locale.value, 1)}`
</script>

<template>
  <Table frameless :columns="columns" :rows="rows" row-key="key" :caption="t('erp.buy.lines', { order: purchase.order.id })">
    <template #cell-name="{ row }">{{ row.name }}<small v-if="row.item">{{ ' ' }}<RecordLink :id="row.item" /></small></template>
    <template #cell-quantity="{ row }">{{ row.quantity }}<small v-if="row.received">{{ ' ' + row.received }}</small><small v-if="row.enough" class="enough">{{ row.enough }}</small></template>
    <template #cell-price="{ row }"><span v-if="row.price !== null" class="price">{{ words.money(row.price) }}<small v-if="row.last !== null" :data-dearer="row.price > row.last.price || undefined"><RecordText :text="t('erp.buy.lastPaid', { price: words.money(row.last.price), order: row.last.order, change: change(row) })" /></small></span></template>
    <template #cell-sum="{ row }">{{ words.money(row.sum) }}</template>
    <template v-if="rows.length > 1" #total-sum>{{ words.money(purchase.order.total) }}</template>
  </Table>
</template>

<style scoped>
small { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
/* The price stands under the others, what it was before it; on a phone the price comes first. */
.price { display: inline-flex; flex-wrap: wrap; flex-direction: row-reverse; align-items: baseline; gap: 0 var(--ui-space-3); }
@container (max-width: 34rem) { .price { flex-direction: row; justify-content: flex-end; } }
.enough { display: block; }
[data-dearer] { color: var(--ui-warning-ink); }
</style>
