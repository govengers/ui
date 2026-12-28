<script setup lang="ts">
// The first screen: every line of the bank statement needs a reason in the books. The sum over the
// list proves that nothing is lost, each line brings a proposal and says why, and the visitor decides
// only where the application cannot know.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { useBankActs } from '../acts/bank'
import { offerBankActs } from '../acts/agent'
import { useWords } from '../parts/words'
import { daysBetween } from '../rules/money'
import type { Line } from '../rules/types'
import { books, today } from '../state/books'
import { clear, placed, toPlace, waiting } from '../state/derived'
import { reading } from '../state/start'
import Equation from './bank/Equation.vue'
import LineDetail from './bank/LineDetail.vue'
import LineList from './bank/LineList.vue'
import { tabs, useLineList, type Tab } from './bank/lines'
import LineWait from './bank/LineWait.vue'
import MonthNote from './bank/MonthNote.vue'
import NextWork from './bank/NextWork.vue'

const { t } = useI18n()
const { date, time } = useWords()
const { fetching, fetchLines, placeClearLines, placeLine, renewBank } = useBankActs()
offerBankActs()
const { at, tab, shown, groups, current, beside } = useLineList()

const connection = computed(() => books.connections['bank']!)
const endsSoon = computed(() => daysBetween(today(), connection.value.until) <= 7)
/** The newest day of the statement. */
const newest = computed(() => Object.values(books.lines).map((line) => line.date).sort().at(-1) ?? today())
const counts = computed((): Record<Tab, number> => ({ toPlace: toPlace.value.length, waiting: waiting.value.length, placed: placed.value.length }))
/** Nobody was asked: the tab for answers comes with the first question. */
const tabItems = computed(() => tabs.filter((value) => value !== 'waiting' || counts.value.waiting > 0 || tab.value === value).map((value) => ({ value, label: t(`accounting.bank.tabs.${value}`), ...(reading.value === 'loading' ? {} : { count: counts.value[value] }) })))

// Both panes, or the list alone with the details in a sheet, and on a phone the main action under the
// thumb: the room of this view decides, not the screen.
const box = ref<InstanceType<typeof Page> | null>(null)
const room = ref(1280)
const wide = computed(() => room.value >= 880)
const narrow = computed(() => room.value < 640)
const observer = new ResizeObserver(([entry]) => { if (entry) room.value = entry.contentRect.width || room.value })
onMounted(() => {
  const page = box.value?.$el as HTMLElement | undefined
  if (!page) return
  // Measured at once: a phone never sees the wide layout first. A test without layout keeps the wide one.
  room.value = page.clientWidth || room.value
  observer.observe(page)
})
onBeforeUnmount(() => observer.disconnect())
const drawer = ref<string | null>(null)

const main = computed((): PageAction[] => (clear.value.length === 0 || reading.value === 'loading' ? [] : [{ label: t('accounting.bank.confirmClear', { n: clear.value.length }, clear.value.length), action: 'placeClearLines', primary: true, run: () => void placeClear() }]))
const actions = computed((): PageAction[] => [
  { label: t('accounting.bank.fetch'), action: 'fetchLines', loading: fetching.value, disabled: reading.value === 'loading', run: () => void fetchLines() },
  ...(narrow.value ? [] : main.value),
])

const list = ref<InstanceType<typeof LineList> | null>(null)
const next = ref<InstanceType<typeof NextWork> | null>(null)
const detail = ref<InstanceType<typeof LineDetail> | null>(null)
const mode = ref<'match' | 'find' | 'ask' | 'rule' | 'account'>('match')
const pane = ref<HTMLElement | null>(null)
watch(drawer, (id) => { if (id !== null) at.line = id })
// Another line: its details, not the form of the one before. If that one left because of the form, go on.
watch(() => current.value?.id, () => {
  const answered = mode.value !== 'match' && (drawer.value !== null || pane.value?.contains(document.activeElement))
  mode.value = 'match'
  if (answered) void goOn()
})

const still = ref(false)
watch(() => [at.tab, at.q], async () => {
  still.value = true
  await nextTick()
  await nextTick()
  still.value = false
}, { flush: 'sync' })

function open(id: string): void {
  at.line = id
  if (!wide.value) drawer.value = id
}
async function confirm(line: Line): Promise<void> {
  if (await placeLine(line)) await goOn()
}
/** The next line takes the place of the one that left, and the focus goes with it; after the last one
 * what comes next has it. In the sheet of a small screen the next line shows, or the sheet closes. */
async function goOn(how?: FocusOptions): Promise<void> {
  if (drawer.value !== null) drawer.value = current.value?.id ?? null
  if (drawer.value !== null) return
  await nextTick()
  if (current.value) await list.value?.focus(current.value.id, how)
  else next.value?.focus()
}
async function choose(line: Line): Promise<void> {
  open(line.id)
  await nextTick()
  mode.value = 'find'
  await nextTick()
  detail.value?.focus()
}
async function placeClear(): Promise<void> {
  if (!(await placeClearLines())) return
  at.line = shown.value[0]?.id ?? ''
  await goOn({ preventScroll: true })
}
</script>

<template>
  <Page ref="box" data-page="bank.lines" class="bank">
    <PageHeader :title="t('accounting.title.bank')" :actions="actions">
      <template #subtitle>
        {{ t('accounting.bank.account') }}<template v-if="endsSoon">. {{ t('accounting.bank.banner.ends', { date: date(connection.until) }) }} <button type="button" class="link" data-action="renewBank" @click="renewBank()">{{ t('accounting.bank.banner.renew') }}</button></template>
      </template>
    </PageHeader>

    <Banner v-if="reading === 'failed'" variant="danger">
      {{ t('accounting.bank.banner.silent', { date: date(connection.fetchedAt), time: time(connection.fetchedAt) }) }}
      <template #action><Button size="sm" :loading="fetching" @click="fetchLines()">{{ t('ui.retry') }}</Button></template>
    </Banner>

    <div class="proof">
      <Equation :open="toPlace.length + waiting.length" :waiting="waiting.length" :as-of="newest" :loading="reading === 'loading'" />
      <MonthNote v-if="reading !== 'loading'" />
    </div>

    <div class="panes" :data-alone="(!current && reading !== 'loading') || undefined">
      <div class="work">
        <div class="bar" :data-tab="tab">
          <Tabs v-model="at.tab" :items="tabItems" :label="t('accounting.bank.tabs.label')" />
          <Input v-if="reading === 'loading' || at.q !== '' || counts[tab] > 0" v-model="at.q" class="search" type="search" name="q" :aria-label="t('accounting.bank.searchLines')" :placeholder="t('accounting.bank.searchLines')"><template #prefix><Icon name="search" /></template></Input>
        </div>
        <LineWait v-if="reading === 'loading'" />
        <LineList
          v-else-if="shown.length > 0" ref="list" :groups="groups" :current="current?.id" :marked="wide" :still="still" :beside="beside"
          @go="at.line = $event" @open="open" @confirm="confirm" @choose="choose" @into="detail?.focus()"
        />
        <EmptyState v-else-if="at.q !== ''" :query="at.q"><template #action><Button @click="at.q = ''">{{ t('ui.clearSearch') }}</Button></template></EmptyState>
        <EmptyState v-else-if="Object.keys(books.lines).length === 0" kind="first-use" :title="t('accounting.bank.noLines.title')" :description="t('accounting.bank.noLines.text')" />
        <NextWork v-else-if="tab === 'toPlace'" ref="next" />
        <EmptyState v-else :icon="tab === 'waiting' ? 'message-square' : 'inbox'" :title="t(`accounting.bank.${tab === 'waiting' ? 'noneWaiting' : 'nonePlaced'}.title`)" :description="t(`accounting.bank.${tab === 'waiting' ? 'noneWaiting' : 'nonePlaced'}.text`)" />
      </div>
      <div v-if="wide && (current || reading === 'loading')" ref="pane" class="beside" @keydown.escape="list?.focus()">
        <div v-if="reading === 'loading'" class="waiting"><Skeleton width="16ch" /><Skeleton :lines="3" /><Skeleton :lines="5" /></div>
        <LineDetail v-else-if="current" ref="detail" v-model:mode="mode" :line="current" :leads="clear.length === 0" @confirm="confirm(current)" />
      </div>
    </div>

    <ActionBar v-if="narrow && main.length > 0"><Button v-for="{ label, action, run } in main" :key="label" class="whole" variant="primary" :data-action="action" @click="run?.()">{{ label }}</Button></ActionBar>

    <DetailDrawer v-if="!wide" v-model="drawer" :ids="shown.map((line) => line.id)" :item="shown.find((line) => line.id === drawer)" :title="shown.find((line) => line.id === drawer)?.party">
      <template #default="{ item }"><LineDetail v-if="item" v-model:mode="mode" titled leads :line="item" @confirm="confirm(item)" /></template>
    </DetailDrawer>
  </Page>
</template>

<style scoped>
.bank { container: view / inline-size; }
.link { all: unset; cursor: pointer; color: var(--ui-accent); text-decoration: underline; }
.link:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.proof, .panes { --_aside: 26rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6) var(--ui-space-8); align-items: start; }
.work { display: grid; gap: var(--ui-space-5); min-width: 0; }
.bar { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--ui-space-4); }
.search { flex: 0 1 15rem; }
.waiting { display: grid; gap: var(--ui-space-4); }
.whole { flex: 1; }
.beside { min-width: 0; padding-inline-start: var(--ui-space-8); border-inline-start: var(--ui-border-width) solid var(--ui-divider); position: sticky; inset-block-start: calc(var(--ui-sticky-top) + var(--ui-space-4)); max-height: calc(100dvh - var(--ui-sticky-top) - 2 * var(--ui-space-4)); overflow-y: auto; }
/* The same columns above and below: the note stands over the details, on their text line. */
@container view (min-width: 55rem) {
  .proof, .panes:not([data-alone]) { grid-template-columns: minmax(0, 1fr) var(--_aside); }
  .proof { align-items: last baseline; }
  .proof > :nth-child(2) { padding-inline-start: var(--ui-space-8); }
}
@container view (max-width: 40rem) {
  .bar { display: grid; }
  .search { width: 100%; }
  /* Ten lines need no search; the one over everything is in the top bar. */
  .bar[data-tab="toPlace"] .search { display: none; }
}
</style>
