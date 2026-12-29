<script setup lang="ts">
// Workload: who has too much, and who could take it. The heading says where it does not fit and says it
// anew while an issue is in the hand or a suggestion is looked at; the grid shows it person by person.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../ui/Panes/Panes.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import { useTab } from '../../../../ui/Tabs/tabs'
import { textIn, useAddress } from '../../../../ui/address'
import LoadGrid from '../../../../ui/blocks/LoadGrid/LoadGrid.vue'
import type { LoadItem, LoadMove, LoadPeriod, LoadRow } from '../../../../ui/blocks/LoadGrid/load'
import { goOnAt } from '../../../../ui/focus'
import { issuesOf, to } from './areas'
import { useCommands } from './commands'
import { addDays, fridayOf, mondayOf } from './days'
import { useDirectory } from './directory'
import { useHand } from './hand'
import Mark from './Mark.vue'
import { teams, type Issue } from './model'
import { useStanding } from './parts/standing'
import Who from './parts/Who.vue'
import { useRoom } from './room'
import { withChanges, type Move } from './rules/load'
import { makers } from './rules/people'
import { useNewIssue } from './newIssue'
import { live } from './world'
import { useLoadWords } from './workload/say'
import SuggestMoves from './workload/SuggestMoves.vue'
import { useSettled } from './settled'
import { useWords } from './words'

const { t } = useI18n()
const router = useRouter()
const { query, write } = useAddress()
const words = useWords()
const say = useLoadWords()
const { people, person, projectOf } = useDirectory()
const { explain, planIssue, applyPlan } = useCommands()

const create = useNewIssue()
const team = useTab('team', ['all', ...teams])
const tabs = computed(() => ['all', ...teams].map((value) => ({ value, label: value === 'all' ? t('projects.cycle.allTeams') : t(`projects.teams.${value}`) })))
const read = useLive(live.workload, () => ({ team: team.value === 'all' ? undefined : team.value }))
const { error, retry } = read
const load = useSettled(read, () => team.value)
const issues = computed(() => new Map([...load.value?.rows.flatMap(({ cells }) => cells.flatMap((cell) => cell.issues)) ?? [], ...load.value?.unplanned ?? []].map((issue) => [issue.id, issue])))

// ---- What the grid draws ----

const weeks = computed(() => load.value?.weeks ?? [0, 7, 14].map((days) => ({ week: addDays(mondayOf(words.today.value), days), cycle: null })))
const periods = computed(() => weeks.value.map(({ week, cycle }, index): LoadPeriod => {
  const named = [t('projects.workload.thisWeek'), t('projects.workload.nextWeek')][index]
  const dates = words.span(week, fridayOf(week))
  return { key: week, label: named ?? dates, note: [named && dates, cycle !== null && t('projects.cycleNumber', { number: cycle })].filter(Boolean).join(', '), now: index === 0 }
}))
/** On a phone one week is seen at a time: the way back from an issue leads to the same one. */
const week = computed({ get: () => textIn(query.value, 'week'), set: (key) => write({ week: key === weeks.value[0]?.week ? undefined : key }) })
/** Whose rows they are is known before what stands in them. */
const rows = computed(() => (load.value?.rows ?? makers(people.value).filter((each) => team.value === 'all' || each.team === team.value).map((each) => ({ person: each, cells: [] }))).map(({ person: { id, name, team: own }, cells }): LoadRow => ({
  id, label: name, group: team.value === 'all' ? t(`projects.teams.${own}`) : undefined,
  capacity: Object.fromEntries(cells.map(({ week, free }) => [week, free])),
  away: Object.fromEntries(cells.filter(({ free }) => free === 0).map(({ week }) => [week, t('projects.workload.isAway')])),
})))
const drawnAs = { doing: 'running', review: 'running', done: 'done' } as Record<Issue['status'], LoadItem['state']>
const { shortOf } = useStanding()
const items = computed(() => [...issues.value.values()].map((issue): LoadItem => {
  const waits = issue.waitsFor.length > 0 ? shortOf(issue) : undefined
  // A week that is over, or none of these, is no place in the grid: what is still open in it has to be planned anew.
  const shown = weeks.value.some(({ week }) => week === issue.week)
  return {
    id: issue.id, label: `${issue.id} ${issue.title}`, text: issue.id, number: issue.id.split('-')[1], amount: issue.estimate ?? 0, row: shown ? issue.assignee : null, period: shown ? issue.week : null, state: drawnAs[issue.status],
    problem: waits?.text, icon: waits?.icon, note: issue.project === null ? undefined : projectOf(issue.project),
  }
}))

// ---- Moving ----

const { inHand, hold, save } = useHand<LoadMove>(() => load.value)
/** Not while a suggestion is looked at: there everything is drawn and nothing is saved, and a drag would be the one thing that is. */
const move = ({ id, to: place }: LoadMove): unknown => save(() => planIssue(issues.value.get(id)!, place?.row ?? null, place?.period ?? null, { onFailure: 'throw' }))
function refuse({ id, to: place }: LoadMove): string | undefined {
  const [issue, taker] = [issues.value.get(id), person(place?.row)]
  return issue === undefined || taker === undefined || taker.team === issue.team ? undefined : t('projects.refused.otherTeam', { person: taker.name, team: t(`projects.teams.${issue.team}`) })
}

// ---- A suggestion ----

const suggestion = useLive(live.suggestion)
/** Those of the team in the tab, also while the plan of the one before still stands there. */
const moves = computed(() => (suggestion.data.value ?? []).flatMap((each) => { const issue = issues.value.get(each.issue); return issue && (team.value === 'all' || issue.team === team.value) ? [{ move: each, issue }] : [] }))
/** In the address: every move is ticked. */
const all = '1'
const looks = computed(() => query.value['suggest'] !== undefined)
const keyOf = ({ issue, person, week }: Move): string => [issue, person, week].join(' ')
/**
 * The ticked moves, also of a team that is not shown now; at first all there are. One that comes or changes while one looks is not ticked: nobody has seen it yet.
 * The issues of them stand in the address once one was left out: the way back from an issue finds the same ticks.
 */
const taken = ref<readonly string[]>()
const kept = (): string[] | undefined => { const said = textIn(query.value, 'suggest'); return said === undefined || said === all ? undefined : said.split(',') }
watch([looks, suggestion.data], ([now, found]) => { taken.value = now ? taken.value ?? found?.filter(({ issue }) => kept()?.includes(issue) ?? true).map(keyOf) : undefined }, { immediate: true })
const picked = computed({
  get: () => moves.value.filter(({ move }) => taken.value?.includes(keyOf(move))).map(({ issue }) => issue.id),
  set: (ids) => {
    const here = moves.value.map(({ move }) => move)
    taken.value = [...(taken.value ?? []).filter((key) => !here.some((move) => keyOf(move) === key)), ...here.filter(({ issue }) => ids.includes(issue)).map(keyOf)]
    write({ suggest: taken.value.map((key) => key.split(' ')[0]).join(',') || 'none' })
  },
})
const suggested = computed(() => (looks.value ? moves.value.filter(({ issue }) => picked.value.includes(issue.id)).map(({ move: { person: row, week: period }, issue }): LoadMove => ({
  id: issue.id, from: { row: issue.assignee!, period: issue.week! }, to: { row, period },
})) : undefined))
/** Drawn and said already, it stays so until the plan has it. */
function apply(chosen: readonly Move[]): Promise<unknown> {
  hold(suggested.value)
  return save(() => applyPlan(chosen, { onFailure: 'throw' }))
}
const body = useTemplateRef<HTMLElement>('body')
const wide = useRoom(body, 40)
/** The Button of one goes away with the other: the focus goes on in what came, a Sheet does it by itself. */
watch(looks, async (now) => {
  await nextTick()
  if (document.activeElement === document.body) goOnAt(body.value?.querySelector(now ? '[data-suggested]' : '.ui-load'))
})

// ---- What it comes to, with what is in the hand or suggested ----

const said = computed(() => {
  if (load.value === undefined) return undefined
  const changes = [...inHand.value ?? [], ...suggested.value ?? []]
  return say(withChanges(load.value, changes.map(({ id, to: place }) => ({ issue: id, person: place?.row ?? null, week: place?.period ?? null }))))
})
const actions = computed((): PageAction[] => {
  // Nothing could be read: there is nothing to suggest moves in.
  if (!load.value) return []
  if (issues.value.size === 0) return [{ label: t('projects.frame.newIssue'), icon: 'plus', action: 'createIssue', primary: true, run: () => create() }]
  // One that could not be read is tried again where it would stand.
  return (moves.value.length > 0 || suggestion.error.value) && !looks.value ? [{ label: t('projects.workload.suggest'), icon: 'arrow-left-right', action: 'suggestion', primary: true, run: () => write({ suggest: all }) }] : []
})

const openIssue = ({ id }: LoadItem): void => { void router.push(to('issue', { params: { id } })!) }
const openPerson = ({ id }: LoadRow): void => { void router.push(issuesOf(id)!) }
</script>

<template>
  <Page width="fill" data-page="workload">
    <PageHeader :title="said?.title ?? t('projects.workload.title')" :subtitle="said?.text" :loading="!load && !error" :actions="actions">
      <template #tabs><Tabs v-model="team" :items="tabs" :label="t('projects.cycle.teams')" /></template>
    </PageHeader>

    <Panes :main="{ label: t('projects.workload.title'), bare: true }">
      <template #main>
        <div ref="body" class="load" :data-inset="(error && !load) || undefined">
          <LoadGrid
            v-model:period="week" class="grid"
            :rows="error && !load ? [] : rows" :periods="periods" :items="items" :label="t('projects.workload.grid')" :heading="t('projects.workload.person')" :unit="t('projects.workload.unit')" height="100%"
            :move="looks ? undefined : move" :refuse="refuse" :tray="issues.size > 0 && (!looks || !wide)" :suggested="suggested" :loading="!load && !error" :error="error ? explain(error) : undefined"
            @preview="hold($event && refuse($event) === undefined ? [$event] : undefined)" @open="openIssue" @open-row="openPerson" @retry="retry"
          >
            <template #label="{ row }"><Who :id="row.id" /><span class="name" :title="row.label">{{ row.label }}</span></template>
            <template #note="{ item }"><Mark kind="priority" :value="issues.get(item.id)!.priority" /></template>
          </LoadGrid>
          <SuggestMoves v-if="looks && load" v-model="picked" data-suggested :moves="moves" :loading="suggestion.loading.value" :error="suggestion.error.value ? explain(suggestion.error.value) : undefined" :then="said?.title ?? ''" :wide="wide" :apply="apply" @retry="suggestion.retry()" @close="write({ suggest: undefined })" />
        </div>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.load { display: flex; flex-direction: column; height: 100%; --ui-table-frame: 0px; --ui-table-radius: 0px; }
.grid { flex: 0 1 auto; min-height: 0; }
.load > :last-child:not(.grid) { margin-block-start: auto; }
.load[data-inset] { padding: var(--ui-page-p); }
.name { overflow: hidden; min-width: 0; text-overflow: ellipsis; white-space: nowrap; }
</style>
