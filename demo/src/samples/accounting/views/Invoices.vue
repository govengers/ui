<script setup lang="ts">
// Who owes us money, since when, and have we reminded them? Opens on what is overdue; a row opens the
// invoice beside the list, and chosen rows are reminded with one letter per customer.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import ShareBar from '../../../../../ui/ShareBar/ShareBar.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Table, { type TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { toast } from '../../../../../ui/Toast/toast'
import { offerInvoiceActs } from '../acts/agent'
import { useInvoiceActs } from '../acts/invoices'
import { invoiceMarks } from '../marks'
import { csvOf, downloadText } from '../parts/csv'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { sum } from '../rules/money'
import { invoiceTotals } from '../rules/posting'
import type { Invoice } from '../rules/types'
import { invoiceLink, linkTo } from '../routes'
import { books, today } from '../state/books'
import { aging, customerOf, invoiceState, openInvoices, openOf, overdue } from '../state/derived'
import { reading } from '../state/start'
import CancelDialog from './invoices/CancelDialog.vue'
import InvoiceDetail from './invoices/InvoiceDetail.vue'
import { tabs, useInvoiceList, type Row } from './invoices/list'
import ReminderDialog from './invoices/ReminderDialog.vue'

const { t } = useI18n()
const { money, date, shortDate, due } = useWords()
const { payCash } = useInvoiceActs()
offerInvoiceActs()
const { at, tab, age, counts, sort, rows, columns } = useInvoiceList()

const loading = computed(() => reading.value === 'loading')
const tabItems = computed(() => tabs.filter((value) => value !== 'draft' || counts.value.draft > 0 || tab.value === value)
  .map((value) => ({ value, label: t(`accounting.invoices.tabs.${value}`), ...(loading.value ? {} : { count: counts.value[value] }) })))
const owed = computed(() => {
  const open = sum(openInvoices.value.map((row) => row.open))
  const late = sum(overdue.value.map((row) => row.open))
  return open === 0 ? t('accounting.invoices.owedNone') : t(late === 0 ? 'accounting.invoices.owedOnly' : 'accounting.invoices.owed', { open: money(open), late: money(late) })
})

const ages = computed(() => (loading.value ? [] : aging.value.map(({ key, count, amount }) => ({ key, label: t(`accounting.invoices.age.${key}`), value: amount / 100, detail: t('accounting.invoices.count', { n: count }, count) }))))
/** The bar divides what is owed: only where that is the question. */
const showAges = computed(() => (tab.value === 'overdue' || tab.value === 'open') && (loading.value || openInvoices.value.length > 0))

const chosen = ref<TableKey[]>([])
watch(tab, () => { chosen.value = [] })
/** One letter per customer. */
const chosenLetters = computed(() => new Set(chosen.value.map((id) => books.invoices[id]?.customer)).size)
const chosenSum = computed(() => money(sum(rows.value.filter(({ id }) => chosen.value.includes(id)).map(({ open }) => open))))
const reminders = ref<InstanceType<typeof ReminderDialog> | null>(null)
const cancelling = ref<InstanceType<typeof CancelDialog> | null>(null)
const remind = (ids: readonly TableKey[]): void => reminders.value?.show(ids.map((id) => books.invoices[id]!))

const opened = computed(() => books.invoices[at.id])
const editor = computed(() => linkTo('invoices.detail', { id: 'new' }))
const actions = computed((): PageAction[] => [
  { label: t('accounting.invoices.export'), icon: 'download', disabled: rows.value.length === 0 || loading.value, run: exportRows },
  ...(editor.value ? [{ label: t('accounting.invoices.new'), icon: 'plus' as const, primary: true, to: editor.value }] : []),
])
/** What can be done with an invoice besides reading it: in the row's menu and in the drawer. */
function may(invoice: Invoice): { remind: boolean; pay: boolean; cancel: boolean } {
  const state = invoiceState(invoice)
  const owes = state === 'open' || state === 'overdue'
  return { remind: state === 'overdue', pay: owes, cancel: owes && openOf(invoice) === invoiceTotals(invoice).gross }
}
function menuOf({ id }: Row): MenuItem[] {
  const invoice = books.invoices[id]!
  const { remind: late, pay, cancel } = may(invoice)
  return [
    ...(linkTo('invoices.detail', { id }) ? [{ label: t('accounting.invoices.open'), icon: 'eye' as const, to: invoiceLink(id) }] : []),
    ...(late ? [{ label: t('accounting.invoices.remindOne'), icon: 'send' as const, run: () => remind([id]) }] : []),
    ...(pay ? [{ label: t('accounting.invoices.paidCash'), icon: 'wallet' as const, action: 'recordPayment', run: () => void payCash(id) }] : []),
    ...(cancel ? [{ label: '-' }, { label: t('accounting.invoices.cancel'), icon: 'ban' as const, danger: true, run: () => cancelling.value?.show(invoice) }] : []),
  ]
}

const reminded = (row: Row): string => {
  const last = books.invoices[row.id]?.reminders?.at(-1)
  if (last === undefined) return t('accounting.invoices.notReminded')
  return t(`accounting.invoices.level.${row.reminder <= 3 ? row.reminder : 'more'}`, { n: row.reminder, date: shortDate(last) })
}
function exportRows(): void {
  const shown = columns.value.map(({ key }) => key as keyof Row)
  const file = `strazze-${tab.value}-${today()}.csv`
  downloadText(file, csvOf([columns.value.map(({ label }) => label), ...rows.value.map((row) => shown.map((key) => (key === 'reminder' ? String(row[key]) : row[key])))]))
  toast({ message: t('accounting.invoices.done.exported', { file }) })
}
const nextDue = computed(() => {
  const next = openInvoices.value[0]
  return next ? t('accounting.invoices.none.overdue.next', { day: due(next.row.due), customer: customerOf(next.row.customer)?.name ?? '', amount: money(next.open) }) : t('accounting.invoices.none.overdue.nothing')
})
</script>

<template>
  <Page data-page="invoices.list">
    <PageHeader :title="t('accounting.invoices.title')" :actions="actions">
      <template #subtitle><Skeleton v-if="loading" width="22rem" /><template v-else>{{ owed }}</template></template>
      <template #tabs><Tabs v-model="at.tab" :items="tabItems" :label="t('accounting.invoices.tabs.label')" /></template>
    </PageHeader>
    <ReadFailed />

    <ShareBar v-if="showAges" v-model="age" :label="t('accounting.invoices.age.label')" :parts="ages" :format="(value) => money(Math.round(value * 100))" :loading="loading" ordered />

    <Input v-if="at.q !== '' || counts[tab] > 5" v-model="at.q" class="search" type="search" name="q" :aria-label="t('accounting.invoices.search')" :placeholder="t('accounting.invoices.search')"><template #prefix><Icon name="search" /></template></Input>

    <EmptyState v-if="!loading && Object.keys(books.invoices).length === 0" kind="first-use" :title="t('accounting.invoices.none.all.title')" :description="t('accounting.invoices.none.all.text')" />
    <Table
      v-else v-model:selected="chosen" v-model:sort="sort" :columns="columns" :rows="rows" row-key="id" :selectable="tab === 'overdue'" :loading="loading" :loading-rows="8" :caption="t('accounting.invoices.title')"
      @row-click="at.id = $event.id"
    >
      <template #cell-number="{ row }">{{ row.number || t('accounting.invoices.noNumber') }}</template>
      <template #cell-date="{ row }">{{ date(row.date) }}</template>
      <template #cell-due="{ row }"><span v-if="row.late > 0" class="late" :title="date(row.due)">{{ due(row.due) }}</span><template v-else>{{ date(row.due) }}</template></template>
      <template #cell-paid="{ row }">{{ row.paid && date(row.paid) }}</template>
      <template #cell-reminder="{ row }"><span :class="{ quiet: row.reminder === 0 }">{{ reminded(row) }}</span></template>
      <template #cell-state="{ row }"><Badge v-if="row.state === 'overdue'" variant="danger">{{ t(invoiceMarks[row.state].word) }}</Badge><span v-else :class="{ quiet: row.state !== 'open' }">{{ t(invoiceMarks[row.state].word) }}</span></template>
      <template #cell-gross="{ row }">{{ money(row.gross) }}</template>
      <template #cell-open="{ row }">{{ money(row.open) }}</template>
      <template #actions="{ row }"><Menu v-if="menuOf(row).length > 0" :items="menuOf(row)" :label="t('ui.actionsFor', { row: row.number || row.customer })" /></template>
      <template #bulk="{ selected }">
        <span class="sum">{{ t('accounting.invoices.chosen', { amount: chosenSum }) }}</span>
        <Button size="sm" variant="primary" @click="remind(selected)"><template #icon><Icon name="send" /></template>{{ t('accounting.invoices.remind', { n: chosenLetters }, chosenLetters) }}</Button>
      </template>
      <template #empty>
        <EmptyState v-if="at.q !== ''" :query="at.q"><template #action><Button @click="at.q = ''">{{ t('ui.clearSearch') }}</Button></template></EmptyState>
        <EmptyState v-else :title="t(`accounting.invoices.none.${tab}.title`)" :description="tab === 'overdue' ? nextDue : t(`accounting.invoices.none.${tab}.text`)" />
      </template>
    </Table>

    <DetailDrawer :model-value="opened ? at.id : null" :ids="rows.map(({ id }) => id)" :item="opened" :title="opened && [opened.no || t('accounting.state.invoice.draft'), customerOf(opened.customer)?.name].filter(Boolean).join(', ')" @update:model-value="at.id = String($event ?? '')">
      <template #default="{ item }">
        <InvoiceDetail v-if="item" :invoice="item">
          <div v-if="may(item).pay" class="acts">
            <Button v-if="may(item).remind" variant="primary" @click="remind([item.id])">{{ t('accounting.invoices.remindOne') }}</Button>
            <Button data-action="recordPayment" @click="payCash(item.id)">{{ t('accounting.invoices.paidCash') }}</Button>
            <Button v-if="may(item).cancel" variant="danger-quiet" @click="cancelling?.show(item)">{{ t('accounting.invoices.cancel') }}</Button>
          </div>
        </InvoiceDetail>
      </template>
    </DetailDrawer>
    <ReminderDialog ref="reminders" @sent="chosen = []" />
    <CancelDialog ref="cancelling" />
  </Page>
</template>

<style scoped>
.search { max-width: 24rem; }
.late { color: var(--ui-danger); }
.quiet { color: var(--ui-muted); }
/* Beside a small Button. */
.sum { align-self: center; font-family: var(--ui-font-figures); }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
