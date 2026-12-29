<script setup lang="ts">
// Who owes us money, since when, and have we reminded them? A tab answers with a figure and what follows from it:
// what is overdue with the letters that are due, what is open with the bar that says since when and filters it.
// A row opens the invoice beside the list.
import { computed, h, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Figure from '../../../../../ui/Figure/Figure.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import ShareBar from '../../../../../ui/ShareBar/ShareBar.vue'
import Table, { type TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { toast } from '../../../../../ui/Toast/toast'
import { useMedia } from '../../../../../ui/media'
import { keepWay } from '../../../../../ui/way'
import { offerInvoiceActs } from '../acts/agent'
import { useInvoiceActs } from '../acts/invoices'
import { invoiceMarks } from '../marks'
import { csvOf, downloadText } from '../parts/csv'
import { placeOf } from '../parts/places'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { sum } from '../rules/money'
import { invoiceLink } from '../routes'
import { books, today } from '../state/books'
import { aging, arrivedFor, canRemind, customerOf, openInvoices, openOf, overdue, patience, toRemind } from '../state/derived'
import { doubtOf } from '../state/reason'
import { reading } from '../state/start'
import { useInvoiceDoings } from './invoices/doings'
import InvoiceActions from './invoices/InvoiceActions.vue'
import InvoiceDetail from './invoices/InvoiceDetail.vue'
import InvoiceDialogs from './invoices/InvoiceDialogs.vue'
import { tabs, useInvoiceList, type Row } from './invoices/list'

const { t, locale } = useI18n()
const { money, date, shortDate, due } = useWords()
const route = useRoute()
const router = useRouter()
const { discardDraft, owed: owedOf } = useInvoiceActs()
offerInvoiceActs()
const { doingsOf, remind } = useInvoiceDoings()
const loading = computed(() => reading.value === 'loading')
const { at, tab, age, counts, sort, rows: found, columns } = useInvoiceList()
const rows = computed(() => (loading.value ? [] : found.value))
const firstDay = computed(() => !loading.value && Object.keys(books.invoices).length === 0)
const tabItems = computed(() => tabs.filter((value) => value !== 'draft' || counts.value.draft > 0 || tab.value === value)
  .map((value) => ({ value, label: t(`accounting.invoices.tabs.${value}`), ...(loading.value ? {} : { count: counts.value[value] }) })))

// ---- What is owed, and since when ----
const phone = useMedia('(max-width: 40rem)')
const euros = (value: number): string => money(Math.round(value * 100))
const owed = computed(() => ({ open: sum(openInvoices.value.map((row) => row.open)), late: sum(overdue.value.map((row) => row.open)) }))
/** What the tab comes to. The other tabs are a store of papers and have no sum anybody asks for. */
const lead = computed(() => {
  const { open, late } = owed.value
  if (tab.value === 'overdue' && (late > 0 || loading.value)) return { value: late, note: t('accounting.invoices.ofOpen', { amount: money(open) }) }
  if (tab.value === 'open' && (open > 0 || loading.value)) return { value: open, note: late > 0 ? t('accounting.invoices.ofThatLate', { amount: money(late) }) : t('accounting.invoices.noneLate') }
  return undefined
})
const ages = computed(() => (loading.value ? [] : aging.value.filter(({ key, count }) => key !== 'arrived' || count > 0).map(({ key, count, amount }) => ({ key, label: t(`accounting.invoices.age.${key}`), value: amount / 100, ...(key === 'arrived' ? { tone: 'success' as const } : {}), ...(phone.value ? {} : { detail: t('accounting.invoices.count', { n: count }, count) }) }))))

// ---- Letters ----
const chosen = ref<TableKey[]>([])
watch(tab, () => { chosen.value = [] })
/** One that is paid or cancelled meanwhile leaves the choice as well; a search only hides it. */
watch(overdue, (now) => { chosen.value = chosen.value.filter((id) => now.some(({ row }) => row.id === id)) })
/** One letter per customer. */
const lettersFor = (ids: readonly TableKey[]): number => new Set(ids.map((id) => books.invoices[id]?.customer)).size
/** Of those somebody ticked, the ones a letter can go to: not twice in a day, and not for money that has come. */
const lettersTo = (ids: readonly TableKey[]): number => lettersFor(ids.filter((id) => books.invoices[id] && canRemind(books.invoices[id]!)))
const dueNow = computed(() => toRemind.value.map(({ row }) => row.id))
/** While letters are due they are the work of this tab, and a new invoice waits beside it. */
const lettersLead = computed(() => tab.value === 'overdue' && !loading.value && dueNow.value.length > 0)
/** Who gets one and for what, and why the others do not. */
const remindWhy = computed(() => {
  const names = [...new Set(toRemind.value.map(({ row }) => customerOf(row.customer)?.name ?? ''))]
  const n = names.length
  const who = n > 3 ? t('accounting.invoices.customers', { n }) : new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names)
  const others = overdue.value.filter(({ row }) => !dueNow.value.includes(row.id))
  return [
    t('accounting.invoices.remindWhy', { who, amount: money(owedOf(dueNow.value)) }, n),
    ...(others.length > 0 && others.every(({ late }) => late <= patience.week) ? [t('accounting.invoices.remindRest', { n: others.length }, others.length)] : []),
  ].join(' ')
})

// ---- One of them ----
const opened = computed(() => books.invoices[at.id])
const current = computed({ get: () => at.id || undefined, set: (id) => { at.id = String(id ?? '') } })
const drawer = useTemplateRef<{ beside: boolean }>('drawer')
/** A draft is not looked at but written on: it opens its page. */
function open(row: Row): void {
  if (row.state === 'draft') void router.push(invoiceLink(row.id))
  else at.id = row.id
}
function menuOf({ id, state }: Row): MenuItem[] {
  if (state === 'draft') return [{ label: t('accounting.invoices.goOn'), icon: 'pencil', to: invoiceLink(id) }, { label: t('accounting.invoice.discard'), icon: 'trash', action: 'discardDraft', run: () => void discardDraft(id) }]
  const doings = doingsOf(books.invoices[id]!).map(({ primary: _, ...doing }) => doing)
  return [{ label: t('accounting.invoices.open'), icon: 'file-text', to: invoiceLink(id) }, ...doings.filter(({ danger }) => !danger), ...doings.filter(({ danger }) => danger).flatMap((doing) => [{ label: '-' }, doing])]
}
// The page of an invoice leads back to these rows.
watch(() => [route.fullPath, rows.value] as const, ([address, shown]) => { if (route.name === 'invoices') keepWay('strazze.invoices', { address, ids: shown.map(({ id }) => id), before: 0, total: shown.length, size: 0, query: {} }) }, { immediate: true })

const actions = computed((): PageAction[] => firstDay.value ? [] : [
  { label: t('accounting.invoices.export'), icon: 'download', disabled: rows.value.length === 0, run: exportRows },
  { label: t('accounting.invoices.new'), icon: 'plus', primary: !lettersLead.value, to: invoiceLink('new') },
])
/** What happened last: the money has come, or a letter went out. */
const latest = (row: Row): string => {
  const paid = arrivedFor(row)
  // It came, and whether it is for this one somebody has to look at first.
  if (paid) return t(`accounting.invoices.${paid.line.how !== 'answer' && doubtOf(paid.line) ? 'arrivedDoubt' : paid.amount < openOf(row) ? 'arrivedPart' : 'arrived'}`, { date: shortDate(paid.line.date) })
  const last = books.invoices[row.id]?.reminders?.at(-1)
  if (last === undefined) return ''
  return t(`accounting.invoices.level.${row.level <= 3 ? row.level : 'more'}`, { n: row.level, date: shortDate(last) })
}
/** In its own column, or behind the day where there is no room for one. */
const Latest = ({ row }: { row: Row }) => (row.arrived ? h(RouterLink, { class: 'came', to: placeOf.lines(arrivedFor(row)!.line.id) }, () => latest(row)) : latest(row))
/** Two invoices of one customer sound alike without it. The amount is the one in the row. */
const nameOf = (row: Row): string => [row.customer || t('accounting.invoices.noCustomer'), row.number, money(tab.value === 'overdue' || tab.value === 'open' ? row.open : row.gross)].filter(Boolean).join(', ')
function exportRows(): void {
  const shown = columns.value.map(({ key }) => key as keyof Row)
  const file = `strazze-${tab.value}-${today()}.csv`
  downloadText(file, csvOf([columns.value.map(({ label }) => label), ...rows.value.map((row) => shown.map((key) => (key === 'reminder' ? latest(row) : row[key])))]))
  toast({ message: t('accounting.invoices.done.exported', { file }) })
}
const nextDue = computed(() => {
  const next = openInvoices.value[0]
  return next ? t('accounting.invoices.none.overdue.next', { day: due(next.row.due), customer: customerOf(next.row.customer)?.name ?? '', amount: money(next.open) }) : t('accounting.invoices.none.overdue.nothing')
})
</script>

<template>
  <Page data-page="invoices.list">
    <PageHeader :title="t('accounting.invoices.title')" :actions="actions" />
    <ReadFailed />

    <EmptyState v-if="firstDay" kind="first-use" :title="t('accounting.invoices.none.all.title')" :description="t('accounting.invoices.none.all.text')">
      <template #action><Button variant="primary" :to="invoiceLink('new')">{{ t('accounting.invoices.new') }}</Button></template>
    </EmptyState>

    <template v-else>
      <DetailDrawer
        ref="drawer" :model-value="opened ? at.id : null" :ids="rows.map(({ id }) => id)" :item="opened" :to="(id) => invoiceLink(String(id))"
        :title="(item) => [item.no || t('accounting.state.invoice.draft'), customerOf(item.customer)?.name].filter(Boolean).join(', ')" @update:model-value="at.id = String($event ?? '')"
      >
        <template #list>
          <div class="bar">
            <Tabs v-model="at.tab" :items="tabItems" :label="t('accounting.invoices.tabs.label')" />
            <Input v-if="at.q !== '' || (loading ? tab !== 'overdue' : counts[tab] > 5)" v-model="at.q" class="search" type="search" name="q" :aria-label="t('accounting.invoices.search')" :placeholder="t('accounting.invoices.search')"><template #prefix><Icon name="search" /></template></Input>
          </div>
          <section v-if="lead" class="owed" :aria-label="t(`accounting.invoices.tabs.${tab}`)"><div>
            <Figure :key="tab" :label="t(`accounting.invoices.tabs.${tab}`)" :value="lead.value / 100" :format="euros" :note="loading ? undefined : lead.note" :loading="loading" />
            <ShareBar v-if="tab === 'open'" v-model="age" :label="t('accounting.invoices.age.label')" :parts="ages" :format="euros" :loading="loading" ordered />
            <div v-else-if="loading" class="due"><Skeleton :lines="2" width="24rem" /></div>
            <!-- Who chooses the letters themselves, or looks for one, has the button at the choice. The place stays, or the rows would jump. -->
            <div v-else-if="lettersLead" class="due" :inert="chosen.length > 0 || at.q !== ''">
              <p>{{ remindWhy }}</p>
              <Button variant="primary" data-action="sendReminder" @click="remind(dueNow)"><template #icon><Icon name="send" /></template>{{ t('accounting.invoices.remindDue', { n: lettersFor(dueNow) }, lettersFor(dueNow)) }}</Button>
            </div>
          </div></section>
          <Table
            v-model:selected="chosen" v-model:sort="sort" v-model:current="current" :columns="columns" :rows="rows" row-key="id" :selectable="tab === 'overdue'" :loading="loading" :loading-rows="5" :caption="t('accounting.invoices.title')" :row-name="nameOf"
            @row-click="open"
          >
            <template #cell-customer="{ row }"><span :class="{ quiet: !row.customer }">{{ row.customer || t('accounting.invoices.noCustomer') }}</span></template>
            <template #cell-number="{ row }">{{ row.number || t('accounting.invoices.noNumber') }}</template>
            <template #cell-date="{ row }">{{ date(row.date) }}</template>
            <template #cell-due="{ row }"><span v-if="row.late > 0" class="late" :title="date(row.due)">{{ due(row.due) }}</span><template v-else>{{ date(row.due) }}</template><span v-if="latest(row)" class="behind"><Latest :row="row" /></span></template>
            <template #cell-paid="{ row }">{{ row.paid && date(row.paid) }}</template>
            <template #cell-reminder="{ row }"><Latest :row="row" /></template>
            <template #cell-state="{ row }"><Badge v-if="row.state === 'overdue'" variant="danger">{{ t(invoiceMarks[row.state].word) }}</Badge><span v-else :class="{ quiet: row.state !== 'open' }">{{ t(invoiceMarks[row.state].word) }}</span></template>
            <template #cell-gross="{ row }">{{ money(row.gross) }}</template>
            <template #cell-open="{ row }">{{ money(row.open) }}</template>
            <!-- The figure over the tab says what all of them come to. -->
            <template v-if="rows.length > 1 && rows.length < counts[tab] && (tab === 'overdue' || tab === 'open')" #total-open="{ rows: summed }">{{ money(sum(summed.map((row) => row.open))) }}</template>
            <template v-if="rows.length > 1 && tab === 'paid'" #total-gross="{ rows: summed }">{{ money(sum(summed.map((row) => row.gross))) }}</template>
            <template #actions="{ row }"><Menu v-if="menuOf(row).length > 0" :items="menuOf(row)" :label="t('ui.actionsFor', { row: row.number || row.customer || t('accounting.state.invoice.draft') })" /></template>
            <template #selection="{ words, selected }">{{ words }}, {{ money(owedOf(selected.map(String))) }} EUR</template>
            <template #bulk="{ selected }">
              <Button size="sm" variant="primary" data-action="sendReminder" :disabled="lettersTo(selected) === 0" @click="remind(selected)"><template #icon><Icon name="send" /></template>{{ t('accounting.invoices.remind', { n: lettersTo(selected) }, Math.max(1, lettersTo(selected))) }}</Button>
            </template>
            <template #empty>
              <EmptyState v-if="at.q !== ''" :query="at.q"><template #action><Button @click="at.q = ''">{{ t('ui.clearSearch') }}</Button></template></EmptyState>
              <EmptyState v-else :kind="tab === 'all' || tab === 'paid' ? 'first-use' : 'all-clear'" :title="t(`accounting.invoices.none.${tab}.title`)" :description="tab === 'overdue' ? nextDue : t(`accounting.invoices.none.${tab}.text`)" />
            </template>
          </Table>
        </template>
        <template #default="{ item }"><ReadFailed v-if="!drawer?.beside" live="off" /><InvoiceDetail :invoice="item" /></template>
        <template #actions="{ item }">
          <InvoiceActions :actions="doingsOf(item).map((doing) => ({ ...doing, primary: doing.primary && !drawer?.beside }))" />
        </template>
      </DetailDrawer>
    </template>
    <InvoiceDialogs ref="dialogs" @sent="chosen = []" />
  </Page>
</template>

<style scoped>
.owed { container-type: inline-size; }
.owed > div { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4) var(--ui-space-10); align-items: start; }
/* Right in the slot, not in a box of their own: where the blocks of a page touch, each finds its edge. */
.bar { margin-block-end: var(--ui-space-4); }
.owed { margin-block-end: var(--ui-space-5); }
.bar { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--ui-space-3) var(--ui-space-4); }
.search { flex: 0 1 16rem; }
.due { display: grid; justify-items: start; gap: var(--ui-space-3); }
.due[inert] { visibility: hidden; }
.due > p { margin: 0; max-inline-size: 34rem; color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-wrap: pretty; }
.late { color: var(--ui-danger); }
.quiet { color: var(--ui-muted); }
.came { position: relative; color: var(--ui-success-ink); }
/* The rest of the row leads to the invoice. */
@media (pointer: coarse) { .came::after { content: ''; position: absolute; inset: calc((var(--ui-touch-min) - 1lh) / -2) calc(-1 * var(--ui-space-2)); } }
/* As long as the table has no column for it (`from` in list.ts) it stands behind the day. */
.behind { display: none; }
@container (max-width: 43.99rem) { .behind { display: inline; margin-inline-start: var(--ui-space-3); color: var(--ui-ink-2); } }
/* Room for the note under the figure: the bar stands still when it says what changed instead. */
@container (min-width: 48rem) { .owed > div { grid-template-columns: minmax(10rem, auto) minmax(0, 1fr); } }
@media (max-width: 40rem) { .bar { display: grid; grid-template-columns: minmax(0, 1fr); } }
</style>
