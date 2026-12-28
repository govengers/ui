<script setup lang="ts">
// One cycle. While it runs: where the pace leads, and what can wait so that the rest is done in time.
// What is ticked in the list comes off the plan in the chart at once, before anything is moved. Before
// it begins: who has room. After it: what became of its issues. Without a number, the running one.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../ui/PageHeader/PageHeader.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import { useTab } from '../../../../ui/Tabs/tabs'
import { textIn, useAddress } from '../../../../ui/address'
import { useAgentAction } from '../../../../ui/agent/registry'
import { formatNumber } from '../../../../ui/format'
import { to } from './areas'
import { useCommands } from './commands'
import BurnUp from './cycle/BurnUp.vue'
import ByTeam from './cycle/ByTeam.vue'
import CloseCycle from './cycle/CloseCycle.vue'
import CycleDay from './cycle/CycleDay.vue'
import OpenIssues from './cycle/OpenIssues.vue'
import Outcome from './cycle/Outcome.vue'
import Room from './cycle/Room.vue'
import IssuePane from './issue/IssuePane.vue'
import { provideOpening } from './issue/opening'
import { teams } from './model'
import { useNewIssue } from './newIssue'
import { useRoom } from './room'
import { headlineOf, without } from './rules/cycle'
import { daysOf } from './rules/issues'
import { useWords } from './words'
import { live } from './world'

const props = defineProps<{ number?: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const words = useWords()
const { explain } = useCommands()
const create = useNewIssue()
const counts = useLive(live.issueCounts)

const team = useTab('team', ['all', ...teams])
const { data: page, error, retry } = useLive(live.cyclePage, () => ({ number: props.number || undefined, team: team.value === 'all' ? undefined : team.value }))
const report = computed(() => page.value?.report)
const shown = computed(() => Number(props.number || report.value?.number || counts.data.value?.cycles.current || 0))
const head = computed(() => (report.value ? headlineOf(report.value, words.today.value) : undefined))
const gone = computed(() => (error.value as { status?: number } | null | undefined)?.status === 404)

// What somebody has chosen stands in the address: the way back from an issue, and a link to a
// colleague, find the same ticks and the same day.
const { query, write } = useAddress()
const selected = computed({
  get: () => (textIn(query.value, 'out') ?? '').split(',').filter(Boolean),
  set: (ids: string[]) => write({ out: ids.length === 0 ? undefined : ids.join(',') }),
})
const day = computed({ get: () => textIn(query.value, 'day') ?? null, set: (day: string | null) => write({ day: day ?? undefined }) })
const ticked = computed(() => (page.value?.open ?? []).filter(({ id }) => selected.value.includes(id)))
const after = computed(() => report.value && without(report.value, daysOf(ticked.value), words.today.value))

const body = useTemplateRef<HTMLElement>('body')
/** Course and list side by side: then the page stands, and the list scrolls beside the chart it changes. */
const wide = useRoom(body, 54)
provideOpening(() => !wide.value)

const title = computed(() => {
  if (report.value === undefined || head.value === undefined) return t('projects.cycle.other', { number: shown.value })
  const { number, done, scope, capacity, forecast, doneBy, end } = report.value
  const plain = (days: number): string => formatNumber(days, locale.value)
  const name = `projects.cycle.title.${head.value}`
  if (head.value === 'empty') return t('projects.cycle.other', { number })
  if (head.value === 'ahead') return t(name, { done: plain(scope), capacity: words.ofDays(capacity) })
  // "54 of 70 days", or "All 70 days".
  if (['behind', 'closed', 'sums'].includes(head.value)) return t(name, { done: plain(head.value === 'behind' ? forecast! : done), scope: words.ofDays(scope), when: words.on(end) })
  return t(name, { scope: words.days(scope), when: words.on(doneBy ?? end) })
})
const subtitle = computed(() => {
  if (report.value === undefined || head.value === undefined) return undefined
  const { number, start, end, state, daysLeft, scope, done } = report.value
  const dates = words.span(start, end)
  const about = head.value === 'empty' ? dates : t('projects.cycle.about', { number, dates })
  const next = page.value!.beside.after
  const rest = start > words.today.value ? ''
    : state === 'current' ? t('projects.cycle.left', { n: daysLeft }, daysLeft)
    : scope > done && next !== null ? t('projects.cycle.movedOn', { days: words.days(scope - done), number: next }) : ''
  return [about, rest].filter(Boolean).join(', ')
})
const tabs = computed(() => ['all', ...teams].map((value) => ({
  value, label: value === 'all' ? t('projects.cycle.allTeams') : t(`projects.teams.${value}`),
  count: report.value?.teams.find((share) => (share.team ?? 'all') === value)?.issues,
})))
/** The cycles on both sides: Buttons where there is room, else in the menu of the page. */
const beside = computed(() => ([[page.value?.beside.before, 'chevron-left'], [page.value?.beside.after, 'chevron-right']] as const).flatMap(([number, icon]) => (number == null ? [] : [{ icon, label: t('projects.cycle.other', { number }), to: to('cycle', { params: { number } })! }])))

const closing = ref(false)
const actions = computed((): PageAction[] => [
  ...(wide.value ? [] : beside.value.map((other) => ({ ...other, folded: true }))),
  ...(report.value?.state === 'current' && report.value.start <= words.today.value && head.value !== 'empty'
    ? [{ label: t('projects.cycle.close'), action: 'closeCycle', primary: head.value === 'allDone', run: () => { closing.value = true } }] : []),
])
/** Closing is about all teams, whichever tab is open. */
const whole = useLive(live.cyclePage, () => ({ number: props.number || undefined, team: undefined }))
const led = ref<number>()
function go(number: number): void {
  led.value = number
  void router.replace(to('cycle', { params: { number } })!)
}
// What closed it is not on the page of the next one: there the main part takes the focus, not the document.
watch(() => report.value?.number, (number) => {
  if (number === undefined || number !== led.value) return
  led.value = undefined
  if (document.activeElement === document.body) document.querySelector('main')?.focus({ preventScroll: true })
}, { flush: 'post' })
// Taken back, the cycle that was closed runs again: whoever was led to the next one is led back.
watch(() => [report.value?.number, report.value?.state] as const, ([number, state], [before, was]) => {
  if (number !== undefined && number === before && was === 'current' && state === 'next') go(number - 1)
})
useAgentAction({ name: 'closeCycle', page: 'cycle', description: 'Opens the question what becomes of the open issues when the cycle is closed', mutating: false }, () => { closing.value = true })
</script>

<template>
  <Page :width="wide ? 'fill' : 'page'" data-page="cycle">
    <PageHeader :title="gone ? t('projects.cycle.gone', { number: number ?? '' }) : title" :subtitle="gone ? t('projects.cycle.goneText', { current: counts.data.value?.cycles.current ?? '' }) : subtitle" :loading="!report && !error" :actions="actions">
      <template #actions>
        <template v-if="wide"><Button v-for="other in beside" :key="other.icon" variant="ghost" :label="other.label" :to="other.to"><template #icon><Icon :name="other.icon" /></template></Button></template>
        <Button v-if="gone && counts.data.value?.cycles.current" :to="to('cycle', { params: { number: counts.data.value.cycles.current } })!">{{ t('projects.cycle.running', { number: counts.data.value.cycles.current }) }}</Button>
      </template>
      <template v-if="!gone && head !== 'sums' && head !== 'empty'" #tabs><Tabs v-model="team" :items="tabs" :label="t('projects.cycle.teams')" /></template>
    </PageHeader>
    <Banner v-if="error && !gone" variant="danger">{{ explain(error) }}<template #action><Button size="sm" @click="retry()">{{ t('ui.retry') }}</Button></template></Banner>

    <!-- Before the rest: what stands last on this page takes the height that is left. -->
    <CloseCycle v-if="whole.data.value && whole.data.value.report.state === 'current'" v-model="closing" :page="whole.data.value" @closed="go" />
    <IssuePane />

    <EmptyState v-if="head === 'empty'" kind="first-use" :title="t('projects.cycle.title.empty', { number: shown })" :description="t('projects.cycle.emptyText')">
      <template #action><Button variant="primary" data-action="createIssue" @click="create({ cycle: shown })"><template #icon><Icon name="plus" /></template>{{ t('projects.frame.newIssue') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="head === 'sums'" kind="all-clear" :title="t('projects.cycle.sumsTitle')" :description="t('projects.cycle.sumsText')">
      <template v-if="to('flow')" #action><Button :to="to('flow')!">{{ t('projects.cycle.toFlow') }}</Button></template>
    </EmptyState>
    <div v-else-if="!error" ref="body" class="cycle" data-panes :data-beside="wide || undefined">
      <div class="course">
        <Room v-if="report && head === 'ahead'" :report="report" :ticked="ticked" />
        <template v-else>
          <BurnUp v-model:day="day" class="chart" :report="report" :after="after" />
          <ByTeam v-if="page && head === 'closed' && day === null" v-model="team" class="changes" :page="page" />
          <CycleDay v-else-if="page && (day !== null || page.report.changes.length > 0)" v-model:day="day" class="changes" :page="page" />
        </template>
      </div>
      <Outcome v-if="page && head === 'closed'" class="issues" :page="page" :brief="!wide" :of="`${shown} ${team}`" />
      <OpenIssues v-else v-model:selected="selected" class="issues" :page="page" :after="after" :ticked="ticked" :of="`${shown} ${team}`" />
    </div>
  </Page>
</template>

<style scoped>
/* One under the other: the course, what can wait, what has changed. */
.cycle { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-grid-gap); }
.cycle:not([data-beside]) > .course { display: contents; }
.cycle:not([data-beside]) .changes { order: 1; }
/* Side by side the page stands: the list scrolls and the chart stays in sight. */
.cycle[data-beside] { grid-template: minmax(0, 1fr) / minmax(0, 1fr) clamp(23rem, 36%, 30rem); max-width: 100rem; }
.cycle[data-beside] > .course { display: grid; align-content: start; gap: var(--ui-grid-gap); overflow-y: auto; }
.cycle[data-beside] > .issues { min-height: 0; }
.cycle[data-beside] > .issues :deep(.ui-card__body) { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
</style>
