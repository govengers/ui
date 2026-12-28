<script setup lang="ts">
import { computed, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Toast from '../../Toast/Toast.vue'
import { formatClock } from '../../dates'
import { formatCurrency, formatDate, formatNumber } from '../../format'
import { useNow } from '../../now'
import { provideUndo } from '../../undo'
import { elapsedText } from './axis'
import Lanes from './Lanes.vue'
import type { LaneBar, LaneItem, LaneLink, LaneMove, LaneRow } from './lanes'
import { addDays, clockText, dayStart, dayText, hour, minute } from './time'

const { locale } = useI18n()

/** Everything here lies around the day it is looked at. */
const monday = addDays(dayStart(Date.now()), -((new Date().getDay() + 6) % 7))
const day = (weeks: number, weekday = 1): string => dayText(addDays(monday, weeks * 7 + weekday - 1))
/** What a server would do with a move: every bar gets its new dates and its row. */
function moved(rows: readonly LaneRow[], { shifts }: LaneMove): LaneRow[] {
  const to = new Map(shifts.map((shift) => [shift.id, shift]))
  const all = rows.flatMap((row) => row.bars.map((bar) => {
    const shift = to.get(bar.id)
    const now: LaneItem = !shift ? bar : 'at' in bar ? { ...bar, at: shift.end } : { ...bar, start: shift.start, end: shift.end }
    return { row: shift?.row ?? row.id, bar: now }
  }))
  return rows.map((row) => ({ ...row, bars: all.filter((each) => each.row === row.id).map(({ bar }) => bar) }))
}
/** Everything that is changed by hand can be taken back, from the toast or with Ctrl+Z. */
const { change } = provideUndo()
function put(rows: Ref<LaneRow[]>, after: LaneRow[], text: string) {
  const before = rows.value
  return change({ text, do: () => void (rows.value = after), undo: () => void (rows.value = before) })
}
const nameOf = (rows: readonly LaneRow[], id: string): string => rows.flatMap((row) => row.bars).find((bar) => bar.id === id)!.label
const move = (rows: Ref<LaneRow[]>) => (to: LaneMove) => put(rows, moved(rows.value, to), `Moved ${nameOf(rows.value, to.id)}`)
const linked = (rows: readonly LaneRow[], { id, after, cut }: LaneLink): LaneRow[] => rows.map((row) => ({ ...row, bars: row.bars.map((bar) => (bar.id !== id ? bar : { ...bar, after: cut ? bar.after?.filter((each) => each !== after) : [...(bar.after ?? []), after] })) }))
const week = { days: [1, 2, 3, 4, 5] }

// A bakery opens a second shop. The city inspects the kitchen on a day that was booked in October.
const plan = ref<LaneRow[]>([
  { id: 'building', label: 'Building work', bars: [] },
  { id: 'strip', label: 'Strip the old shop', parent: 'building', bars: [{ id: 'strip', label: 'Strip the old shop', start: day(-3), end: day(-2, 3), state: 'done' }] },
  { id: 'electrics', label: 'Electrics', parent: 'building', bars: [{ id: 'electrics', label: 'Electrics', start: day(-2, 4), end: day(0, 5), after: ['strip'], state: 'running', progress: 0.6, note: 'Tomasz Wrona' }] },
  { id: 'floor', label: 'Floor and tiles', parent: 'building', bars: [{ id: 'floor', label: 'Floor and tiles', start: day(1, 3), end: day(2, 4), after: ['electrics'], note: 'Aldermann & Söhne' }] },
  { id: 'paint', label: 'Paint', parent: 'building', bars: [{ id: 'paint', label: 'Paint', start: day(3), end: day(3, 2), after: ['floor'] }] },
  { id: 'kitchen', label: 'Kitchen', bars: [] },
  { id: 'oven', label: 'Deck oven', parent: 'kitchen', bars: [{ id: 'oven', label: 'Delivery of the oven', at: day(2, 5), fixed: 'The carrier comes on this day only' }, { id: 'install', label: 'Install the oven', start: day(3), end: day(3, 3), after: ['oven', 'floor'] }] },
  { id: 'cold', label: 'Cold room', parent: 'kitchen', bars: [{ id: 'cold', label: 'Cold room', start: day(1), end: day(2, 2), after: ['electrics'] }] },
  { id: 'inspection', label: 'Inspection by the city', parent: 'kitchen', bars: [{ id: 'inspection', label: 'Inspection by the city', start: day(4, 3), end: day(4, 3), after: ['install', 'cold', 'paint'], text: 'Booked', fixed: 'Booked with the city; the next free day is six weeks later' }] },
  { id: 'opening', label: 'Opening', bars: [] },
  { id: 'staff', label: 'Six new people', parent: 'opening', bars: [{ id: 'hire', label: 'Interviews', start: day(-3), end: day(-2, 5), state: 'done' }, { id: 'train', label: 'Training in the main shop', start: day(2), end: day(4, 5), after: ['hire'] }] },
  { id: 'open', label: 'Opening day', parent: 'opening', bars: [{ id: 'open', label: 'Opening day', at: day(5, 6), after: ['inspection', 'train'], text: 'Saturday, 7 o\'clock' }] },
])

// The dock of a warehouse: every lorry has a time, and a door takes one at a time. It opened eight hours ago, whenever you look.
const opened = Math.floor(Date.now() / hour) * hour - 8 * hour
const at = (hours: number, minutes = 0): number => opened + (hours - 6) * hour + minutes * minute
const clock = (moment: number): string => formatClock(clockText(moment), locale.value)
const clockNow = useNow('minute')
/** What a lorry does follows from the time it is: one that is due begins, and is done, while somebody looks. */
const live = (rows: readonly LaneRow[]): LaneRow[] => rows.map((row) => ({ ...row, bars: row.bars.map((bar) => ('at' in bar ? bar : { ...bar, state: Number(bar.end) <= clockNow.value.getTime() ? 'done' : Number(bar.start) < clockNow.value.getTime() ? 'running' : 'planned' })) }))
/** The first word tells one from another; all of it is on the card. */
const visit = (id: string, label: string, hours: number, minutes: number, long: number, note: string, rest: Partial<LaneBar> = {}): LaneBar => ({ id, label, text: label.split(' ')[0]!, start: at(hours, minutes), end: at(hours, minutes) + long * minute, note, ...rest })
const doors = ref<LaneRow[]>([
  { id: 'd1', label: 'Door 1', note: 'goods in', bars: [visit('v1', 'Moorwald Holzwerk', 7, 0, 75, '18 pallets'), visit('v2', 'Radevik Stahl', 9, 0, 120, '6.2 t, crane'), visit('v3', 'Vestrup Motion', 14, 45, 45, '4 pallets'), visit('v4', 'Nettbrook Fasteners', 16, 0, 30, '1 pallet')] },
  { id: 'd2', label: 'Door 2', note: 'goods in', bars: [visit('v5', 'Tillmark Castors', 7, 30, 45, '3 pallets'), visit('v6', 'Quindel Elektronik', 10, 15, 60, '7 pallets'), visit('v7', 'Karvin Antriebe', 13, 30, 90, '11 pallets'), visit('v13', 'Halden Lacke', 16, 15, 60, '9 drums')] },
  { id: 'd3', label: 'Door 3', note: 'goods out', away: [{ start: at(15, 30), end: at(17), label: 'Closed for repair' }], bars: [visit('v8', 'Kettwich Drives', 8, 0, 90, 'SO-4121'), visit('v9', 'Solvenna Optics', 13, 30, 75, 'SO-4130'), visit('v10', 'Collection by the parcel service', 17, 30, 30, '112 parcels', { text: 'Parcels', fixed: 'The parcel service has one tour a day' })] },
  { id: 'd4', label: 'Door 4', note: 'goods out', bars: [visit('v11', 'Birkmoor Medical', 9, 30, 60, 'SO-4125'), visit('v12', 'Ostrand Logistics', 12, 0, 105, 'SO-4119 and SO-4128'), visit('v14', 'Fennmark Lifts', 15, 0, 75, 'SO-4133')] },
])
/** Two lorries at one door: said with the name and the time, not only in red. */
function doorTaken({ shifts: [shift] }: LaneMove): string | undefined {
  if (Number(shift.start) < Date.now()) return 'That time is over.'
  const row = doors.value.find((each) => each.id === shift.row)!
  const other = row.bars.find((bar) => bar.id !== shift.id && 'start' in bar && bar.start < shift.end && bar.end! > shift.start)
  if (other) return `${row.label} has ${other.label} at that time.`
  if (Number(shift.start) < at(6) || Number(shift.end) > at(19)) return `The dock is open from ${clock(at(6))} to ${clock(at(19))}.`
  return row.away?.some((away) => away.start < shift.end && away.end > shift.start) ? `${row.label} is closed for repair from ${clock(at(15, 30))} to ${clock(at(17))}.` : undefined
}

// A plant that makes benches: one operation a day, five in a row, and so many hours a day at each place.
// What is made stands under the number of the order. What it waits for holds up its first step.
const order = (id: string, item: string, first: number, hours: readonly number[], problem?: string) => hours.map((load, op) => {
  const date = workday(first + op)
  return { op, bar: { id: `${id}-${op}`, label: `${id} ${item}`, text: id, detail: item, start: date, end: date, load, series: id, after: op === 0 ? [] : [`${id}-${op - 1}`], ...(first + op < 0 ? { state: 'done' as const } : first + op === 0 ? { state: 'running' as const } : {}), ...(op === 0 && problem ? { problem } : {}) } satisfies LaneBar }
})
/** Working days from this Monday on. */
const workday = (index: number): string => day(Math.floor(index / 5), ((index % 5) + 5) % 5 + 1)
const orders = [
  ...order('2204', '6 benches 2000', -3, [4.8, 9, 6, 12, 5.4]), ...order('2205', '12 tables', -1, [4.8, 9, 7.2, 9.6, 6]), ...order('2207', '8 benches 1500', 0, [5.6, 8.8, 8, 14.4, 6.4]),
  ...order('2209', '4 benches 1500', 1, [2.4, 4.4, 4, 7.2, 3.2]), ...order('2211', '10 trolleys', 2, [4, 8, 5, 7, 5]), ...order('2213', '14 tables', 4, [7, 10.5, 8.4, 11.2, 7]),
  ...order('2215', '6 benches 1500', 5, [4.2, 6.6, 6, 10.8, 4.8]), ...order('2216', '20 tables', 5, [8, 15, 12, 16, 10], 'Waits for steel tube'),
]
const places = ['Saw and laser', 'Welding', 'Powder coating', 'Assembly', 'Test and pack']
const hoursADay = [16, 16, 16, 24, 8]
const plant = ref<LaneRow[]>(places.map((label, op) => ({ id: `p${op}`, label, note: `${hoursADay[op]} h a day`, capacity: hoursADay[op]!, bars: orders.filter((each) => each.op === op).map(({ bar }) => bar) })))
/** An operation that is moved beyond the two weeks is still to be seen, with the hours of its day. */
const plantEnd = computed(() => plant.value.flatMap((row) => row.bars).reduce((last, bar) => ('end' in bar && String(bar.end) > last ? String(bar.end) : last), day(1, 5)))
const plantLanes = ref<InstanceType<typeof Lanes>>()
const hoursText = (load: number, capacity?: number): string => (capacity === undefined ? `${formatNumber(load, locale.value)} h` : `${formatNumber(load, locale.value)} of ${capacity} h`)

// What a run did, step by step, in ms from its start.
const steps: [name: string, parent: string | undefined, runs: [from: number, long: number, state?: 'failed'][], cents: number][] = [
  ['Read the invoices', undefined, [[0, 11.4]], 6.1], ['Look up the orders', undefined, [[11.4, 58.2]], 21.4], ['First supplier', 'Look up the orders', [[11.4, 19.1]], 7.2], ['Second supplier', 'Look up the orders', [[30.5, 22.7]], 8.1], ['Third supplier', 'Look up the orders', [[53.2, 16.4]], 6.1],
  ['Compare the prices', undefined, [[69.6, 34], [118, 21], [152, 18.5]], 38.7], ['Ask the archive', undefined, [[103.6, 14.4, 'failed'], [139, 13]], 4.2], ['Write to the buyer', undefined, [[170.5, 24.8]], 12.6], ['Wait for an answer', undefined, [[195.3, 41]], 0], ['Release what agrees', undefined, [[236.3, 7.9]], 2.9],
]
const secondsOf = (runs: typeof steps[number][2]): number => runs.reduce((sum, [, long]) => sum + long, 0)
const [longest, dearest] = [Math.max(...steps.map((each) => secondsOf(each[2]))), Math.max(...steps.map((each) => each[3]))]
const trace = computed<LaneRow[]>(() => steps.map(([name, parent, runs, cents]) => ({
  id: name, label: name, parent, shares: { time: secondsOf(runs) / longest, cost: cents / dearest }, values: { time: elapsedText(secondsOf(runs) * 1000, locale.value), cost: cents === 0 ? '' : formatCurrency(cents / 100, locale.value, 'EUR') }, ...(runs.length > 1 ? { note: `${runs.length} times` } : {}),
  bars: runs.map(([from, long, failed], index) => ({ id: `${name}-${index}`, label: name, text: elapsedText(long * 1000, locale.value), start: from * 1000, end: (from + long) * 1000, ...(failed ? { note: 'No answer in time, tried again' } : {}), state: failed ?? (name === 'Wait for an answer' ? 'waiting' : 'done') })),
})))
const step = ref<string>()
/** What was pressed: one of the runs of a step, by its number among them. */
const pressed = computed(() => {
  for (const row of trace.value) for (const [index, bar] of row.bars.entries()) if (bar.id === step.value && 'start' in bar) return { name: row.label, which: row.bars.length > 1 ? `run ${index + 1} of ${row.bars.length}` : '', from: elapsedText(Number(bar.start), locale.value), long: bar.text!, failed: bar.state === 'failed' ? `, failed: ${bar.note}` : '' }
  return undefined
})
const folded = ref<readonly string[]>(['Look up the orders'])

// A hundred projects over half a year, all of them on the page.
const words = [['Roof', 'Façade', 'Lift', 'Heating', 'Courtyard', 'Cellar', 'Windows', 'Staircase'], ['Kelder Street 14', 'Nordkai 3', 'School at the weir', 'Harbour Museum', 'Lindenhof', 'Station Road 88', 'Old Dairy', 'Mill Lane 2', 'Town hall', 'Weaver Court', 'Fire station', 'Library', 'Bridge House']] as const
const stages = ['Survey', 'Design', 'Tender', 'Work', 'Handover'] as const
const portfolio = ref<LaneRow[]>(Array.from({ length: 100 }, (_, index) => {
  let from = (index * 5) % 9 - 6
  const bars = stages.slice(0, 3 + (index % 3)).map((stage, nth): LaneBar => {
    const long = 2 + ((index * 7 + nth * 5) % 4)
    const bar: LaneBar = { id: `m${index}-${nth}`, label: stage, start: day(from), end: day(from + long - 1, 5), after: nth === 0 ? [] : [`m${index}-${nth - 1}`], ...(from + long <= 0 ? { state: 'done' } : from <= 0 ? { state: 'running' } : {}) }
    from += long + ((index + nth) % 3 === 0 ? 1 : 0)
    return bar
  })
  return { id: `m${index}`, label: `${words[0][index % 8]}, ${words[1][index % 13]}`, bars }
}))
const failed = ref(true)
const visits = ref<LaneRow[]>([])
const link = (to: LaneLink) => put(plan, linked(plan.value, to), to.cut ? 'Link cut' : 'Link made')
const [movePlan, moveDoor, moveOrder, moveBuilding] = [move(plan), move(doors), move(plant), move(portfolio)]
</script>

<template>
  <section>
    <h2>Opening a second shop, and a date that will not move</h2>
    <Lanes :rows="plan" label="Plan of the new shop" heading="Work" scale="weeks" :from="day(-3, 3)" :to="day(5, 7)" :working="week" links="all" :columns="[{ key: 'spare', label: 'To spare', of: 'spare' }]" :move="movePlan" :link="link" />
  </section>
  <section>
    <h2>At the dock right now, one lorry per door</h2>
    <Lanes :rows="live(doors)" label="Doors today" heading="Door" scale="hours" :from="at(6)" :to="at(19)" across :resize="false" :refuse="doorTaken" :move="moveDoor" />
  </section>
  <section>
    <h2>Two weeks in the plant, with the hours each place has</h2>
    <Lanes
      ref="plantLanes" :rows="plant" label="Production plan" heading="Place" scale="days" :from="day(0)" :to="plantEnd" :working="week" worked-only week-numbers :resize="false" :load-text="hoursText"
      :refuse="({ shifts: [shift], conflicts }: LaneMove) => (conflicts.some((each) => each.id === shift.id) ? 'The step before it is not done by then.' : undefined)"
      :move="moveOrder"
    >
      <template #load="{ row, at: date, load, capacity, items, close }">
        <p class="load"><strong>{{ row.label }}, {{ formatDate(date, locale) }}</strong><br>{{ hoursText(load, capacity) }}{{ load > capacity ? `, ${formatNumber(load - capacity, locale)} h too much` : `, ${formatNumber(capacity - load, locale)} h left` }}</p>
        <ul class="load">
          <li v-for="item in items" :key="item.id"><button type="button" @click="close(); plantLanes?.goTo(item.id)"><span>{{ item.label }}</span><span>{{ formatNumber(item.load ?? 0, locale) }} h</span></button></li>
        </ul>
      </template>
    </Lanes>
  </section>
  <section>
    <h2>Where four minutes and 86 cents went</h2>
    <Lanes v-model:folded="folded" :rows="trace" label="Steps of the run" heading="Step" scale="elapsed" :columns="[{ key: 'time', label: 'Total time' }, { key: 'cost', label: 'Cost' }]" :selected="step" @open="(item) => { step = item.id }" />
    <p class="pressed" aria-live="polite"><template v-if="pressed"><strong>{{ pressed.name }}</strong>{{ pressed.which && `, ${pressed.which}` }}: {{ pressed.long }}, begun after {{ pressed.from }}{{ pressed.failed }}</template></p>
  </section>
  <section>
    <h2>A hundred buildings over half a year</h2>
    <Lanes :rows="portfolio" label="All buildings" heading="Building" scale="weeks" :from="day(-6)" :to="day(20, 7)" :working="week" height="26rem" :move="moveBuilding" />
  </section>
  <section>
    <h2>While it loads, when one row fails, and before there is anything</h2>
    <div class="stack">
      <Lanes :rows="doors.map((row) => ({ ...row, bars: [] }))" label="Doors, loading" heading="Door" scale="hours" :from="at(6)" :to="at(19)" loading />
      <Lanes :rows="doors.map((row, index) => (index === 1 && failed ? { ...row, bars: [], error: 'The visits of door 2 could not be read.' } : live([row])[0]!))" label="Doors, one failed" heading="Door" scale="hours" :from="at(6)" :to="at(19)" @retry="failed = false" />
      <Lanes :rows="visits" label="Visits" heading="Door" scale="hours" :from="at(6)" :to="at(19)"><template #empty><EmptyState kind="first-use" title="No visits today" description="A lorry stands here as soon as it has a door and a time."><template #action><Button @click="visits = [{ id: 'new', label: 'Door 1', bars: [visit('new', 'Moorwald Holzwerk', 16, 0, 45, '18 pallets')] }]">Add a visit</Button></template></EmptyState></template></Lanes>
    </div>
  </section>
  <Toast />
</template>

<style scoped>
.stack { display: grid; gap: var(--ui-space-8); }
.load { margin: 0 0 var(--ui-space-3); padding: 0; list-style: none; }
ul.load { margin: 0; }
.load button { display: flex; gap: var(--ui-space-6); justify-content: space-between; align-items: center; width: 100%; min-height: var(--ui-control-h-sm); padding: 0 var(--ui-space-2); margin-inline: calc(-1 * var(--ui-space-2)); box-sizing: content-box; border: 0; border-radius: var(--ui-radius-sm); background: none; color: var(--ui-ink-2); text-align: start; }
@media (hover: hover) { .load button:hover { background: var(--ui-surface-2); color: var(--ui-ink); } }
@media (pointer: coarse) { .load button { min-height: var(--ui-touch-min); } }
.pressed { margin: var(--ui-space-3) 0 0; color: var(--ui-ink-2); }
</style>
