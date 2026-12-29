<script setup lang="ts">
// What runs low, by supplier: everything is ticked and rounded to whole packs, so most mornings one
// press per supplier is all there is to do. Whoever changes a quantity sees at once what it costs.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import { dayOf, today } from '../../../../../ui/dates'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Field from '../../../../../ui/Field/Field.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import Table, { type TableColumn, type TableKey } from '../../../../../ui/Table/Table.vue'
import RecordLink from '../RecordLink.vue'
import { useSteady } from '../../../../../ui/steady'
import { useWords } from '../words'
import { live } from '../world'
import { useBasket, type ProposalLine } from './basket'
import PlaceOrder from './PlaceOrder.vue'

defineOptions({ name: 'ToOrder' })
const { t } = useI18n()
const words = useWords()
const read = useLive(live.toOrder)
const { pickOf, set, forget, orderOf } = useBasket()

const all = computed(() => read.data.value ?? [])
const rows = computed(() => all.value.flatMap(({ supplier, lines }) => lines.map((line) => ({ ...line, supplier, id: line.item }))))
type Row = ProposalLine & { supplier: string; id: string }
const orders = computed(() => new Map(all.value.map((each) => [each.supplier, orderOf(each)])))
const groups = computed(() => all.value.map(({ supplier, name }) => ({ key: supplier, label: name })))
const columns = computed((): TableColumn[] => [
  { key: 'name', label: t('erp.buy.item') },
  { key: 'missing', label: t('erp.buy.reason'), wrap: true, from: 54 },
  { key: 'orderBy', label: t('erp.buy.orderBy'), from: 54 },
  { key: 'quantity', label: t('erp.buy.quantity'), align: 'end', edit: true, width: '9rem' },
  { key: 'price', label: t('erp.buy.price'), align: 'end', hideOnPhone: true, from: 58 },
  { key: 'sum', label: t('erp.buy.sum'), align: 'end' },
])

/** The first one with something that has to go out today is the one to begin with; the others have "today" in their rows. */
const first = computed(() => all.value.find(({ lines }) => lines.some((line) => line.today && pickOf(line).take))?.supplier)
const reason = (line: Row): string => (line.reason === 'short' ? t(line.grows ? 'erp.shortages.grows' : 'erp.shortages.from', { quantity: words.value.quantity(line.missing, line.unit), day: words.value.day(line.day) }) : dayOf(new Date(line.day)) === today() ? t('erp.stock.lastsLowNow') : t('erp.stock.lastsLow', { day: words.value.day(line.day) }))
/** It begins the line under the name. */
const orderBy = (line: Row): string => {
  const said = line.today ? t('erp.shortages.orderToday') : t('erp.shortages.orderBy', { day: words.value.day(line.orderBy) })
  return said.charAt(0).toUpperCase() + said.slice(1)
}
const steady = useSteady(() => all.value.map(({ supplier }) => supplier).join(' ') || undefined)
const sumOf = (line: Row): string => { const { quantity, take } = pickOf(line); return take && quantity !== null ? words.value.money(quantity * line.price) : '' }
/** Folded away the field could not take the focus. */
const folded = ref<TableKey[]>([])
async function toQuantity(item: string): Promise<void> {
  folded.value = folded.value.filter((key) => key !== rows.value.find((line) => line.item === item)?.supplier)
  await nextTick()
  document.querySelector<HTMLElement>(`[data-page="purchasing"] [name="quantity-${item}"]`)?.focus()
}
/** Freight, and how near one is to going without. */
function freightOf(supplier: string): string {
  const { goods, freight, missing } = orders.value.get(supplier)!
  if (goods === 0) return ''
  return freight === 0 ? t('erp.buy.freeFreight') : t('erp.buy.freight', { freight: words.value.money(freight), missing: words.value.money(missing) })
}
</script>

<template>
  <EmptyState v-if="read.error.value && !read.data.value" kind="failed" :title="t('erp.buy.failed')" :description="t('erp.shortages.failedText')"><template #action><Button @click="read.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
  <EmptyState v-else-if="read.data.value && rows.length === 0" kind="all-clear" :title="t('erp.buy.nothingRunsLow')" :description="t('erp.buy.nothingRunsLowText')" />
 <template v-else>
  <Banner :open="read.error.value !== undefined" variant="danger">{{ t('erp.buy.old') }}<template #action><Button size="sm" @click="read.retry">{{ t('ui.retry') }}</Button></template></Banner>
  <!-- Once an order is out the next supplier stands where its button was: a second quick press is not for him. -->
  <Table v-model:folded="folded" v-bind="steady" :columns="columns" :rows="rows" row-key="id" group-by="supplier" :groups="groups" group-totals-only :loading="read.data.value === undefined" :loading-rows="6" :caption="t('erp.buy.tab.order')">
    <template #total-sum="{ group }"><PlaceOrder v-if="group" :order="orders.get(String(group.key))!" :from="read.data.value" :first="group.key === first" :freight="freightOf(String(group.key))" @placed="forget" @missing="toQuantity" /></template>
    <template #total-missing="{ group }"><span class="freight">{{ freightOf(String(group!.key)) }}</span></template>
    <template #cell-name="{ row }"><span class="item"><Checkbox :model-value="pickOf(row).take" :name="`take-${row.item}`" :label="row.name" @update:model-value="set(row.item, { take: $event === true })" /><small><RecordLink :id="row.item" /></small></span>
      <!-- With less room for columns it stands under the name, with the day. -->
      <span class="why"><span :data-today="row.today || undefined">{{ orderBy(row) }}</span><span :data-short="row.reason === 'short' || undefined">{{ reason(row) }}</span><span v-if="row.late" data-short>{{ t('erp.buy.tooLate', { day: words.day(row.late) }) }}</span><span class="each">{{ t('erp.buy.each', { price: words.money(row.price) }) }}</span></span>
    </template>
    <template #cell-missing="{ row }"><span :data-short="row.reason === 'short' || undefined">{{ reason(row) }}</span><template v-if="row.late">, <span data-short>{{ t('erp.buy.tooLate', { day: words.day(row.late) }) }}</span></template></template>
    <template #cell-orderBy="{ row }"><span :data-today="row.today || undefined">{{ row.today ? t('erp.buy.today') : words.day(row.orderBy) }}</span></template>
    <template #cell-quantity="{ row }">
      <Field :label="t('erp.buy.quantityOf', { name: row.name })" hide-label class="quantity"><NumberField :model-value="pickOf(row).quantity" size="sm" block :name="`quantity-${row.item}`" :unit="words.unit(row.unit)" :min="row.least" :pack="row.multiple > 1 ? row.multiple : undefined" :disabled="!pickOf(row).take" @update:model-value="set(row.item, { quantity: $event })" /></Field>
    </template>
    <template #cell-price="{ row }">{{ words.money(row.price) }}</template>
    <template #cell-sum="{ row }">{{ sumOf(row) }}</template>
  </Table>
 </template>
</template>

<style scoped>
.freight { display: block; white-space: normal; text-wrap: balance; color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.quantity { min-width: 9rem; }
/* Its buttons are as large as a finger there. */
@media (pointer: coarse) { .quantity { min-width: 11rem; } }
.item { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0 var(--ui-space-2); white-space: normal; }
small { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
[data-short], [data-today] { color: var(--ui-warning-ink); }
[data-today] { font-weight: var(--ui-weight-medium); }
.why { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); white-space: normal; }
@container (min-width: 54rem) { .why > :not(.each) { display: none; } }
/* From here on the price has its column, too. */
@container (min-width: 58rem) { .why { display: none; } .item { flex-wrap: nowrap; white-space: nowrap; } }
</style>
