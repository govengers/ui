<script setup lang="ts">
// Which bills go out, and is there still enough on the account when wages are due? All of them are
// ticked to begin with; a tick or another day redraws the account beside them.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import { own } from '../../../../../ui/changed'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { offerPayActs } from '../acts/agent'
import { useBillActs } from '../acts/bills'
import { onStatement } from '../commands/bills'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { sum } from '../rules/money'
import { linkTo } from '../routes'
import { books } from '../state/books'
import { billRows, supplierOf } from '../state/derived'
import { waitingDocuments } from '../state/documents'
import { reading } from '../state/start'
import BillDrawer from './bills/BillDrawer.vue'
import BillsHead from './bills/BillsHead.vue'
import NoBills from './bills/NoBills.vue'
import PayDay from './bills/PayDay.vue'
import CashAhead from './pay/CashAhead.vue'
import CashLowest from './pay/CashLowest.vue'
import OrderDialog from './pay/OrderDialog.vue'
import { usePayments } from './pay/payments'

const { t } = useI18n()
const { money, date, shortDate, due } = useWords()
const { cancelOrders } = useBillActs()
offerPayActs()
const pay = usePayments()
const { at, sort, rows, chosen, payments, total, todays, nameOf, direct } = pay

const loading = computed(() => reading.value === 'loading')
const nothing = computed(() => !loading.value && Object.keys(books.bills).length === 0)
/** The amounts of all three lists stand under each other. */
const figures = { align: 'end', width: '7rem' } as const
const discounts = computed(() => rows.value.some(({ discount }) => discount))
const columns = computed((): TableColumn[] => [
  { key: 'supplier', label: t('accounting.pay.column.supplier'), sortable: true, kind: 'text' },
  { key: 'number', label: t('accounting.pay.column.number'), figures: true, from: discounts.value ? 52 : 44, hideOnPhone: true },
  { key: 'due', label: t('accounting.pay.column.due'), sortable: true, kind: 'date', width: '7rem' },
  ...(discounts.value ? [{ key: 'discount', label: t('accounting.pay.column.discount'), from: 44 }] : []),
  { key: 'on', label: t('accounting.pay.column.payOn'), sortable: true, kind: 'date', edit: true, width: '9rem', hideOnPhone: true },
  { key: 'amount', label: t('accounting.pay.column.amount'), sortable: 'desc', ...figures },
])
const tick = (ids: readonly (string | number)[]): void => { own(() => { chosen.value = ids.map(String) }) }

// ---- What is on its way ----
const ordered = computed(() => billRows.value.filter(({ state, row }) => state === 'ordered' && !onStatement(row.id)).map(({ row }) => {
  const order = books.orders[row.id]!
  return { id: row.id, supplier: supplierOf(row.supplier)?.name ?? row.supplier, number: row.no, on: order.on, amount: order.amount }
}).sort((a, b) => a.on.localeCompare(b.on)))
const byItself = computed(() => direct.value.map(({ date: on, of, amount }) => {
  const bill = books.bills[of]
  return { id: of, on, what: bill ? `${supplierOf(bill.supplier)?.name}, ${bill.no}` : nameOf(of), to: of.startsWith('vat:') ? linkTo('vat', { month: of.slice(4) }) : undefined, amount: -amount }
}))
const plain = computed((): TableColumn[] => [
  { key: 'supplier', label: t('accounting.pay.column.supplier') }, { key: 'number', label: t('accounting.pay.column.number'), figures: true, from: 40, hideOnPhone: true },
  { key: 'on', label: t('accounting.pay.column.payOn'), figures: true, width: '8rem' }, { key: 'amount', label: t('accounting.pay.column.amount'), ...figures },
])
const byWhat = computed((): TableColumn[] => [
  { key: 'what', label: t('accounting.pay.column.what'), wrap: true }, { key: 'on', label: t('accounting.pay.column.day'), figures: true, width: '8rem' }, { key: 'amount', label: t('accounting.pay.column.amount'), ...figures },
])

const dialog = ref<InstanceType<typeof OrderDialog> | null>(null)
const list = useTemplateRef<HTMLElement>('list')
/** Not before the books are there, and not while a day that was typed is refused: the old one would go out in its place. In a window that has got narrow the column is gone, and the row says the day that counts. */
function order(): void {
  const wrong = [...list.value?.querySelectorAll<HTMLElement>('.goes [aria-invalid="true"]') ?? []].find((field) => field.checkVisibility?.() !== false)
  if (wrong) wrong.focus()
  else if (!loading.value && payments.value.length > 0) dialog.value?.show(payments.value)
}
useShortcuts(() => t('accounting.pay.keys.group'), () => (!loading.value && payments.value.length > 0 ? [{ keys: 'mod+enter', label: t('accounting.pay.keys.order'), inFields: true, run: order }] : []))
/** The rows went from the upper list to the lower one, and so does the eye. */
const orderedHead = ref<HTMLElement | null>(null)
const afterOrder = (): void => { void nextTick(() => orderedHead.value?.focus()) }

const none = computed(() => (waitingDocuments.value.length > 0 ? t('accounting.pay.none.check', { n: waitingDocuments.value.length }, waitingDocuments.value.length) : t(`accounting.pay.none.${ordered.value.length > 0 ? 'ordered' : 'all'}`)))
</script>

<template>
  <Page data-page="bills.pay">
    <BillsHead view="bills.pay" />
    <ReadFailed />
    <NoBills v-if="nothing" />
    <div v-else class="room"><div class="desk">
      <CashLowest class="low" :payments="pay" :loading="loading" />
      <div ref="list" class="bills">
        <EmptyState v-if="!loading && rows.length === 0" kind="all-clear" :title="t('accounting.pay.none.title')" :description="none"><template v-if="waitingDocuments.length > 0" #action><Button :to="linkTo('bills')">{{ t('accounting.pay.none.toCheck') }}</Button></template></EmptyState>
        <Table
          v-else v-model:sort="sort" :selected="loading ? [] : chosen" :columns="columns" :rows="loading ? [] : rows" row-key="id" selectable :row-attrs="({ id }) => ({ class: chosen.includes(id) ? 'goes' : 'stays' })" :loading="loading" :loading-rows="5" :caption="t('accounting.pay.caption')"
          @update:selected="tick" @row-click="at.id = $event.id"
        >
          <template #toolbar><span class="hint" :data-done="payments.length > 0 || undefined">{{ t('accounting.pay.hint') }}</span></template>
          <template #bulk><Button variant="primary" keys="mod+enter" @click="order">{{ t('accounting.pay.dialog.order', { amount: money(total) }) }}</Button></template>
          <template #cell-due="{ row }"><span class="when" :class="{ late: row.late }" :title="date(row.due)">{{ due(row.due) }}</span><span class="on-phone"><span :class="{ late: row.late }">{{ row.late ? due(row.due) : t('accounting.pay.dueOn', { day: due(row.due) }) }}</span>{{ chosen.includes(row.id) ? t('accounting.pay.goesOn', { date: shortDate(row.on) }) : '' }}</span></template>
          <template #cell-discount="{ row }"><template v-if="row.discount">{{ row.saved > 0 ? t('accounting.pay.saves', { amount: money(row.saved), date: shortDate(row.discount.until) }) : t('accounting.pay.lost', { amount: money(row.discount.amount) }) }}</template></template>
          <template #cell-on="{ row }"><PayDay v-if="books.bills[row.id]" :bill="books.bills[row.id]!" class="day" size="sm" /></template>
          <template #cell-amount="{ row }">{{ money(row.amount) }}</template>
          <template v-if="payments.length > 0" #total-supplier>{{ payments.length < rows.length ? t('accounting.pay.sumOf', { n: payments.length, all: rows.length }) : t('accounting.pay.sum', { n: rows.length }, rows.length) }}<template v-if="todays > 0 && todays < total">, {{ t('accounting.pay.sumToday', { amount: money(todays) }) }}</template></template>
          <template v-if="payments.length > 0" #total-amount>{{ money(total) }}</template>
        </Table>

        <section v-if="!loading && ordered.length > 0">
          <header><h2 ref="orderedHead" tabindex="-1">{{ t('accounting.pay.ordered.title') }}</h2><Button v-if="ordered.length > 1" size="sm" variant="ghost" data-action="cancelOrder" @click="cancelOrders(ordered.map(({ id }) => id))">{{ t('accounting.pay.ordered.cancelAll') }}</Button></header>
          <p class="note">{{ t('accounting.pay.ordered.note') }}</p>
          <Table :columns="plain" :rows="ordered" row-key="id" :phone-bar="false" :caption="t('accounting.pay.ordered.title')" @row-click="at.id = $event.id">
            <template #cell-on="{ row }">{{ date(row.on) }}</template>
            <template #cell-amount="{ row }">{{ money(row.amount) }}</template>
            <template #total-amount>{{ money(sum(ordered.map(({ amount }) => amount))) }}</template>
            <template #actions="{ row }"><Button size="sm" variant="ghost" data-action="cancelOrder" @click="cancelOrders([row.id])">{{ t('accounting.pay.ordered.cancel') }}</Button></template>
          </Table>
        </section>
      </div>
      <CashAhead class="ahead" :payments="pay" :loading="loading" />
      <section v-if="loading || byItself.length > 0" class="direct">
        <header><h2>{{ t('accounting.pay.direct.title') }}</h2></header>
        <Table :columns="byWhat" :rows="loading ? [] : byItself" row-key="id" :loading="loading" :loading-rows="7" :phone-bar="false" density="compact" :caption="t('accounting.pay.direct.title')">
          <template #cell-what="{ row }"><RouterLink v-if="row.to" :to="row.to">{{ row.what }}</RouterLink><template v-else>{{ row.what }}</template></template>
          <template #cell-on="{ row }">{{ date(row.on) }}</template>
          <template #cell-amount="{ row }">{{ money(row.amount) }}</template>
        </Table>
      </section>
    </div></div>
    <OrderDialog ref="dialog" @ordered="afterOrder" />
    <BillDrawer v-model="at.id" :ids="(ordered.some(({ id }) => id === at.id) ? ordered : rows).map(({ id }) => id)" />
  </Page>
</template>

<style scoped>
.room { container-type: inline-size; }
.desk { display: grid; gap: var(--ui-space-6); }
.bills { display: grid; align-content: start; gap: var(--ui-space-8); min-width: 0; }
.ahead { min-width: 0; }
.hint { display: flex; align-items: center; min-height: var(--ui-control-h); }
.hint, .note { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.note { margin: 0; }
.late { color: var(--ui-danger); }
.day { inline-size: 9rem; }
/* Here a tick is the normal case: the rows that stay behind step back, not the ones that go. */
.bills :deep(.goes) { --ui-selected: transparent; --ui-on-selected: var(--ui-ink); }
.bills :deep(.stays) { color: var(--ui-muted); }
/* On a phone there is no head over the days: the second line says which is which. The day of the payment is changed in the drawer. */
.on-phone { display: none; }
@container (max-width: 34rem) {
  .on-phone { display: inline; }
  .when { display: none; }
  .hint[data-done] { display: none; }
}
section { display: grid; gap: var(--ui-space-2); }
section header { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); min-height: var(--ui-control-h-sm); }
h2 { margin: 0; font-size: var(--ui-text-lg); }
h2:focus-visible { outline: none; }
/* What a tick does stands beside the ticks as soon as there is room for both. */
@container (min-width: 57rem) {
  .desk { grid-template: "bills low" auto "bills ahead" auto "direct ahead" 1fr / minmax(0, 1fr) clamp(20rem, 32cqi, 24rem); column-gap: var(--ui-space-8); }
  .direct { grid-area: direct; align-content: start; }
  .low { grid-area: low; }
  .bills { grid-area: bills; }
  .ahead { grid-area: ahead; align-self: start; }
}
</style>
