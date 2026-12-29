<script setup lang="ts">
// What is not done yet, and what of it can wait. Ticked issues change nothing until they are moved: the
// line over them says how much more has to go, the bar how full the next cycle would be and who would have
// more than fits. The title and the chart follow the ticks as well; where they are out of sight, the bar says
// what stays open. A cycle that has not begun shows its weeks instead.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Card from '../../../../../ui/Card/Card.vue'
import ItemList, { type ItemGroup, type ItemPulls } from '../../../../../ui/ItemList/ItemList.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import SplitButton from '../../../../../ui/SplitButton/SplitButton.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useCommands, type IssuePatch } from '../commands'
import { useDirectory } from '../directory'
import Mark from '../Mark.vue'
import { marks } from '../marks'
import { useOpening } from '../issue/opening'
import type { Issue } from '../model'
import { weeksOf, type CycleReport } from '../rules/cycle'
import { daysOf, effortOf } from '../rules/issues'
import { crowdedBy } from '../rules/load'
import type { CyclePage } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'
import { useIssueItems, type IssueItem } from './rows'

const props = defineProps<{ page?: CyclePage | undefined; /** The cycle without what is ticked. */ after?: CycleReport | undefined; ticked: readonly Issue[]; /** What waits for something that goes, itself or through others: it stays open. */ stuck: readonly string[]; /** The title and the chart stay in sight. */ beside: boolean; /** All teams, or one: another list. */ of: string }>()
const selected = defineModel<string[]>('selected', { required: true })
const { t, locale } = useI18n()
const words = useWords()
const { firstNameOf } = useDirectory()
const { bulkUpdateIssues } = useCommands()
const itemOf = useIssueItems()
const load = useLive(live.workload)
const { open, shows } = useOpening()

const report = computed(() => props.page?.report)
const next = computed(() => props.page?.next ?? undefined)
const end = computed(() => report.value?.end ?? '')
const begun = computed(() => report.value === undefined || report.value.start <= words.today.value)
/** By how far they are, or by the week they are planned in. */
const parts = computed(() => (begun.value
  ? (['todo', 'doing', 'review'] as const).map((status) => ({ id: status, label: t(marks.status[status].word), own: (issue: Issue) => issue.status === status }))
  : weeksOf(report.value!).map((week) => ({ id: week, label: t('projects.cycle.week', { day: words.day(week) }), own: (issue: Issue) => issue.week === week }))
).map(({ id, label, own }) => ({ id, label, issues: (props.page?.open ?? []).filter(own) })))
const groups = computed(() => parts.value.map(({ id, label, issues }): ItemGroup<IssueItem> => ({ id, label, items: issues.map((issue) => itemOf(issue)) })))
const daysIn = (part: string): string => words.effort(effortOf(parts.value.find(({ id }) => id === part)?.issues ?? []))
const title = computed(() => t(begun.value ? 'projects.cycle.wait' : 'projects.cycle.plan'))

/** How much has to go, without what is ticked, and where it could go to. */
const wish = computed(() => {
  if (report.value === undefined) return undefined
  if (!begun.value || next.value === undefined) return t('projects.cycle.plannedText')
  const { scope, forecast, days } = props.after ?? report.value
  const free = Math.max(0, next.value.capacity - next.value.scope)
  const named = { number: next.value.number, room: words.days(free), when: words.on(days.at(-1)!.day) }
  if (forecast === null) return t('projects.cycle.waitEarly', named)
  if (forecast >= scope) return t('projects.cycle.waitNone', named)
  const left = words.days(scope - forecast)
  return t(free === 0 ? 'projects.cycle.waitFull' : 'projects.cycle.waitText', { ...named, days: props.ticked.length === 0 ? left : t('projects.cycle.another', { days: left }) })
})
/** What would be left for the end without the ticked ones. */
const rest = computed(() => {
  if (props.after === undefined || !begun.value) return ''
  const { scope, done, forecast, doneBy } = props.after
  if (scope <= done) return t('projects.cycle.restNone')
  return forecast !== null && forecast < scope ? t('projects.cycle.rest', { days: words.days(scope - forecast), when: words.on(end.value) }) : t('projects.cycle.restDone', { when: words.on(doneBy ?? end.value) })
})
const chosen = computed(() => daysOf(props.ticked))
/** No pace gets these done in this cycle. */
const held = computed(() => (props.stuck.length === 0 || !begun.value ? '' : t('projects.cycle.stuck', { ids: new Intl.ListFormat(locale.value).format(props.stuck) }, props.stuck.length)))
/** Issues that move go into the first week of the next cycle: does it fit the people? */
const crowd = computed(() => {
  if (load.data.value === undefined) return load.error.value && t('projects.cycle.crowdedUnread')
  if (next.value === undefined) return undefined
  const { week } = next.value
  const all = crowdedBy(load.data.value, props.ticked, week)
  const [one] = all
  if (one === undefined) return undefined
  const names = new Intl.ListFormat(locale.value).format(all.map(({ person }) => firstNameOf(person.id)))
  return all.length === 1 ? t('projects.cycle.crowded', { names, days: one.days, free: words.ofDays(one.free), week: words.day(week) }) : t('projects.cycle.crowdedMore', { names, week: words.day(week) })
})

/** The ticks of this list; those of other teams stay for their own tab. */
const own = computed({
  get: () => props.ticked.map(({ id }) => id),
  set: (ids: string[]) => { const here = new Set(props.page?.open.map(({ id }) => id)); selected.value = [...selected.value.filter((id) => !here.has(id)), ...ids] },
})
const list = useTemplateRef<{ focus: (id?: string) => void }>('list')
shows({ ids: () => groups.value.flatMap(({ items }) => items.map(({ id }) => id)), focus: (id) => list.value?.focus(id) })
const moving = ref(false)
async function send(ids: readonly string[], patch: IssuePatch): Promise<boolean> {
  const done = await bulkUpdateIssues(ids, patch)
  if (done !== undefined) selected.value = selected.value.filter((id) => !ids.includes(id))
  return done !== undefined
}
/** What is ticked. The button goes with the ticks, so the focus goes to the list. */
async function move(patch: IssuePatch): Promise<void> {
  if (own.value.length === 0 || moving.value) return
  moving.value = true
  const went = await send(own.value, patch)
  moving.value = false
  if (went) list.value?.focus()
}
/** To the next cycle, to the one that runs, to the backlog: the first one is the usual one. */
const ways = computed(() => {
  const running = report.value?.state === 'next' ? props.page?.beside.before ?? undefined : undefined
  return [
    ...[next.value?.number, running].flatMap((number) => (number === undefined ? [] : [{ label: t('projects.cycle.move', { number }), icon: 'arrow-right' as const, action: 'bulkUpdateIssues', run: () => void move({ cycle: number }) }])),
    { label: t('projects.cycle.toBacklogMove'), icon: 'inbox' as const, action: 'bulkUpdateIssues', run: () => void move({ cycle: null }) },
  ].sort((left, right) => (begun.value ? 0 : Number(right.icon === 'inbox') - Number(left.icon === 'inbox')))
})
const usual = computed(() => ways.value[0]!)
useShortcuts(() => t('projects.nav.cycle'), () => [{ keys: 'y', label: usual.value.label, run: usual.value.run, when: props.ticked.length > 0 }])
/** A finger pulls one row aside: later, without a tick. */
const pulls = (item: IssueItem): ItemPulls | undefined => {
  const number = next.value?.number
  return number === undefined || !begun.value ? undefined : { left: { label: t('projects.cycle.later'), icon: 'arrow-right', run: () => send([item.id], { cycle: number }) } }
}
</script>

<template>
  <Card flush :title="title">
    <p class="wish"><template v-if="wish">{{ wish }}</template><Skeleton v-else :lines="2" /></p>
    <div class="rows">
      <ItemList ref="list" v-model:selected="own" :model-value="open" :label="title" :groups="groups" :of="of" selectable :pulls="pulls" :follow="false" :loading="page === undefined" :loading-rows="8">
        <template #groupEnd="{ group }"><span class="sum">{{ daysIn(group.id) }}</span></template>
        <template #text="{ item }"><Mark kind="priority" :value="item.priority" bare /> {{ item.text }}</template>
        <template #empty>{{ t('projects.cycle.nothingOpen') }}</template>
        <template #bulk>
          <div v-if="rest && next" class="outcome">
            <p aria-live="polite" :class="{ 'ui-visually-hidden': beside }">{{ rest }}</p>
            <p v-if="held" class="stuck" aria-live="polite">{{ held }}</p>
            <Meter :label="t('projects.cycle.other', { number: next.number })" :value="next.scope" :limit="next.capacity" :preview="next.scope + chosen" :unit="words.unit" :note="crowd" />
          </div>
          <SplitButton :items="ways.slice(1)" :menu-label="t('projects.cycle.otherWays')" data-action="bulkUpdateIssues" :loading="moving" @click="usual.run">{{ usual.label }}</SplitButton>
        </template>
      </ItemList>
    </div>
  </Card>
</template>

<style scoped>
/* Under the title and on its edge, also where a card has no box. */
.wish { padding: 0 calc(var(--ui-card-p) * var(--ui-card-box)) var(--ui-space-3); color: var(--ui-ink-2); text-wrap: pretty; }
.sum { color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* Whose it is stays whole: what it waits for and when it is due go to a line of their own where both do not fit. */
.rows :deep(.ui-item__text) { flex-basis: auto; }
.rows :deep(.ui-item__text .mark) { margin-inline-end: var(--ui-space-1); vertical-align: -0.15em; }
/* Over the words and the Button of the bar, as wide as it is. */
.outcome { order: -1; flex: 1 0 100%; display: grid; gap: var(--ui-space-2); padding-block: var(--ui-space-2); padding-inline-end: var(--ui-space-2); }
.outcome > p { font-weight: var(--ui-weight-semibold); }
.outcome > .stuck { color: var(--ui-warning-ink); font-size: var(--ui-text-sm); font-weight: inherit; text-wrap: pretty; }
</style>
