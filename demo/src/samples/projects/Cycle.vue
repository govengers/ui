<script setup lang="ts">
// One cycle. While it runs: where the pace leads, and what can wait so that the rest is done in time.
// What is ticked in the list comes off the plan at once, in the title as in the chart, before anything
// is moved. Before it begins: who has room. After it: what became of its issues. Without a number, the running one.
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
import Below from './cycle/Below.vue'
import CloseCycle from './cycle/CloseCycle.vue'
import OpenIssues from './cycle/OpenIssues.vue'
import Outcome from './cycle/Outcome.vue'
import Room from './cycle/Room.vue'
import IssuePane from './issue/IssuePane.vue'
import { provideOpening } from './issue/opening'
import { teams } from './model'
import { useNewIssue } from './newIssue'
import { useRoom } from './room'
import { headlineOf, without } from './rules/cycle'
import { daysOf, effortOf, stuckIn } from './rules/issues'
import { useSettled } from './settled'
import { useWords } from './words'
import { live } from './world'

const props = defineProps<{ number?: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const words = useWords()
const { explain } = useCommands()
const counts = useLive(live.issueCounts)

const team = useTab('team', ['all', ...teams])
const read = useLive(live.cyclePage, () => ({ number: props.number || undefined, team: team.value === 'all' ? undefined : team.value }))
const { error, retry } = read
const page = useSettled(read, () => `${props.number} ${team.value}`)
const report = computed(() => page.value?.report)
const shown = computed(() => Number(props.number || report.value?.number || counts.data.value?.cycles.current || 0))
/** Closing is about all teams, whichever tab is open, and so is what waits for what. */
const whole = useLive(live.cyclePage, () => ({ number: props.number || undefined, team: undefined }))
const head = computed(() => (report.value ? headlineOf(report.value, words.today.value) : undefined))
/** Written on the page of a cycle an issue belongs to it, as long as something can still be put into it. */
const create = useNewIssue(() => { const { current, next } = counts.data.value?.cycles ?? {}; return [current, next].includes(shown.value) ? { cycle: shown.value } : undefined })
const gone = computed(() => (error.value as { status?: number } | null | undefined)?.status === 404)

// What somebody has chosen stands in the address: the way back from an issue, and a link to a
// colleague, find the same ticks and the same day.
const { query, write } = useAddress()
const selected = computed({
  get: () => (textIn(query.value, 'out') ?? '').split(',').filter(Boolean),
  set: (ids: string[]) => write({ out: ids.length === 0 ? undefined : ids.join(',') }),
})
/** One of its days: an address may name another. */
const day = computed({ get: () => { const asked = textIn(query.value, 'day'); return report.value?.days.some(({ day }) => day === asked) ? asked! : null }, set: (day: string | null) => write({ day: day ?? undefined }) })
const ticked = computed(() => (page.value?.open ?? []).filter(({ id }) => selected.value.includes(id)))
/** What then waits for something that is not done in this cycle: of all teams, for what one waits for may be another one's. */
const stuck = computed(() => stuckIn((whole.data.value ?? page.value)?.open ?? [], ticked.value.map(({ id }) => id)))
const after = computed(() => report.value && without(report.value, daysOf(ticked.value), words.today.value, daysOf(page.value!.open.filter(({ id }) => stuck.value.includes(id)))))

const body = useTemplateRef<HTMLElement>('body')
/** Course and list side by side: then the page stands, and the list scrolls beside the chart it changes. */
const wide = useRoom(body, 54)
/** On a phone the numbers would push the last team out of sight. */
const numbered = useRoom(body, 40)
provideOpening(() => !wide.value)
/** What the chart is asked about stands at the chart. With one column the rest comes after what can wait. */
const below = computed(() => (page.value === undefined || head.value === 'ahead' ? undefined : wide.value || day.value !== null ? 'chart' : 'list'))

/** What would be, as soon as something is ticked. */
const title = computed(() => {
  if (after.value === undefined) return t('projects.cycle.other', { number: shown.value })
  const { number, done, scope, capacity, forecast, doneBy, end } = after.value
  const says = headlineOf(after.value, words.today.value)
  const plain = (days: number): string => formatNumber(days, locale.value)
  const n = ticked.value.length
  const without = n > 0 && ['behind', 'onPlan', 'allDone', 'ahead'].includes(says)
  const name = `projects.cycle.title.${without ? 'without.' : ''}${says}`
  const issues = n === 1 ? ticked.value[0]!.id : t('projects.issues', { n }, n)
  if (says === 'empty' || says === 'noneOfTeam') return t('projects.cycle.other', { number })
  if (says === 'ahead') return t(name, { issues, done: plain(scope), capacity: words.ofDays(capacity) })
  // "54 of 70 days", or "All 70 days".
  if (['behind', 'closed', 'sums'].includes(says)) return t(name, { issues, done: plain(says === 'behind' ? forecast! : done), scope: words.ofDays(scope), when: words.on(end) })
  return t(name, { issues, scope: words.days(scope), when: words.on(doneBy ?? end) })
})
const subtitle = computed(() => {
  if (report.value === undefined || head.value === undefined) return undefined
  const { number, start, end, state, daysLeft, scope, done, teams: shares } = report.value
  const dates = words.span(start, end)
  const about = head.value === 'empty' || head.value === 'noneOfTeam' ? dates : t('projects.cycle.about', { number, dates })
  const next = page.value!.beside.after
  const back = shares.find((share) => share.team === report.value!.team)?.back ?? 0
  const on = scope - done - back
  const rest = start > words.today.value ? ''
    : state === 'current' ? t('projects.cycle.left', { n: daysLeft }, daysLeft)
    : [on > 0 && next !== null && t('projects.cycle.movedOn', { days: words.days(on), number: next }), back > 0 && t('projects.cycle.movedBack', { days: words.days(back) })].filter(Boolean).join(', ')
  // The figures above are those of what somebody has estimated.
  const { blank } = effortOf(page.value!.open.filter((issue) => !ticked.value.includes(issue)))
  return [about, rest, blank > 0 && t('projects.unestimated', { n: blank })].filter(Boolean).join(', ')
})
const tabs = computed(() => ['all', ...teams].map((value) => ({
  value, label: value === 'all' ? t('projects.cycle.allTeams') : t(`projects.teams.${value}`),
  count: numbered.value ? report.value?.teams.find((share) => (share.team ?? 'all') === value)?.issues : undefined,
})))
/** The cycles on both sides: Buttons where there is room, else in the menu of the page. */
const beside = computed(() => ([[page.value?.beside.before, 'chevron-left'], [page.value?.beside.after, 'chevron-right']] as const).flatMap(([number, icon]) => (number == null ? [] : [{ icon, label: t('projects.cycle.other', { number }), to: to('cycle', { params: { number } })! }])))

const closing = ref(false)
const actions = computed((): PageAction[] => [
  ...(wide.value ? [] : beside.value.map((other) => ({ ...other, folded: true }))),
  ...(report.value?.state === 'current' && report.value.start <= words.today.value && head.value !== 'empty'
    ? [{ label: t('projects.cycle.close'), action: 'closeCycle', primary: head.value === 'allDone', run: () => { closing.value = true } }] : []),
])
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

    <EmptyState v-if="head === 'empty'" kind="first-use" :title="t('projects.cycle.title.empty', { number: shown })" :description="t('projects.cycle.emptyText')">
      <template #action>
        <Button v-if="counts.data.value?.backlog" variant="primary" :to="to('issues', { query: { tab: 'backlog' } })!">{{ t('projects.board.toBacklog') }}</Button>
        <Button v-else variant="primary" data-action="createIssue" @click="create()"><template #icon><Icon name="plus" /></template>{{ t('projects.frame.newIssue') }}</Button>
      </template>
    </EmptyState>
    <EmptyState v-else-if="head === 'noneOfTeam'" kind="filtered" :title="t('projects.cycle.title.noneOfTeam', { team: t(`projects.teams.${report!.team}`), number: shown })" :description="t('projects.cycle.othersText', { issues: t('projects.issues', { n: report!.teams[0]!.issues }, report!.teams[0]!.issues) })">
      <template #action><Button @click="team = 'all'">{{ t('projects.cycle.showAll') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="head === 'sums'" kind="all-clear" :title="t('projects.cycle.sumsTitle')" :description="t('projects.cycle.sumsText')">
      <template v-if="to('flow')" #action><Button :to="to('flow')!">{{ t('projects.cycle.toFlow') }}</Button></template>
    </EmptyState>
    <div v-else-if="!error" ref="body" class="cycle" data-panes :data-beside="wide || undefined">
      <div class="course">
        <Room v-if="after && head === 'ahead'" :report="after" :ticked="ticked" />
        <BurnUp v-else v-model:day="day" :report="report" :after="after" />
        <Below v-if="page && below === 'chart'" v-model:day="day" v-model:team="team" class="changes" :page="page" />
      </div>
      <Outcome v-if="page && head === 'closed'" class="issues" :page="page" :brief="!wide" :of="`${shown} ${team}`" />
      <OpenIssues v-else v-model:selected="selected" class="issues" :page="page" :after="after" :ticked="ticked" :stuck="stuck" :beside="wide" :of="`${shown} ${team}`" />
      <Below v-if="page && below === 'list'" v-model:day="day" v-model:team="team" class="changes" :page="page" />
      <IssuePane />
    </div>
    <CloseCycle v-if="whole.data.value && whole.data.value.report.state === 'current'" v-model="closing" :page="whole.data.value" @closed="go" />
  </Page>
</template>

<style scoped>
.cycle, .course { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--ui-grid-gap); }
/* Where a card is no box, the ground of a row reaches past its text, and what scrolls leaves room for that. */
.course, .issues { --ui-list-out: calc(var(--ui-table-bleed) * (1 - var(--ui-card-box))); }
/* Side by side the page stands: the list scrolls and the chart stays in sight. */
.cycle[data-beside] { grid-template: minmax(0, 1fr) / minmax(0, 1fr) clamp(23rem, 36%, 30rem); /* Two columns leave no margin for titles. */ --ui-card-title: above; }
.cycle[data-beside] > .course, .cycle[data-beside] > .issues :deep(.ui-card__body) { overflow-y: auto; margin-inline: calc(-1 * var(--ui-list-out)); }
.cycle[data-beside] > .course > *, .cycle[data-beside] > .issues :deep(.ui-card__body > *) { margin-inline: var(--ui-list-out); }
/* Both begin under the line of the tabs, which is the rule of both. */
.cycle[data-beside] > .issues { min-height: 0; --ui-card-rule: transparent; --ui-card-lead: 0px; }
.cycle[data-beside] > .issues :deep(.ui-card__body) { min-height: 0; overscroll-behavior: contain; }
</style>
