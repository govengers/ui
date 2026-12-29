<script setup lang="ts">
// The first screen: every line of the bank statement needs a reason in the books. The sum over the
// list proves that nothing is lost, each line brings a proposal and says why, and the visitor decides
// only where the application cannot know.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { useMedia } from '../../../../../ui/media'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemPulls } from '../../../../../ui/ItemList/items'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes, { type Room } from '../../../../../ui/Panes/Panes.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { offerBankActs } from '../acts/agent'
import { useBankActs } from '../acts/bank'
import MonthDue from '../parts/MonthDue.vue'
import { useWords } from '../parts/words'
import { daysBetween } from '../rules/money'
import { vatDueOf } from '../rules/vat'
import type { Line } from '../rules/types'
import { books, isFiled, today } from '../state/books'
import { clear, monthDue, reconciled, toReconcile, waiting } from '../state/derived'
import { reading } from '../state/start'
import Equation from './bank/Equation.vue'
import LineDetail from './bank/LineDetail.vue'
import { tabs, useLineList, type Row, type Tab } from './bank/lines'
import NextWork from './bank/NextWork.vue'

const { t } = useI18n()
const { date, time, shortDate, monthYear, due } = useWords()
const { fetching, fetchLines, reconcileClearLines, reconcileLine, renewBank } = useBankActs()
offerBankActs()
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const room = (): Room | undefined => panes.value?.room
/** Without anything to choose from there are no Panes to ask: then the screen says it. */
const small = useMedia('(max-width: 53.99rem)')
const narrow = computed(() => (panes.value ? room() === 'narrow' : small.value))
const { at, tab, shown, groups, current, pane } = useLineList(room)

const loading = computed(() => reading.value === 'loading')
const mode = ref<'match' | 'find' | 'ask' | 'rule' | 'account'>('match')
const connection = computed(() => books.connections['bank']!)
const endsSoon = computed(() => daysBetween(today(), connection.value.until) <= 7)
const counts = computed((): Record<Tab, number> => ({ toReconcile: toReconcile.value.length, waiting: waiting.value.length, reconciled: reconciled.value.length }))
/** Nobody was asked: the tab for answers comes with the first question. */
const tabItems = computed(() => tabs.filter((value) => value !== 'waiting' || counts.value.waiting > 0 || tab.value === value).map((value) => ({ value, label: t(`accounting.bank.tabs.${value}`), ...(loading.value ? {} : { count: counts.value[value] }) })))

/** What the search hides is not confirmed along, nor the line somebody is finding another match for. */
const clearShown = computed(() => clear.value.filter((line) => shown.value.includes(line) && !(mode.value !== 'match' && line.id === current.value?.id)))
/** For the lines one sees. On a phone it stands under the thumb, at the foot of the list. Beside an open form it steps back: that has the filled button. */
const main = computed((): PageAction | undefined => (tab.value !== 'toReconcile' || clearShown.value.length === 0 || loading.value ? undefined : { label: t('accounting.bank.confirmClear', { n: clearShown.value.length }, clearShown.value.length), action: 'reconcileClearLines', primary: mode.value === 'match', run: () => void reconcileClear() }))
const actions = computed((): PageAction[] => [
  { label: t('accounting.bank.fetch'), icon: 'refresh-cw', action: 'fetchLines', loading: fetching.value, disabled: loading.value, run: () => void fetchLines() },
  // Where the header has a line for it, it stands beside the day it is about.
  ...(endsSoon.value && narrow.value ? [{ label: t('accounting.bank.renew'), action: 'renewBank', run: () => void renewBank() }] : []),
  ...(main.value && !narrow.value ? [main.value] : []),
])

/** The month whose return is due says so itself; once its lines are done, the head of the list says what is next. */
const dueHere = computed(() => groups.value.some(({ id }) => id === monthDue.value))

const list = useTemplateRef('list')
const detail = useTemplateRef('detail')
const next = useTemplateRef('next')
// Another line: what it is, not the form of the one before. After the last one the focus goes to what comes next.
watch(() => current.value?.id, (id) => {
  mode.value = 'match'
  if (id === undefined && !document.activeElement?.closest('[role="tablist"]')) void nextTick(() => next.value?.focus())
})

/** The next line takes the place of the one that left. Whoever is in the list goes on there, from the open line the focus goes to the name of the next one. */
async function confirm(line: Line): Promise<void> {
  const listed = document.activeElement?.closest('[data-pane="list"]')
  if (!(await reconcileLine(line)) || listed) return
  await nextTick()
  detail.value?.focus()
}
/** Its button is gone with the last of them: on to the first line that is left. */
async function reconcileClear(): Promise<void> {
  if (!(await reconcileClearLines(clearShown.value.map(({ id }) => id)))) return
  await nextTick()
  list.value?.focus(narrow.value ? undefined : current.value?.id)
}
/** Opens the line: to look at the proposal, or with a form in it, where it belongs or whom to ask. */
async function openWith(line: Line, form: 'match' | 'find' | 'ask'): Promise<void> {
  at.line = line.id
  await nextTick()
  mode.value = form
  await nextTick()
  detail.value?.focus(form !== 'match')
}
const pulls = ({ line, act }: Row): ItemPulls | undefined => (act === undefined ? undefined : {
  ...(act === 'confirm' ? { right: { label: t('accounting.bank.confirm'), icon: 'check' as const, run: () => confirm(line) } } : {}),
  left: { label: t('accounting.bank.askShort'), icon: 'message-square' as const, run: () => openWith(line, 'ask') },
})
</script>

<template>
  <Page width="fill" data-page="bank.lines">
    <PageHeader :title="t('accounting.title.bank')" :actions="actions">
      <template v-if="!narrow" #subtitle>{{ t(endsSoon ? 'accounting.bank.accountUntil' : 'accounting.bank.account', { date: date(connection.until) }) }}<template v-if="endsSoon">. <button type="button" class="renew" data-action="renewBank" @click="renewBank()">{{ t('accounting.bank.renew') }}</button></template></template>
      <template #tabs><Tabs v-model="at.tab" :items="tabItems" :label="t('accounting.bank.tabs.label')" /></template>
    </PageHeader>

    <div v-if="!loading && shown.length === 0 && at.q === ''" class="alone">
      <Equation class="proof" :open="toReconcile.length + waiting.length" :waiting="waiting.length" :clear="clear.length" :loading="false" />
      <EmptyState v-if="Object.keys(books.lines).length === 0" kind="first-use" :title="t('accounting.bank.noLines.title')" :description="t('accounting.bank.noLines.text')" />
      <NextWork v-else-if="tab === 'toReconcile'" ref="next" />
      <EmptyState v-else :kind="tab === 'waiting' ? 'all-clear' : 'first-use'" :title="t(`accounting.bank.${tab === 'waiting' ? 'noneWaiting' : 'noneReconciled'}.title`)" :description="t(`accounting.bank.${tab === 'waiting' ? 'noneWaiting' : 'noneReconciled'}.text`)" />
    </div>
    <Panes v-else ref="panes" v-model="pane" covers="opened" remember="strazze.bank" :list="{ label: t('accounting.bank.tabs.label'), size: 52, min: 26, max: 60 }" :main="{ label: current?.party ?? t('accounting.bank.tabs.label'), of: current?.id, min: 30 }">
      <template #list="{ room }">
        <MonthDue v-if="tab === 'toReconcile' && !loading && !dueHere" of="lines" />
        <Banner v-if="reading === 'failed'" variant="danger">
          {{ t('accounting.bank.silent', { date: date(connection.fetchedAt), time: time(connection.fetchedAt) }) }}
          <template #action><Button size="sm" :loading="fetching" @click="fetchLines()">{{ t('ui.retry') }}</Button></template>
        </Banner>
        <Equation class="proof" :data-stays="room !== 'narrow' || undefined" :open="toReconcile.length + waiting.length" :waiting="waiting.length" :clear="clear.length" :loading="loading" />
        <!-- Ten lines need no search; the one over everything is in the top bar. -->
        <div v-if="tab === 'reconciled' || at.q !== ''" class="search"><Input v-model="at.q" type="search" name="q" :aria-label="t('accounting.bank.searchLines')" :placeholder="t('accounting.bank.searchLines')"><template #prefix><Icon name="search" /></template></Input></div>
        <EmptyState v-if="!loading && shown.length === 0" :query="at.q"><template #action><Button @click="at.q = ''">{{ t('ui.clearSearch') }}</Button></template></EmptyState>
        <!-- Beside the list the first one is open; on a phone none is until somebody opens one. -->
        <ItemList
          v-else ref="list" class="lines" :model-value="(room === 'narrow' ? at.line : current?.id) || null" :label="t('accounting.bank.tabs.label')" :groups="loading ? [] : groups" :of="`${tab} ${at.q}`" :follow="room !== 'narrow'" :pulls="pulls" :loading="loading" :loading-rows="9"
          @update:model-value="at.line = $event ?? ''"
        >
          <template #lead="{ item }"><span class="day">{{ shortDate(item.line.date) }}</span></template>
          <template #end="{ item }"><span class="figure">{{ item.end }}</span></template>
          <template #text="{ item }"><span :class="{ look: item.look, full: item.look && narrow }">{{ item.text }}</span></template>
          <template #action="{ item }"><Button v-if="item.act" size="sm" variant="ghost" :data-action="item.act === 'confirm' ? 'reconcileLine' : item.act === 'choose' ? 'findMatch' : undefined" :data-opens="item.act === 'check' ? 'reconcileLine' : undefined" :aria-label="`${t(`accounting.bank.${item.act}`)}, ${item.title}`" @click="item.act === 'confirm' ? confirm(item.line) : openWith(item.line, item.act === 'check' ? 'match' : 'find')">{{ t(`accounting.bank.${item.act}`) }}</Button></template>
          <template #groupEnd="{ group }"><Icon v-if="isFiled(group.id)" name="lock" size="sm" :label="t('accounting.filed', { month: monthYear(group.id) })" /><span v-else-if="group.id === monthDue && tab === 'toReconcile'" class="due">{{ t('accounting.monthDue.short', { day: due(vatDueOf(group.id)) }) }}</span></template>
        </ItemList>
        <PaneFoot v-if="room === 'narrow' && main"><Button class="whole" variant="primary" :data-action="main.action" @click="main.run?.()">{{ main.label }}</Button></PaneFoot>
      </template>
      <template #main="{ room }">
        <template v-if="loading"><PaneHead :title="t('accounting.bank.tabs.label')"><template #title><Skeleton width="12rem" /></template><template #subtitle><Skeleton width="16rem" /></template></PaneHead><Skeleton :lines="8" /></template>
        <LineDetail v-else-if="current" ref="detail" v-model:mode="mode" :line="current" :leads="room === 'narrow' || !main" :keyed="room !== 'narrow'" @confirm="confirm(current)" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.alone > .proof { padding-inline: 0; }
.alone { display: grid; gap: var(--ui-space-6); align-content: start; padding-block-end: var(--ui-space-5); overflow-y: auto; }
.proof { padding: var(--ui-space-4) var(--ui-page-p); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
/* It holds after every press, so it stays in sight while the list goes under it. In a narrow pane its three lines stand below each other and take more. */
.proof[data-stays] { position: sticky; inset-block-start: var(--ui-sticky-top); z-index: 2; box-sizing: border-box; min-block-size: calc(2 * var(--ui-space-4) + 1.5 * (var(--ui-text-sm) + var(--ui-text-2xl)) + var(--ui-space-1)); background: var(--ui-list-ground); }
.ui-pane-head ~ .proof[data-stays] ~ .lines { --_due: var(--ui-pane-head-h); }
.proof[data-stays] ~ .lines { --ui-sticky-top: calc(var(--_due, 0px) + 2 * var(--ui-space-4) + 1.5 * (var(--ui-text-sm) + var(--ui-text-2xl)) + var(--ui-space-1)); }
.search { padding: var(--ui-space-3) var(--ui-page-p) 0; }
.day { min-inline-size: 5ch; }
.figure { font-family: var(--ui-font-figures); }
/* A link in a sentence, for something that is done here. */
.renew { all: unset; position: relative; cursor: pointer; color: var(--ui-link); text-decoration: underline; }
.renew:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .renew::after { content: ''; position: absolute; inset: calc((var(--ui-touch-min) - 1lh) / -2) calc(-1 * var(--ui-space-2)); } }
.due { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.look { color: var(--ui-warning-ink); }
/* On a phone nothing stands beside the list that says it in full. */
.look.full { white-space: normal; }
.whole { flex: 1; }
</style>
