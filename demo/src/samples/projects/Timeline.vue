<script setup lang="ts">
// Timeline: whether the plan still holds. The heading says what is left before the next date that is
// booked with somebody outside, and says it anew at every step of a drag: "can the radio freeze slip by
// two weeks?" is answered in the meeting, while it is asked.
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../ui/PageHeader/PageHeader.vue'
import Panes, { type PaneName } from '../../../../ui/Panes/Panes.vue'
import Lanes from '../../../../ui/blocks/Lanes/Lanes.vue'
import type { LaneItem, LaneLink, LaneMove, LaneRow } from '../../../../ui/blocks/Lanes/lanes'
import { useAgentAction } from '../../../../ui/agent/registry'
import { useCommands } from './commands'
import { addDays, countWorkdays, mondayOf } from './days'
import { useDirectory } from './directory'
import Mark from './Mark.vue'
import { useNewIssue } from './newIssue'
import { chainOf, stateOf, type Dates } from './rules/push'
import GatePane from './timeline/GatePane.vue'
import NewPhase from './timeline/NewPhase.vue'
import PhasePane from './timeline/PhasePane.vue'
import ProjectPane, { type NoteDraft } from './timeline/ProjectPane.vue'
import Rebook from './timeline/Rebook.vue'
import RenamePhase from './timeline/RenamePhase.vue'
import { rowOf, rowsOf, thingIn } from './timeline/lanes'
import { providePlan } from './timeline/plan'
import { useWords } from './words'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const { firstNameOf, projectOf } = useDirectory()
const { explain, movePhase, moveGate, linkPhases } = useCommands()
const plan = providePlan()
const { read, error, retry, phases, gates, margin, saved, drawn, hand, nameOf } = plan

const projects = computed(() => read.value?.projects ?? [])
const nothing = computed(() => read.value !== undefined && phases.value.length === 0 && gates.value.length === 0)
const rows = computed(() => (drawn.value === undefined ? [] : rowsOf(drawn.value, words.today.value, {
  booked: ({ fixed }) => plan.saysBooked(fixed!),
  late: ({ done, end }) => (done || end >= words.today.value ? undefined : t('projects.timeline.late', { days: words.days(countWorkdays(addDays(end, 1), words.today.value)) })),
  asked: ({ id }) => { const ask = read.value!.asked.find(({ phase }) => phase === id); return ask && t('projects.timeline.asks', { name: firstNameOf(ask.by), dates: words.span(ask.start, ask.end) }) },
})))
/** Weekends do not count anywhere in Lathwork. */
const week = { days: [1, 2, 3, 4, 5] }
/** From the first week of the plan to two weeks after its last one: room to put something behind it. */
const range = computed(() => {
  if (read.value === undefined) return { from: addDays(mondayOf(words.today.value), -28), to: addDays(mondayOf(words.today.value), 123) }
  const days = [...phases.value.flatMap(({ start, end }) => [start, end]), ...gates.value.map(({ date }) => date), words.today.value].sort()
  return { from: mondayOf(days[0]!), to: addDays(mondayOf(days.at(-1)!), 18) }
})
const healthOf = (id: string) => projects.value.find((project) => project.id === id)?.health
/** The last day of a row: of what stands in it, or of all in a project. */
const lastOf = (row: LaneRow): string | undefined => {
  const own = thingIn(row.id)
  if (own !== undefined) return plan.endOf(own)
  const project = projects.value.find(({ id }) => id === row.id)
  return project && [...project.phases, ...project.gates].map(({ id }) => plan.endOf(id) ?? '').sort().at(-1)
}
const isMoved = (row: LaneRow): boolean => plan.isMoved(thingIn(row.id) ?? '')

/** Open are the projects the next booked date hangs on: what the heading counts can be seen. The others stand in one line each. */
const folded = ref<readonly string[]>([])
let begun = false
watch(projects, (now) => {
  if (begun || now.length === 0) return
  begun = true
  const chain = margin.value && chainOf(plan.steps.value, margin.value.phase)
  folded.value = chain ? now.filter(({ phases: own }) => !own.some(({ id }) => chain.has(id))).map(({ id }) => id) : []
}, { immediate: true })

// ---- What is open beside it: the address says it ----

type Kind = 'project' | 'phase' | 'gate'
const pane = ref<PaneName>(['phase', 'gate', 'project'].some((kind) => typeof route.query[kind] === 'string') ? 'side' : 'main')
const opened = computed(() => {
  for (const kind of ['phase', 'gate', 'project'] as const) {
    const id = route.query[kind]
    if (typeof id !== 'string') continue
    const project = projects.value.find((each) => (kind === 'project' ? each.id === id : [...each.phases, ...each.gates].some((thing) => thing.id === id)))
    if (project) return { kind, id, project, phase: project.phases.find((phase) => phase.id === id), gate: project.gates.find((gate) => gate.id === id) }
  }
  return undefined
})
const kindOf = (id: string): Kind => (gates.value.some((gate) => gate.id === id) ? 'gate' : phases.value.some((phase) => phase.id === id) ? 'phase' : 'project')
function open(id: string, kind = kindOf(id)): void {
  void router.replace({ query: { [kind]: id } })
  pane.value = 'side'
}
function close(): void {
  void router.replace({ query: {} })
}
const lanes = useTemplateRef<HTMLElement>('lanes')
/** Opened from the navigation or a link in the pane, it is brought into sight. */
watch([() => opened.value?.id, () => read.value !== undefined], async ([id, here], [was]) => {
  if (id === undefined) {
    // What the address names may still be on its way: until then the pane keeps its place and takes no focus.
    if (!here) return
    pane.value = 'main'
    // Deleted while it was open: the address does not go on naming it.
    if (was !== undefined && Object.values(route.query).includes(was)) void router.replace({ query: {} })
    return
  }
  pane.value = 'side'
  const { project, kind } = opened.value!
  if (folded.value.includes(project.id)) folded.value = folded.value.filter((each) => each !== project.id)
  await nextTick()
  lanes.value?.querySelector(`[data-lane-row="${kind === 'project' ? id : rowOf(id)}"]`)?.scrollIntoView({ block: 'nearest' })
}, { immediate: true })

/** An issue that is written with a project open is about it. */
useNewIssue(() => opened.value && { project: opened.value.project.id })

// ---- Moving ----

const datesOf = ({ shifts }: LaneMove): Dates[] => shifts.map(({ id, start, end }) => ({ id, start: String(start), end: String(end) }))
/** What is refused has no consequence to be told. */
const preview = (move: LaneMove | undefined): void => hand.hold(move && refuse(move) === undefined ? datesOf(move) : undefined)
function move(put: LaneMove): Promise<unknown> {
  const { id, shifts: [shift], alone } = put
  // From the menu and the dialog nothing was in the hand before.
  hand.hold(datesOf(put))
  const gate = gates.value.find((each) => each.id === id)
  const strict = { onFailure: 'throw' } as const
  return hand.save(() => (gate ? moveGate(gate, String(shift.end), strict) : movePhase({ id, name: nameOf(id) }, { start: String(shift.start), end: String(shift.end), ...(alone ? { alone } : {}) }, strict)))
}
/** The bars stand on the dates that are tried in the pane: another move would be saved among dates nobody has saved. And what runs cannot have ended. */
const refuse = ({ id, shifts: [{ end }] }: LaneMove): string | undefined => {
  const [tried] = plan.tried.value
  if (tried) return t('projects.timeline.trying', { phase: nameOf(tried.id) })
  const phase = phases.value.find((each) => each.id === id)
  return phase !== undefined && stateOf(phase, words.today.value) === 'running' && String(end) < phase.end && String(end) < words.today.value ? t('projects.phase.earliest') : undefined
}
/** Nothing begins after a gate, and what everybody has signed asks for nothing new. */
const refuseLink = ({ id, after }: Pick<LaneLink, 'id' | 'after'>): string | undefined => {
  if (gates.value.some((gate) => gate.id === after)) return t('projects.refused.afterGate', { gate: nameOf(after) })
  return gates.value.find((gate) => gate.id === id)?.signers.every(({ at }) => at !== null) ? t('projects.refused.gateSigned', { gate: nameOf(id) }) : undefined
}
const link = ({ id, after, cut }: LaneLink): unknown => linkPhases({ id, name: nameOf(id) }, { id: after, name: nameOf(after) }, cut, { onFailure: 'throw' })

// ---- What to do about it ----

const adding = ref(false)
const renaming = ref(false)
const rebooking = ref(false)
/** The next one that is booked in the plan everybody has: to a try nothing is done yet. */
const booked = computed(() => phases.value.find(({ id }) => id === saved.value?.phase))
const rebooked = computed(() => (opened.value?.phase?.fixed ? opened.value.phase : booked.value))
const actionsOf = (item: LaneItem) => {
  const phase = phases.value.find(({ id }) => id === item.id)
  return phase?.fixed?.next && !phase.done ? [{ label: t('projects.phase.rebook', { phase: phase.name, day: plan.long(phase.fixed.next) }), icon: 'calendar' as const, action: 'movePhase', run: () => { open(phase.id); rebooking.value = true } }] : []
}
const notes = reactive<Record<string, NoteDraft | undefined>>({})
function warn(project: string): void {
  const { days, last, phase } = saved.value!
  notes[project] ??= { health: 'offTrack', text: t('projects.project.shortNote', { last: plan.list(last.map(nameOf)), days: t('projects.request.slackDays', { n: -days }, -days), phase: nameOf(phase) }) }
  open(project)
}
const allLinks = ref(false)
/** Seen from afar a phase moves by weeks, from near by days. */
const zoom = ref(1)
const actions = computed<PageAction[]>(() => {
  const late = booked.value !== undefined && (saved.value?.days ?? 0) < 0 && !hand.inHand.value ? booked.value : undefined
  return [
    ...(late && healthOf(late.project) !== 'offTrack' ? [{ label: t('projects.project.offTrack', { project: projectOf(late.project) }), icon: 'triangle-exclamation-point' as const, folded: true, run: () => warn(late.project) }] : []),
    ...(late?.fixed?.next ? [{ label: t('projects.phase.rebook', { phase: late.name, day: plan.long(late.fixed.next) }), action: 'movePhase', run: () => { open(late.id); rebooking.value = true } }] : []),
    { label: t('projects.timeline.newPhase'), icon: 'plus', action: 'createPhase', run: () => { adding.value = true } },
    { label: t(allLinks.value ? 'projects.timeline.nearLinks' : 'projects.timeline.allLinks'), icon: 'route', folded: true, run: () => { allLinks.value = !allLinks.value } },
  ]
})
useAgentAction({ name: 'movePhase', page: 'timeline', description: 'Gives a phase other dates; what waits for it moves along', params: { id: 'The phase, by its id', start: 'The first day, 2027-03-01', end: 'The last day' } }, ({ id, start, end }) => movePhase({ id: String(id), name: nameOf(String(id)) }, { start: String(start), end: String(end) }))
</script>

<template>
  <Page width="fill" data-page="timeline">
    <PageHeader :title="!read || nothing ? t('projects.timeline.title') : plan.sayMargin(margin)" :actions="nothing || !read ? [] : actions" :loading="!read && !error && 'title'">
      <template v-if="read && !nothing" #title><span class="headline" :data-margin="margin?.days" :data-short="(margin?.days ?? 0) < 0 || undefined">{{ plan.sayMargin(margin) }}</span></template>
    </PageHeader>
    <!-- The heading is no news to who listens: with the keys the answer is said as the bar goes. -->
    <p class="ui-visually-hidden" aria-live="polite">{{ hand.inHand.value ? plan.sayMargin(margin) : '' }}</p>

    <Panes v-model="pane" covers="opened" remember="lathwork.timeline" :main="{ label: t('projects.timeline.title'), min: 40, bare: true }" :side="{ label: t('projects.timeline.opened'), size: 23, min: 20, max: 32, closes: true, of: opened?.id }" @close="close">
      <template #main>
        <div ref="lanes" class="lanes" :data-inset="nothing || (error && !read) || undefined">
          <Lanes
            v-model:folded="folded" v-model:zoom="zoom" :step="zoom < 2 ? 7 * 1440 : 1440" :rows="nothing ? [] : rows" :label="t('projects.timeline.plan')" :heading="t('projects.timeline.phase')" scale="months" :from="range.from" :to="range.to" :working="week" worked-only height="100%"
            :links="allLinks ? 'all' : 'near'" margins :selected="opened?.id" :loading="!read && !error" :error="error ? explain(error) : undefined" :move="move" :refuse="refuse" :link="link" :refuse-link="refuseLink" :actions="actionsOf"
            @preview="preview" @retry="retry" @open="open($event.id)" @open-row="open(thingIn($event.id) ?? $event.id)"
          >
            <template #label="{ row }">
              <span class="name" :title="row.label">{{ row.label }}</span>
              <Mark v-if="healthOf(row.id) && healthOf(row.id) !== 'onTrack'" kind="health" :value="healthOf(row.id)!" bare />
              <span class="until" :data-moved="isMoved(row) || undefined">{{ lastOf(row) ? words.span(lastOf(row)!, lastOf(row)!) : '' }}</span>
            </template>
            <template #empty>
              <EmptyState kind="first-use" :title="t('projects.timeline.empty')" :description="t('projects.timeline.emptyText')">
                <template #action><Button variant="primary" data-action="createPhase" @click="adding = true"><template #icon><Icon name="plus" /></template>{{ t('projects.timeline.newPhase') }}</Button></template>
              </EmptyState>
            </template>
          </Lanes>
        </div>
        <NewPhase v-model="adding" :project="opened?.project.id" @created="open($event, 'phase')" />
        <RenamePhase v-model="renaming" :phase="opened?.phase" />
        <Rebook v-model="rebooking" :phase="rebooked" />
      </template>
      <template v-if="opened" #side>
        <PhasePane v-if="opened.phase" :key="opened.id" :phase="opened.phase" @open="open" @rename="renaming = true" @rebook="rebooking = true" />
        <GatePane v-else-if="opened.gate" :key="opened.id" :gate="opened.gate" @open="open" />
        <ProjectPane v-else :key="opened.id" v-model:draft="notes[opened.id]" :project="opened.project" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.lanes { height: 100%; --ui-table-frame: 0px; --ui-table-radius: 0px; --ui-lanes-name: 17rem; }
.lanes[data-inset] { padding: var(--ui-page-p); }
.headline[data-short] { color: var(--ui-danger); }
.name { overflow: hidden; min-width: 0; text-overflow: ellipsis; white-space: nowrap; }
.until { flex: none; margin-inline-start: auto; color: var(--ui-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); font-variant-numeric: tabular-nums; }
/* In the hand of somebody: the new day stands out down the column. */
.until[data-moved] { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
</style>
