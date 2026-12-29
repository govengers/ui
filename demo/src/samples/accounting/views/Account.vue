<script setup lang="ts">
// One account in one period: what it came to, what it began with, every entry with the balance after it. An
// entry opens beside the sheet, where it is put right or taken back; what was taken back stays, struck
// through. A long sheet can be searched; what was found keeps the balance it had.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import PeriodPicker from '../../../../../ui/blocks/PeriodPicker/PeriodPicker.vue'
import { labelOf } from '../../../../../ui/blocks/PeriodPicker/period'
import RecordNav from '../../../../../ui/blocks/RecordNav/RecordNav.vue'
import { useMedia } from '../../../../../ui/media'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Table, { type TableColumn, type TableKey } from '../../../../../ui/Table/Table.vue'
import { backTo, keepWay, wayOf } from '../../../../../ui/way'
import { offerEntryActs } from '../acts/agent'
import { reversalOf } from '../commands/entries'
import { useAddress } from '../parts/address'
import { csvOf, downloadText } from '../parts/csv'
import { useEntries } from '../parts/entries'
import EntryDrawer from '../parts/EntryDrawer.vue'
import { firstMonth, isBeforeBalance, lastDayIn, runningMonth, takenOver, useBookPeriod, usePeriodMarks, workingMonth } from '../parts/period'
import ReadFailed from '../parts/ReadFailed.vue'
import Side from '../parts/Side.vue'
import WholeNumbers from '../parts/WholeNumbers.vue'
import { useWords } from '../parts/words'
import { accountsIn, accountSheet, trialBalance, type SheetRow } from '../rules/ledger'
import { addDays, monthOf, sum } from '../rules/money'
import { linkTo } from '../routes'
import { holds } from '../search'
import { accounts } from '../seed'
import { books } from '../state/books'
import { accountOf, entries } from '../state/derived'
import { reading } from '../state/start'
import AccountLead from './reports/AccountLead.vue'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { money, date, shortDate, monthYear, account } = useWords()
const { title, inTwo, source, link } = useEntries()
const marks = usePeriodMarks()
offerEntryActs()

const no = computed(() => String(route.params['no'] ?? ''))
const known = computed(() => accountOf(no.value))
const { period, days, known: inBooks, detailed, go } = useBookPeriod(() => ['month', 'quarter', 'year'])
const at = useAddress('reports.account', { entry: '', q: '' }, { key: 'entry' })
const loading = computed(() => reading.value === 'loading')
const phone = useMedia('(max-width: 39.99rem)')
const sheet = computed(() => accountSheet(entries.value, no.value, period.value))
const periodName = computed(() => labelOf(period.value, t, locale.value))
const subtitle = computed(() => [t(`accounting.reports.group.${known.value?.group}`), known.value?.tax && known.value.tax !== 'none' ? t(`accounting.tax.${known.value.tax}`) : ''].filter(Boolean).join(', '))
const sheetOf = (other: string) => linkTo('reports.account', { no: other }, period.value === workingMonth() ? {} : { period: period.value })

/** The list this sheet belongs to, in the same period. */
const accountsAt = computed(() => router.resolve(linkTo('reports.accounts', {}, period.value === workingMonth() ? {} : { period: period.value })).fullPath)

// Opened by a link or the search there is no list to go on in: then it goes through the one that would have led here.
watch([no, loading], ([id, waits]) => {
  if (waits || wayOf('strazze.accounts')?.ids.includes(id)) return
  const ids = [accountsIn, trialBalance].map((list) => list(entries.value, period.value).map((row) => row.no)).find((list) => list.includes(id))
  if (ids) keepWay('strazze.accounts', { address: accountsAt.value, ids, before: 0, total: ids.length, size: 0, query: {} })
}, { immediate: true })

// A link may name an entry of another month: then that month opens. One of another account does not belong
// beside this sheet. What was opened from here, the reversal of an entry, stays open wherever it stands.
const onSheet = computed(() => sheet.value.rows.some(({ entry }) => entry.id === at.entry))
const followed = ref('')
const opened = computed({ get: () => (onSheet.value || followed.value === at.entry ? at.entry : ''), set: (id) => { followed.value = id; at.entry = id } })
watch([no, period], () => { followed.value = '' })
watch([no, period, loading, () => at.entry], ([, , waits]) => {
  if (waits || at.entry === '' || followed.value === at.entry) return
  if (onSheet.value) { followed.value = at.entry; return }
  const entry = books.entries[at.entry]
  // After what the address itself has to say about the same change.
  if (entry?.postings.some((posting) => posting.no === no.value)) void nextTick(() => router.replace({ query: { ...route.query, period: monthOf(entry.date) } }))
  else at.entry = ''
}, { immediate: true })

// ---- The rows ----
/** The balance the period began with stands over the entries, as on paper. */
interface Row { id: string; entry?: SheetRow['entry']; against: string[]; debit?: number; credit?: number; balance: number }
const wanted = computed(() => at.q.trim().toLowerCase())
/** With a dozen entries the eye is faster than a search. */
const searchable = computed(() => wanted.value !== '' || sheet.value.rows.length > 12)
const found = computed(() => sheet.value.rows.filter(({ entry, against, debit, credit }) =>
  wanted.value === '' || holds(wanted.value, title(entry), source(entry), ...against.map(account), ...[debit, credit].filter(Boolean).map((amount) => money(amount)), date(entry.date))))
const rows = computed((): Row[] => (loading.value || sheet.value.rows.length === 0 ? [] : [
  ...(wanted.value === '' ? [{ id: 'opening-balance', against: [], balance: sheet.value.opening }] : []),
  ...found.value.map(({ entry, ...row }) => ({ id: entry.id, entry, ...row })),
]))
const ids = computed(() => found.value.map(({ entry }) => entry.id))
const sums = computed(() => ({ debit: sum(found.value.map(({ debit }) => debit)), credit: sum(found.value.map(({ credit }) => credit)) }))
const columns = computed((): TableColumn[] => [
  { key: 'date', label: t('accounting.reports.column.date'), width: '4.75rem', hideOnPhone: true, figures: true },
  { key: 'text', label: t('accounting.reports.column.text'), phone: 'title', wrap: true },
  { key: 'document', label: t('accounting.reports.column.document'), width: '8.5rem', hideOnPhone: true, from: 60 },
  { key: 'against', label: t('accounting.reports.column.against'), width: '6rem', hideOnPhone: true, from: 48, figures: true },
  { key: 'debit', label: t('accounting.reports.column.debit'), align: 'end', width: '6.25rem', hideOnPhone: true },
  { key: 'credit', label: t('accounting.reports.column.credit'), align: 'end', width: '6.25rem', hideOnPhone: true },
  { key: 'balance', label: t('accounting.reports.column.sheetBalance'), align: 'end', width: '8.25rem', phone: 'figure' },
])
const current = computed({ get: () => opened.value || undefined, set: (id: TableKey | null | undefined) => { if (id !== 'opening-balance') opened.value = String(id ?? '') } })
const nearest = computed(() => [...accounts].filter((each) => each.no !== '9000').sort((a, b) => Math.abs(Number(a.no) - Number(no.value)) - Math.abs(Number(b.no) - Number(no.value))).slice(0, 3))

function save(): void {
  const { opening, closing } = sheet.value
  // What is on the screen is what one gets: of a search only what it found, and no balance around it.
  const whole = wanted.value === ''
  downloadText(t(`accounting.reports.file.${whole ? 'sheet' : 'found'}`, { no: no.value, period: period.value.toLowerCase() }), csvOf([
    ['date', 'text', 'document', 'against', 'debit', 'credit', 'sheetBalance'].map((key) => t(`accounting.reports.column.${key}`)),
    ...(whole ? [['', t('accounting.reports.sheet.opening', { date: date(addDays(days.value.from, -1)) }), '', '', undefined, undefined, opening]] : []),
    ...found.value.map((row) => [date(row.entry.date), title(row.entry), source(row.entry), row.against.join(' '), row.debit || undefined, row.credit || undefined, row.balance]),
    ['', whole ? periodName.value : t('accounting.reports.file.matching', { text: at.q.trim(), n: found.value.length, all: sheet.value.rows.length }, sheet.value.rows.length), '', '', sums.value.debit, sums.value.credit, whole ? closing : undefined],
  ]))
}
const picker = useTemplateRef('picker')
useShortcuts(() => t('accounting.reports.sheet.keys.group'), () => [
  { keys: 'shift+arrowleft', label: t('accounting.reports.keys.previous'), run: () => picker.value?.step(-1) },
  { keys: 'shift+arrowright', label: t('accounting.reports.keys.next'), run: () => picker.value?.step(1) },
])
</script>

<template>
  <Page data-page="accounts.detail">
    <PageHeader
      :title="known ? account(no) : t('accounting.reports.sheet.unknown.title', { no })" :subtitle="known ? subtitle : undefined" :back="backTo('strazze.accounts', accountsAt, no)" :back-label="t('accounting.reports.sheet.back')"
      :actions="known && inBooks ? [{ label: t('accounting.reports.export'), icon: 'download', disabled: loading || found.length === 0, run: save }] : []"
    >
      <!-- J and K go from account to account, and from entry to entry while one is open. -->
      <template v-if="known && opened === ''" #nav><RecordNav of="strazze.accounts" :id="no" :to="sheetOf" /></template>
      <template v-if="known" #actions><PeriodPicker ref="picker" :model-value="period" :kinds="['month', 'quarter', 'year']" :marks="marks" :min="firstMonth()" :max="runningMonth()" :label="t('accounting.reports.picker')" @update:model-value="go($event)" /></template>
    </PageHeader>
    <ReadFailed />

    <div v-if="!known" class="unknown">
      <p>{{ t('accounting.reports.sheet.unknown.text') }}</p>
      <ul><li v-for="each in nearest" :key="each.no"><RouterLink :to="sheetOf(each.no)">{{ account(each.no) }}</RouterLink></li></ul>
    </div>
    <EmptyState v-else-if="!inBooks" :title="t('accounting.reports.outside.title', { year: period.slice(0, 4) })" :description="period.slice(0, 7) < firstMonth() ? t('accounting.reports.outside.before', { date: date(`${firstMonth()}-01`) }) : t('accounting.reports.outside.after')">
      <template #action><Button @click="go(workingMonth())">{{ t('accounting.reports.outside.to', { month: monthYear(workingMonth()) }) }}</Button></template>
    </EmptyState>
    <AccountLead v-else :no="no" :period="period" :moved="sheet.debit - sheet.credit" :loading="loading" @month="go($event)" />

    <EmptyState v-if="known && inBooks && !loading && sheet.rows.length === 0" :title="t('accounting.reports.sheet.none', { period: periodName })" :description="isBeforeBalance(no, days.to) ? t('accounting.reports.sheet.before', { date: date(takenOver()) }) : sheet.opening === 0 ? t('accounting.reports.sheet.empty') : t('accounting.reports.sheet.unchanged', { amount: `${money(Math.abs(sheet.opening))} ${t(`accounting.reports.side.${sheet.opening > 0 ? 'debit' : 'credit'}`)}` })" />

    <EntryDrawer v-else-if="known && inBooks" v-model="opened" :ids="ids">
      <template #list>
        <Table
          v-model:current="current" class="account" :columns="columns" :rows="rows" row-key="id" one-stop :loading="loading" :loading-rows="6" :caption="t('accounting.reports.sheet.caption', { account: account(no), from: date(days.from), to: date(lastDayIn(period)) })"
          :row-attrs="({ entry }) => ({ 'data-opening': entry ? undefined : '', 'data-reversed': entry && reversalOf(entry.id) ? '' : undefined })" @row-click="({ entry }) => { if (entry) opened = entry.id }"
        >
          <template v-if="!detailed || searchable || phone" #toolbar>
            <div class="tools">
              <Input v-if="searchable" v-model="at.q" class="search" type="search" name="q" :aria-label="t('accounting.reports.sheet.search')" :placeholder="t('accounting.reports.sheet.search')"><template #prefix><Icon name="search" /></template></Input>
              <p v-if="phone" class="small" aria-hidden="true">{{ t('accounting.reports.legendSheet') }}</p>
              <p v-if="!detailed" class="note">{{ t('accounting.reports.totalsOnly', { date: date(takenOver()) }) }}</p>
            </div>
          </template>
          <!-- The year stands in the period over the sheet. -->
          <template #cell-date="{ row }">{{ row.entry && shortDate(row.entry.date) }}</template>
          <template #cell-text="{ row }">
            <template v-if="!row.entry">{{ t('accounting.reports.sheet.opening', { date: date(addDays(days.from, -1)) }) }}</template>
            <template v-else>
              <span class="text">{{ inTwo(row.entry).who }}<WholeNumbers class="what" :text="inTwo(row.entry).what" /></span> <Badge v-if="reversalOf(row.entry.id)" class="struck">{{ t('accounting.reports.sheet.reversed') }}</Badge>
              <span class="small">{{ shortDate(row.entry.date) }} {{ source(row.entry) }}</span>
            </template>
          </template>
          <template #cell-document="{ row }"><component :is="link(row.entry) ? RouterLink : 'span'" v-if="row.entry" :to="link(row.entry)" class="quiet">{{ source(row.entry) }}</component></template>
          <template #cell-against="{ row }"><RouterLink v-if="row.against[0]" :to="sheetOf(row.against[0])" class="quiet" :title="row.against.map(account).join(', ')">{{ row.against[0] }}</RouterLink><span v-if="row.against.length > 1" class="more">{{ t('accounting.reports.sheet.more', { n: row.against.length - 1 }) }}</span></template>
          <template #cell-debit="{ row }">{{ row.debit ? money(row.debit) : '' }}</template>
          <template #cell-credit="{ row }">{{ row.credit ? money(row.credit) : '' }}</template>
          <template #cell-balance="{ row }"><span v-if="row.entry" class="small moved"><span class="ui-visually-hidden">{{ t('accounting.reports.column.moved') }} </span><Side :amount="(row.debit ?? 0) - (row.credit ?? 0)" /><span class="ui-visually-hidden">, {{ t('accounting.reports.column.sheetBalance') }} </span></span><Side class="after" :amount="row.balance" /></template>
          <template v-if="rows.length > 0" #total-date>{{ wanted ? t('accounting.reports.sheet.found', { n: rows.length, all: sheet.rows.length }, sheet.rows.length) : periodName }} <span class="small">{{ t('accounting.reports.sheet.sums', { debit: money(sums.debit), credit: money(sums.credit) }) }}</span></template>
          <template v-if="rows.length > 0" #total-debit>{{ money(sums.debit) }}</template>
          <template v-if="rows.length > 0" #total-credit>{{ money(sums.credit) }}</template>
          <template v-if="rows.length > 0" #total-balance><Side v-if="wanted === ''" :amount="sheet.closing" /></template>
          <template #empty><EmptyState :query="at.q"><template #action><Button @click="at.q = ''">{{ t('ui.clearSearch') }}</Button></template></EmptyState></template>
        </Table>
      </template>
    </EntryDrawer>
  </Page>
</template>

<style scoped>
/* The same line of tools as over the accounts. */
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); }
.search { flex: 0 1 18rem; }
.note { flex: 1 1 18rem; margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
.unknown { display: grid; gap: var(--ui-space-2); }
.unknown p { margin: 0; color: var(--ui-ink-2); }
.unknown ul { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
.small { display: none; }
.quiet { color: var(--ui-muted); text-decoration-color: var(--ui-border-strong); }
.more { color: var(--ui-muted); margin-inline-start: var(--ui-space-1); }
.account :deep([data-opening]) { cursor: default; color: var(--ui-ink-2); }
/* Beside an open entry there is little room: whom it is about is enough to go on, the rest stands in the entry. */
@container (min-width: 34.01rem) and (max-width: 44rem) { .what { display: none; } }
/* A phone has one column of figures: what moved, and under it the balance after it. */
@container (max-width: 34rem) {
  .search { flex: 1 1 100%; }
  .small { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
  .small.moved { color: var(--ui-ink); font-size: inherit; }
  .moved + .after { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
}
/* Taken back, and still in the books. */
.account :deep([data-reversed]) .text { text-decoration: line-through; color: var(--ui-muted); }
.struck { margin-inline-start: var(--ui-space-1); }
</style>
