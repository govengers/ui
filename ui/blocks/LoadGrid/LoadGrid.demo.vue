<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import { own } from '../../changed'
import { formatDay, plus, startOf, today } from '../../dates'
import EmptyState from '../../EmptyState/EmptyState.vue'
import { formatNumber } from '../../format'
import { cellsOf, type LoadItem, type LoadMove, type LoadPeriod, type LoadRow } from './load'
import LoadGrid from './LoadGrid.vue'

const { locale } = useI18n()
/** What a server would do with a move. */
const moved = (items: readonly LoadItem[], moves: readonly LoadMove[]): LoadItem[] => items.map((item) => {
  const move = moves.find((each) => each.id === item.id)
  return move ? { ...item, row: move.to?.row ?? null, period: move.to?.period ?? null } : item
})

// A joinery with nine people plans three weeks. Everything here lies around the day it is looked at.
const monday = startOf(today(), 'week')
const weeks = computed((): LoadPeriod[] => ['This week', 'Next week', 'The week after'].map((label, index) => ({ key: `w${index}`, label, note: formatDay(plus(monday, { weeks: index }), locale.value, { day: 'numeric', month: 'short' }), now: index === 0 })))
const people: LoadRow[] = [
  { id: 'marit', label: 'Marit Solberg', note: '4 d', group: 'Workshop', capacity: 4 },
  { id: 'tomasz', label: 'Tomasz Wrona', note: '5 d', group: 'Workshop', capacity: 5 },
  { id: 'yusuf', label: 'Yusuf Demir', note: '5 d', group: 'Workshop', capacity: { w0: 5, w1: 0, w2: 5 }, away: { w1: 'Away' } },
  { id: 'lena', label: 'Lena Aldermann', note: '3 d', group: 'Workshop', capacity: 3 },
  { id: 'jonas', label: 'Jonas Riedmüller', note: '5 d', group: 'Fitting', capacity: 5 },
  { id: 'ines', label: 'Ines Kallweit', note: '5 d', group: 'Fitting', capacity: { w0: 5, w1: 5, w2: 3 } },
  { id: 'piotr', label: 'Piotr Nowicki', note: '4 d', group: 'Fitting', capacity: 4 },
]
const job = (id: string, name: string, amount: number, row: string | null, period: number | null, rest: Partial<LoadItem> = {}): LoadItem => ({ id, label: `${id} ${name}`, text: id, amount, row, period: period === null ? null : `w${period}`, ...rest })
const given = ref<LoadItem[]>([
  job('412', 'Oak kitchen for the Bergers', 2, 'marit', 0, { state: 'done' }), job('418', 'Two window seats', 1.5, 'marit', 0, { state: 'running' }), job('424', 'Drawer fronts, ash', 1, 'marit', 1), job('431', 'Shop counter', 3, 'marit', 1), job('440', 'Library ladder', 2, 'marit', 2),
  job('415', 'Stairs in Mill Lane', 3, 'tomasz', 0, { state: 'running' }), job('419', 'Table for the town hall', 2.5, 'tomasz', 0), job('422', 'Repair of a pew', 1, 'tomasz', 0, { note: 'The parish asked twice' }), job('427', 'Panelling, first half', 4, 'tomasz', 1), job('428', 'Panelling, second half', 4.5, 'tomasz', 2),
  job('416', 'Six doors, spruce', 4, 'yusuf', 0, { state: 'running' }), job('433', 'Bench for the station', 2, 'yusuf', 1), job('436', 'Shelves for the archive', 3, 'yusuf', 2),
  job('420', 'Frames for the museum', 2, 'lena', 0), job('426', 'Sample board of stains', 0.5, 'lena', 1), job('435', 'Desk with a curved front', 3, 'lena', 2),
  job('409', 'Kitchen in Harbour Road', 2, 'jonas', 0, { state: 'done' }), job('417', 'Wardrobe, second floor', 1, 'jonas', 0), job('429', 'Hotel, rooms 11 to 14', 5, 'jonas', 1, { fixed: 'The hotel is closed only in that week' }), job('438', 'Gallery railing', 2, 'jonas', 2),
  job('413', 'Doors in the school', 3, 'ines', 0, { state: 'running' }), job('423', 'Worktop, granite', 2, 'ines', 0), job('430', 'Kitchen for the Bergers', 3, 'ines', 1), job('439', 'Fit the shop counter', 2, 'ines', 2),
  job('421', 'Window boards', 2, 'piotr', 0), job('432', 'Bathroom, larch', 3, 'piotr', 1),
  job('441', 'Playground bench', 1, null, null), job('443', 'Cupboard under the stairs', 2.5, null, null), job('444', 'Counter for the bakery', 4, null, null), job('446', 'Two stools', 0.5, null, null),
])
/** What is wrong follows from where a job stands: moved to somebody who is there, it is right. */
const jobs = computed(() => given.value.map((each): LoadItem => {
  const away = people.find(({ id }) => id === each.row)?.away?.[each.period ?? '']
  return away === undefined ? each : { ...each, problem: `${people.find(({ id }) => id === each.row)!.label} is away that week` }
}))
/** The granite needs two people who may lift it, and only the fitters are insured for a site. */
const fitters = new Set(['409', '413', '417', '421', '423', '429', '430', '432', '438', '439'])
function mayNot({ id, to }: LoadMove): string | undefined {
  const row = people.find((each) => each.id === to?.row)
  if (!row || !to) return undefined
  if (fitters.has(id) && row.group !== 'Fitting') return `${row.label} does not work on sites.`
  return row.away?.[to.period] ? `${row.label} is away next week.` : undefined
}

// Four machines and the working days of a week, in hours, with a proposal that evens them out.
const days = computed((): LoadPeriod[] => [0, 1, 2, 3, 4].map((index) => { const day = plus(monday, { days: index }); return { key: `d${index}`, label: formatDay(day, locale.value, { weekday: 'long' }), now: day === today() } }))
const machines: LoadRow[] = [{ id: 'saw', label: 'Panel saw', capacity: 8 }, { id: 'cnc', label: 'Router', capacity: 16 }, { id: 'edge', label: 'Edge bander', capacity: 8 }, { id: 'press', label: 'Veneer press', capacity: { d0: 8, d1: 8, d2: 0, d3: 8, d4: 8 }, away: { d2: 'Service' } }]
const run = (id: string, amount: number, row: string, day: number): LoadItem => ({ id: `${row}${id}`, label: given.value.find((each) => each.id === id)!.label, text: id, amount, row, period: `d${day}` })
const runs = ref<LoadItem[]>([
  run('412', 3, 'saw', 0), run('416', 4, 'saw', 0), run('419', 5, 'saw', 1), run('424', 2.5, 'saw', 1), run('427', 6, 'saw', 1), run('431', 3, 'saw', 2), run('433', 2, 'saw', 3), run('436', 7, 'saw', 4),
  run('412', 6, 'cnc', 0), run('416', 9, 'cnc', 0), run('419', 7, 'cnc', 1), run('427', 12, 'cnc', 2), run('424', 5, 'cnc', 2), run('431', 6, 'cnc', 3), run('436', 11, 'cnc', 4),
  run('412', 4, 'edge', 1), run('416', 3, 'edge', 1), run('424', 2, 'edge', 2), run('431', 5, 'edge', 3), run('427', 6, 'edge', 3), run('433', 3, 'edge', 4),
  run('419', 6, 'press', 0), run('427', 7, 'press', 3), run('435', 4, 'press', 4),
])
const proposal: LoadMove[] = [
  { id: 'saw424', from: { row: 'saw', period: 'd1' }, to: { row: 'saw', period: 'd2' } }, { id: 'saw419', from: { row: 'saw', period: 'd1' }, to: { row: 'saw', period: 'd3' } },
  { id: 'cnc424', from: { row: 'cnc', period: 'd2' }, to: { row: 'cnc', period: 'd3' } }, { id: 'edge431', from: { row: 'edge', period: 'd3' }, to: { row: 'edge', period: 'd4' } },
]
const suggested = ref<LoadMove[]>()
/** What was applied, the other way round: taken back, what somebody moved by hand since then stays. */
const applied = ref<LoadMove[]>()
/** On a phone one day is seen at a time: the first one the proposal changes. */
const seenDay = ref<string>()
const tooMuch = (moves: readonly LoadMove[] = []): number => [...cellsOf({ rows: machines, periods: days.value, items: runs.value, moves }).values()].reduce((sum, cell) => sum + Math.max(0, cell.load - cell.capacity), 0)
const hours = (amount: number): string => `${formatNumber(amount, locale.value)} h`
/** What it is good for, before anybody presses Apply. */
const effect = computed(() => suggested.value && `Too much this week: ${hours(tooMuch())} now, ${hours(tooMuch(suggested.value))} with these ${suggested.value.length} moves`)
const changes = computed(() => (suggested.value ?? []).map((move) => {
  const day = (key: string | undefined) => days.value.find((each) => each.key === key)?.label
  return `${machines.find((each) => each.id === move.to?.row)!.label}: ${runs.value.find((each) => each.id === move.id)!.label}, ${day(move.from?.period)} to ${day(move.to?.period)}`
}))
/** One button that goes on: suggest, apply, take back. The focus stays on it. */
const step = computed((): [text: string, act: () => void] => {
  if (suggested.value) return [`Apply ${suggested.value.length} moves`, () => { [applied.value, runs.value, suggested.value] = [suggested.value!.map(({ id, from, to }) => ({ id, from: to, to: from })), moved(runs.value, suggested.value!), undefined] }]
  if (applied.value) return [`Undo ${applied.value.length} moves`, () => { [runs.value, applied.value] = [moved(runs.value, applied.value!), undefined] }]
  return ['Suggest', () => { [suggested.value, seenDay.value] = [proposal, proposal[0]!.from!.period] }]
})
const main = ref<InstanceType<typeof Button>>()
function discard(): void {
  suggested.value = undefined
  ;(main.value?.$el as HTMLElement).focus()
}
const failed = ref(true)
const added = ref<LoadRow[]>([])
</script>

<template>
  <section>
    <h2>A joinery, seven people, three weeks</h2>
    <LoadGrid :rows="people" :periods="weeks" :items="jobs" label="Work of the joinery" heading="Person" unit="d" tray :refuse="mayNot" :move="(move: LoadMove) => { given = moved(given, [move]) }">
      <template #label="{ row }"><Avatar :name="row.label" size="sm" /><span class="name">{{ row.label }}</span></template>
    </LoadGrid>
  </section>
  <section>
    <h2>Four machines this week, and a way to even them out</h2>
    <div class="acts">
      <Button ref="main" size="sm" :variant="suggested ? 'primary' : 'secondary'" @click="own(step[1])">{{ step[0] }}</Button><Button v-if="suggested" size="sm" @click="discard">Discard</Button>
    </div>
    <div v-if="suggested" class="effect" role="status">
      <p>{{ effect }}</p>
      <ul><li v-for="change in changes" :key="change">{{ change }}</li></ul>
    </div>
    <LoadGrid v-model:period="seenDay" :rows="machines" :periods="days" :items="runs" label="Machines this week" heading="Machine" unit="h" :suggested="suggested" :move="(move: LoadMove) => { runs = moved(runs, [move]) }" />
  </section>
  <section>
    <h2>While it loads, when one row fails, and before there is anybody</h2>
    <div class="stack">
      <LoadGrid :rows="people.slice(0, 3)" :periods="weeks" :items="[]" label="Work, loading" heading="Person" unit="d" loading />
      <LoadGrid :rows="machines.map((row, index) => (index === 1 && failed ? { ...row, error: 'The router does not answer.' } : row))" :periods="days.slice(0, 3)" :items="runs" label="Machines, one failed" heading="Machine" unit="h" @retry="failed = false" />
      <LoadGrid :rows="added" :periods="weeks" :items="[]" label="Nobody yet" heading="Person" unit="d"><template #empty><EmptyState kind="first-use" title="No people in the plan yet" description="Add the people and the days they have, then their jobs can be planned."><template #action><Button @click="added = people.slice(0, 1)">Add a person</Button></template></EmptyState></template></LoadGrid>
    </div>
  </section>
</template>

<style scoped>
.stack { display: grid; gap: var(--ui-space-8); }
.acts { display: flex; gap: var(--ui-space-2); margin-block-end: var(--ui-space-3); }
.effect { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-sm); }
.effect p { font-weight: var(--ui-weight-medium); }
.effect ul { margin: var(--ui-space-1) 0 0; padding: 0; color: var(--ui-ink-2); list-style: none; }
.name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; line-height: 1.25; }
</style>
