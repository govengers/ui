<script setup lang="ts">
// Lanes: rows on one time axis, with bars that move: the phases of a project, the runs of a day, the
// orders of a week at each machine, the steps of a measured run. The axis is in axis.ts, the rules of
// moving in rules.ts, both pure; this file puts them together: the box that scrolls, the one tab stop, the
// keys, and what is asked and answered.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import type { MenuItem } from '../../Menu/Menu.vue'
import { isOwn } from '../../changed'
import { useDragKeys, useSent } from '../../drag'
import { formatNumber } from '../../format'
import { useNow } from '../../now'
import { errorText } from '../../submit'
import { axisOf, rulesOf, type LaneScale } from './axis'
import { useCard } from './card'
import { lanesKey } from './context'
import { useFar } from './far'
import { slideWith } from './folding'
import { useGlides } from './glides'
import LanesDates from './LanesDates.vue'
import LanesHead from './LanesHead.vue'
import LanesLinks from './LanesLinks.vue'
import LanesLoad from './LanesLoad.vue'
import LanesNote from './LanesNote.vue'
import LanesRow from './LanesRow.vue'
import LanesTable from './LanesTable.vue'
import { byStart, isWithin, linesOf, placed, rangeOf, stepTo, within, type LaneColumn, type LaneItem, type LaneLink, type LaneMove, type LaneRow, type Line, type Margin, type Place, type Shown } from './lanes'
import { useMeasure } from './measure'
import { useMoving } from './moving'
import { comesAfter, conflictsIn, conflictsOf, limitsOf, loadsIn, roomUntil, slackOf, stacked, stepOf, type Shift } from './rules'
import { useSight } from './sight'
import { useTies } from './ties'
import { calendarOf, dayText, momentOf, type LaneTime, type Working } from './time'
import { useLaneWords } from './words'

const props = withDefaults(defineProps<{
  rows: readonly LaneRow[]
  /** What it is, for a screen reader: "Plan of the release". */
  label: string
  /** What the rows are: "Phase", "Machine". */
  heading?: string | undefined
  scale?: LaneScale | undefined
  /** The part of the time that can be seen; without them, all that the bars need. */
  from?: LaneTime | undefined
  to?: LaneTime | undefined
  working?: Working | undefined
  /** Days (in hours: also hours) that are not worked take no room. */
  workedOnly?: boolean | undefined
  /** Over the days stands their week by its number, before the month: "Wk 3, January 2027". */
  weekNumbers?: boolean | undefined
  /** Minutes one step of a move takes: default 15 in hours, a day in days and weeks, a week in months. */
  step?: number | undefined
  /** Columns behind the time: costs, a count. Their texts are in the rows' `values`. */
  columns?: readonly LaneColumn[] | undefined
  /** The id of the bar or the row that is open beside it. */
  selected?: string | undefined
  /** Only these bars stand out, the others step back: what a search found. */
  marked?: readonly string[] | undefined
  /** `near`: the links of the bar at the pointer and every broken one. */
  links?: 'near' | 'all' | undefined
  /** How much room is left before what is booked stands in its row, also while nobody points at anything. */
  margins?: boolean | undefined
  /** Saves a move; a promise is waited for, a rejection puts everything back. Without it nothing moves. */
  move?: ((move: LaneMove) => unknown) | undefined
  /** Why this may not be, in a sentence for the person; undefined when it may. */
  refuse?: ((move: LaneMove) => string | undefined) | undefined
  /** Makes or cuts a link; answers like `move`. Without it the links are only read. */
  link?: ((link: LaneLink) => unknown) | undefined
  /** Why `id` may not wait for `after`, in a sentence for the person; the dialog does not offer it. */
  refuseLink?: ((link: Pick<LaneLink, 'id' | 'after'>) => string | undefined) | undefined
  /** An end can be moved alone. */
  resize?: boolean | undefined
  /** A bar may go into another row. */
  across?: boolean | undefined
  /** More entries for the menu of a bar. */
  actions?: ((item: LaneItem, row: LaneRow) => MenuItem[]) | undefined
  /** A sum of `load` as text: "26.8 h", with the capacity "26.8 of 24 h". */
  loadText?: ((load: number, capacity?: number) => string) | undefined
  /** A line at this moment. */
  now?: boolean | undefined
  /** A CSS length: the lanes scroll in it, the head stays. Without it they are as high as their rows. */
  height?: string | undefined
  /** The button that shows it as a table; `false` where the page has a list of its own. */
  asTable?: boolean | undefined
  /** Bars of two lines before the first `detail` is there, so that nothing grows when they come. */
  tall?: boolean | undefined
  loading?: boolean | undefined
  error?: string | undefined
}>(), { scale: 'days', links: 'near', resize: true, now: true, asTable: true })

const zoom = defineModel<number>('zoom', { default: 1 })
const folded = defineModel<readonly string[]>('folded', { default: () => [] })
/** Undefined: a table where there is no room for a time line. */
const view = defineModel<'lanes' | 'table' | undefined>('view')
const emit = defineEmits<{
  open: [item: LaneItem, row: LaneRow]
  openRow: [row: LaneRow]
  /** While something is in the hand, what would happen; undefined when it is put down. */
  preview: [move: LaneMove | undefined]
  /** A row's id, or none for all of it. */
  retry: [row?: string]
}>()
const slots = defineSlots<{
  label?: (props: { row: LaneRow; level: number }) => unknown
  /** More on the card at a bar. */
  note?: (props: { item: LaneItem }) => unknown
  /** What to do about one day of a row with a capacity; opens at its sum. */
  load?: (props: { row: LaneRow; at: number; load: number; capacity: number; items: LaneItem[]; close: () => void }) => unknown
  empty?: () => unknown
}>()

const root = ref<HTMLElement | null>(null)
const box = ref<HTMLElement | null>(null)
const clock = useNow('minute')
const time = computed(() => clock.value.getTime())
const calendar = computed(() => calendarOf(props.working))
const listens = (name: string): boolean => getCurrentInstance()?.vnode.props?.[name] !== undefined
const opensRows = listens('onOpenRow')
const opens = listens('onOpen')

// ---- What stands where ----

const sent = useSent<Shift>(() => props.rows, (id, { row, start, end }) => {
  const given = rowOf.value.get(row)?.bars.find((bar) => bar.id === id)
  const now = given && placed(given, row, upTo.value)
  return now?.start === start && now.end === end
})
/** Up to when something goes on that has no end yet: now, and in a measured run, which knows no clock, its last moment. */
const upTo = computed(() => (props.scale !== 'elapsed' ? time.value : Math.max(0, ...props.rows.flatMap((row) => row.bars.map((bar) => momentOf('at' in bar ? bar.at : bar.end ?? bar.start))))))
const items = computed(() => {
  const found = new Map<string, Shown>()
  for (const row of props.rows) for (const bar of row.bars) {
    const item = placed(row.fixed && !bar.fixed ? { ...bar, fixed: row.fixed } : bar, row.id, upTo.value)
    found.set(item.id, { ...item, ...sent.places.value.get(item.id) })
  }
  return found
})
const rowOf = computed(() => new Map(props.rows.map((row) => [row.id, row])))
const inRow = computed(() => {
  const found = new Map<string, Shown[]>()
  for (const item of items.value.values()) found.set(item.row, [...(found.get(item.row) ?? []), item])
  return found
})
const range = computed(() => {
  // A measured run begins at its start, and behind its last step there is room to write how long that took.
  const run = props.scale === 'elapsed'
  const all = rangeOf([...items.value.values()], upTo.value, run ? 0 : undefined)
  const last = run ? all.to + (all.to - all.from) * 0.05 : all.to
  return { from: props.from === undefined ? all.from : momentOf(props.from), to: props.to === undefined ? last : momentOf(props.to, true), until: props.to === undefined ? all.to : momentOf(props.to, true) }
})
const axis = computed(() => axisOf({ scale: props.scale, ...range.value, calendar: calendar.value, compact: props.workedOnly }))
const tree = computed(() => props.rows.some((row) => row.parent !== undefined && rowOf.value.has(row.parent)))
const lines = computed(() => linesOf(props.rows, folded.value, (row) => inRow.value.get(row.id) ?? []))
const lineOf = computed(() => new Map(lines.value.flatMap((line) => line.items.map((item) => [item.id, line.row.id] as const))))
const waiting = computed(() => {
  const found = new Map<string, string[]>()
  for (const item of items.value.values()) for (const id of item.after) found.set(id, [...(found.get(id) ?? []), item.id])
  return found
})
const conflicts = computed(() => conflictsOf(conflictsIn(items.value, calendar.value)))
/** How late each of them may end before it runs into something fixed. */
const limits = computed(() => limitsOf(items.value, calendar.value))

const measure = useMeasure(box, () => axis.value, () => zoom.value)
/** Days that are not worked take no room, so nothing is shaded to count by. */
const rules = computed(() => (props.workedOnly ? rulesOf(axis.value, measure.px.value, words.locale.value) : []))
const words = useLaneWords(() => axis.value, () => calendar.value, () => props.working !== undefined, () => range.value.until)
const { t, locale } = words
useDragKeys(() => props.label, () => props.move !== undefined && seen.value !== 'table', () => seen.value === 'table' ? [] : [...(props.move ? [{ keys: 'd' as const, label: t('ui.lanesDatesKey') }] : []), { keys: '+', label: t('ui.lanesZoomIn') }, { keys: '-', label: t('ui.lanesZoomOut') }])
function nameOf(id: string, beside?: string): string {
  const found = items.value.get(id)
  const other = beside === undefined || beside === id ? undefined : items.value.get(beside)
  return found && found.item.label === other?.item.label ? rowOf.value.get(found.row)?.label ?? found.item.label : found?.item.label ?? id
}
const rtl = (): boolean => box.value !== null && getComputedStyle(box.value).direction === 'rtl'
const loadText = (load: number, capacity?: number): string => props.loadText?.(load, capacity) ?? (capacity === undefined ? formatNumber(load, locale.value) : t('ui.lanesOf', { load: formatNumber(load, locale.value), capacity: formatNumber(capacity, locale.value) }))

// ---- Moving ----

const plane = (): DOMRect => box.value!.querySelector('.ui-lanes__scale')!.getBoundingClientRect()
/** Why a row takes nothing: it is fixed, or nobody knows what is in it. */
function barred(id: string): string | undefined {
  const row = rowOf.value.get(id)
  return row?.error ?? (row?.fixed ? (typeof row.fixed === 'string' ? row.fixed : t('ui.lanesFixed')) : undefined)
}
/** So far beside the rows still counts, in px; further away a bar is let go of, and goes back. */
const reach = 48
const moving = useMoving({
  send: sent.send, words, rtl,
  items: () => items.value, axis: () => axis.value, calendar: () => calendar.value, step: () => props.step,
  move: () => props.move, refuse: () => props.refuse, resize: () => props.resize, across: () => props.across,
  rows: () => lines.value.filter((line) => line.open === undefined && barred(line.row.id) === undefined).map((line) => line.row.id),
  barred,
  nameOf, rowLabel: (id) => rowOf.value.get(id)?.label ?? id,
  unitsAt: (x) => { const { left, right } = plane(); return (rtl() ? right - x : x - left) / measure.px.value },
  rowAt: (x, y) => {
    const { left, right } = box.value!.getBoundingClientRect()
    if (right > left && (x < left - reach || x > right + reach)) return undefined
    const all = [...box.value!.querySelectorAll<HTMLElement>('.ui-lanes__row')].filter((row) => !row.hasAttribute('aria-expanded'))
    const [first, last] = [all[0]?.getBoundingClientRect(), all.at(-1)?.getBoundingClientRect()]
    if (!first || !last || y < first.top - reach || y > last.bottom + reach) return undefined
    return (all.find((row) => y < row.getBoundingClientRect().bottom) ?? all.at(-1)!).dataset['laneRow']
  },
})
const { draft, refusal } = moving
const ties = useTies({ items: () => items.value, calendar: () => calendar.value, words, link: () => props.link, refuse: () => props.refuseLink, nameOf, refusal })
const shownNow = computed(() => {
  if (!draft.value) return items.value
  const now = new Map(items.value)
  for (const shift of [draft.value, ...draft.value.pushed]) {
    const { id, row, start, end } = shift
    const item = now.get(id)
    if (item) now.set(id, { ...item, row, start, end })
  }
  return now
})
/** The same as it would be with what is in the hand: a longer bar leaves the ones before it less. */
const limitsNow = computed(() => (draft.value ? limitsOf(shownNow.value, calendar.value) : limits.value))
interface Drafted { items: Shown[]; tracks: number; trackOf: ReadonlyMap<string, number> }
/**
 * Only the rows something moves in or out of get new bars, and the lines they stand on: none covers another. By pointer
 * the bar itself stays where it came from, as its old place, and the other row draws only where it would stand: a
 * finger's events end with the element they began on.
 */
const drafted = computed(() => {
  const found = new Map<string, Drafted>()
  const now = draft.value
  if (!now) return found
  const shown = new Set(lines.value.map((line) => line.row.id))
  const elsewhere = now.by === 'pointer' && shown.has(now.row) && now.row !== items.value.get(now.id)?.row
  const touched = new Set([now, ...now.pushed].flatMap(({ id, row }) => [lineOf.value.get(id), shown.has(row) ? row : undefined]))
  // What stays but is contradicted now, or no longer, says so in its row.
  for (const id of new Set([...now.against.keys(), ...conflicts.value.keys()])) if (now.against.get(id)?.[0]?.by !== conflicts.value.get(id)?.[0]?.by) touched.add(lineOf.value.get(id))
  for (const to of touched) {
    const line = lines.value.find((each) => each.row.id === to)
    if (!line) continue
    // A closed row shows the bars of the rows in it.
    const folds = line.items.some((item) => item.row !== to)
    const own = line.items.map((item) => (elsewhere && item.id === now.id ? item : shownNow.value.get(item.id)!)).filter((item) => folds || item.row === to)
    const come = [now, ...now.pushed].filter((shift) => shift.row === to && !line.items.some((item) => item.id === shift.id)).map((shift) => shownNow.value.get(shift.id)!)
    const all = [...own, ...come]
    const { tracks, of } = stacked(all)
    // A row grows while something is held over it, and never shrinks under the hand.
    found.set(line.row.id, { items: all, tracks: Math.max(tracks, line.tracks), trackOf: of })
  }
  return found
})
/** The lines as they are drawn now, for what is measured from them. */
const linesNow = computed(() => (drafted.value.size === 0 ? lines.value : lines.value.map((line) => ({ ...line, ...drafted.value.get(line.row.id) }))))
function inside(row: LaneRow): Shown[] {
  const ids = new Set(within(props.rows, row.id).map((each) => each.id))
  return [...shownNow.value.values()].filter((item) => ids.has(item.row))
}
/** The bars a row adds up: with rows in it, theirs. */
const summed = (row: LaneRow): Shown[] | undefined => (row.capacity === undefined || !props.rows.some((other) => other.parent === row.id) ? undefined : inside(row))
/** While something is in the hand the rows around it grow and shrink with it. */
const spans = computed(() => new Map(!draft.value ? [] : lines.value.filter((line) => line.span).map((line) => {
  const all = inside(line.row)
  return [line.row.id, { start: Math.min(...all.map((each) => each.start)), end: Math.max(...all.map((each) => each.end)) }] as const
})))
watch(draft, (now) => emit('preview', now?.move))

// A change the person made elsewhere (undo, a form) may be seen going; one of somebody else is just there.
function glide(id: string): number | undefined {
  if (draft.value) {
    if (draft.value.id === id) return draft.value.by === 'keyboard' ? 0 : undefined
    const order = draft.value.pushed.findIndex((shift) => shift.id === id)
    return order < 0 ? undefined : Math.min(order, 4) * 40
  }
  return isOwn() || moving.justSettled() ? 0 : undefined
}

// ---- The one tab stop, and the keys ----

const place = ref<Place>()
/** The keys go through what is drawn: not to a bar before or after the time that is shown. */
const walked = computed(() => lines.value.map((line) => ({ ...line, items: line.items.filter((item) => isWithin(item, axis.value)) })))
const stop = computed((): Place | undefined => {
  const line = walked.value.find((each) => each.row.id === place.value?.row) ?? walked.value.find((each) => place.value?.item !== undefined && each.items.some((item) => item.id === place.value!.item)) ?? walked.value[0]
  return line && { row: line.row.id, item: line.items.find((item) => item.id === place.value?.item)?.id }
})
/** The sums that open something come after the last bar of their row; back from the first one it is that bar again. */
function sumFrom(element: HTMLElement, key: string): HTMLElement | undefined {
  if (key !== 'ArrowRight' && key !== 'ArrowLeft') return undefined
  const sums = [...element.closest('[data-lane-row]')?.querySelectorAll<HTMLElement>('[data-lane-sum]') ?? []]
  const at = sums.indexOf(element)
  if (at >= 0) return sums[Math.min(sums.length - 1, at + (key === 'ArrowRight' ? 1 : -1))] ?? (stop.value && elementOf(stop.value)) ?? undefined
  const line = walked.value.find((each) => each.row.id === stop.value?.row)
  const last = line && (byStart(line.items).at(-1)?.id)
  return key === 'ArrowRight' && line?.open !== false && stop.value?.item === last ? sums[0] : undefined
}
/** In the table, too: from the card of a day one goes on to an order in both. */
function elementOf({ row, item }: Place): HTMLElement | null {
  return (box.value ?? root.value)?.querySelector<HTMLElement>(item === undefined ? `[data-lane-row="${CSS.escape(row)}"] [data-lane-title]` : `[data-lane-item="${CSS.escape(item)}"]`) ?? null
}
function goTo(to: Place, how: 'focus' | 'scroll' = 'focus'): void {
  place.value = to
  void nextTick(() => {
    const element = elementOf(to)
    // Where the page does not listen for `open`, a name in the table is text.
    if (seen.value === 'table' && element && !element.matches('button')) element.tabIndex = -1
    if (how === 'focus') return element?.focus()
    const item = to.item === undefined ? undefined : items.value.get(to.item)
    if (item) sight.scrollTo(axis.value.at(item.start), 0.15, true)
  })
}
function fold(row: string, open: boolean): void {
  void slideWith(root.value!, () => {
    folded.value = open ? folded.value.filter((id) => id !== row) : [...folded.value, row]
    place.value = { row }
  })
}
function onFocusin(event: FocusEvent): void {
  const element = event.target as HTMLElement
  const row = element.closest<HTMLElement>('[data-lane-row]')?.dataset['laneRow']
  const item = element.closest<HTMLElement>('[data-lane-item]')?.dataset['laneItem']
  if (row === undefined || !element.matches('[data-lane-item], [data-lane-title]')) return
  place.value = { row, item }
  onFocus(item, element)
}
function onKeydown(event: KeyboardEvent): void {
  const element = event.target as HTMLElement
  if (event.defaultPrevented || event.altKey || !element.matches('[data-lane-item], [data-lane-title], [data-lane-sum]') || !stop.value) return
  const mod = event.ctrlKey || event.metaKey
  if (!mod && (event.key === '+' || event.key === '-')) {
    event.preventDefault()
    return sight.zoomBy(event.key === '+' ? 1 : -1)
  }
  const item = stop.value.item === undefined ? undefined : items.value.get(stop.value.item)
  if (!mod && event.key.toLowerCase() === 'd' && !element.matches('[data-lane-sum]') && editable(item)) {
    event.preventDefault()
    datedId.value = item!.id
    return
  }
  if (event.key === 'Escape') return hide()
  // Shift with an arrow belongs to what is lifted; here it does nothing.
  if (event.shiftKey || (mod && event.key !== 'Home' && event.key !== 'End')) return
  const key = rtl() ? { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[event.key] ?? event.key : event.key
  const sum = mod ? undefined : sumFrom(element, key)
  if (sum) {
    event.preventDefault()
    return sum.focus()
  }
  const next = stepTo(walked.value, stop.value, key, mod)
  if (!next) return
  event.preventDefault()
  if ('to' in next) goTo(next.to)
  else fold(next.fold, next.open)
}

// ---- The card, and the menu of the bar at the pointer ----

/** Where it would stand, else where it stands. */
const drawnAs = (id: string): HTMLElement | null => box.value?.querySelector<HTMLElement>(`[data-lane-comes="${CSS.escape(id)}"]`) ?? elementOf({ row: '', item: id })
const { near, card, anchor, show, hide, onOver, onLeave, onFocus, onFocusout } = useCard({
  box, measure, refusal, rtl, held: () => draft.value?.id ?? ties.now.value?.id ?? ties.now.value?.after, rowOf: (id) => lineOf.value.get(id), elementOf: drawnAs,
})
const note = computed(() => {
  const id = card.value?.id
  if (id === undefined || datedId.value !== undefined) return undefined
  const item = shownNow.value.get(id)
  if (card.value!.as === 'refused') return { item, refusal: refusal.value!.text }
  // Being tied, it says what it would wait for; over nothing there is nothing to say.
  if (ties.now.value) return ties.now.value.id === undefined ? undefined : { item, tie: ties.now.value }
  return { item, draft: draft.value }
})
/** Of something nobody can move, and of something that will not begin on its date as it is, there is nothing to spare. */
const counts = (item: Shown): boolean => item.item.problem === undefined && item.item.spare !== false && moving.grips(item) !== 'none'
/** What is left for the one at the pointer, or in the hand, before it runs into something fixed. */
const spare = computed(() => {
  const item = near.value === undefined || ties.now.value ? undefined : shownNow.value.get(near.value)
  const limit = item && counts(item) ? limitsNow.value.get(item.id) : undefined
  const room = item && roomUntil(item, limit, calendar.value)
  return item && limit && room ? { id: item.id, row: item.row, from: item.end, to: limit.end, before: limit.before, text: words.spare(room, nameOf(limit.before, item.id)) } : undefined
})
/**
 * Before each booked thing the room behind the last one it waits for: where the days are that are to spare. By the row it is
 * seen in. Where something before it begins too early, its dates promise nothing: the contradiction is drawn, and no number.
 */
const margins = computed(() => {
  const found = new Map<string, Margin[]>()
  if (!props.margins) return found
  const broken = [...(draft.value?.against ?? conflicts.value).keys()]
  const isSound = (id: string): boolean => !broken.some((each) => each === id || comesAfter(shownNow.value, id, each))
  for (const item of shownNow.value.values()) {
    const befores = item.after.flatMap((id) => shownNow.value.get(id) ?? [])
    if (!item.item.fixed || item.item.state === 'done' || befores.every((before) => before.item.state === 'done') || !befores.every(({ id }) => isSound(id))) continue
    const last = befores.reduce((one, other) => (other.end > one.end ? other : one))
    const text = words.margin(roomUntil(last, { end: item.start, before: item.id }, calendar.value))
    const line = lineOf.value.get(item.id) ?? item.row
    if (text !== '') found.set(line, [...(found.get(line) ?? []), { id: item.id, from: last.end, to: item.start, text }])
  }
  return found
})
/** `held`: its row is one something moves in now, so it says what is left then, as the heading does. */
const spareText = (id: string, held = false): string => {
  const booked = margins.value.get(lineOf.value.get(id) ?? '')?.find((margin) => margin.id === id)
  if (booked) return booked.text
  const [item, limit] = held ? [shownNow.value.get(id), limitsNow.value.get(id)] : [items.value.get(id), limits.value.get(id)]
  return item && limit && counts(item) ? words.spare(roomUntil(item, limit, calendar.value), nameOf(limit.before, id)) : ''
}

/** Of all that a row shows, what may slip least. */
const slacks = computed(() => {
  const found = new Map<string, { text: string; wrong?: boolean }>()
  if (!props.columns?.some((column) => column.of === 'spare')) return found
  for (const line of lines.value) {
    const all = line.span ? inside(line.row) : line.items.map((item) => shownNow.value.get(item.id)!)
    const [least] = all.flatMap((item) => {
      // What cannot be moved has nothing to spare, but it may lack something: by so much what it waits for ends too late.
      if (item.held) return ((draft.value?.against ?? conflicts.value).get(item.id) ?? []).map(({ by, days }) => ({ left: -(days ?? by), days: days !== undefined }))
      const limit = limitsNow.value.get(item.id)
      return limit ? [{ left: slackOf(item, limit, calendar.value), days: item.days }] : []
    }).sort((one, other) => one.left * (one.days ? 86_400_000 : 1) - other.left * (other.days ? 86_400_000 : 1))
    if (least) found.set(line.row.id, { text: words.slack(least.left, least.days), wrong: least.left < 0 })
  }
  return found
})
/** On a phone the time needs all the room there is; the table has them. */
const columnsNow = computed(() => (narrow.value && seen.value === 'lanes' ? [] : props.columns ?? []))
const valueOf = (line: Line, column: LaneColumn): { text: string; wrong?: boolean; share?: number | undefined } => (column.of === 'spare' ? slacks.value.get(line.row.id) : undefined) ?? { text: line.row.values?.[column.key] ?? '', share: line.row.shares?.[column.key] }

/** By its id: what the dialog is about may change, or go, while it is open. */
const datedId = ref<string>()
const dated = computed(() => (datedId.value === undefined ? undefined : items.value.get(datedId.value)))
/** The dialog has something for it: its dates, or what it waits for. */
const editable = (item: Shown | undefined): boolean => item !== undefined && (moving.grips(item) !== 'none' || ties.can())
/** Why it did not go; the dialog says so itself and stays open, so nothing else has to. */
async function saveDates(id: string, to: { row: string; start: number; end: number }): Promise<string | undefined> {
  const went = await moving.move(id, to)
  const reason = went ? undefined : refusal.value?.text ?? errorText(undefined, t)
  refusal.value = undefined
  return reason
}
/** Moved, the bar or the button of its menu is another one in another row: the focus goes there. */
async function closeDates(): Promise<void> {
  const id = datedId.value
  datedId.value = undefined
  await nextTick()
  if (id === undefined || document.activeElement !== document.body) return
  if (seen.value === 'table') root.value?.querySelector<HTMLElement>(`[data-lane-menu="${CSS.escape(id)}"] button`)?.focus()
  else elementOf({ row: '', item: id })?.focus()
}
const targets = computed(() => (props.across && moving.grips(dated.value) === 'all' ? lines.value.filter((line) => line.open === undefined && (barred(line.row.id) === undefined || line.row.id === dated.value?.row)).map((line) => ({ value: line.row.id, label: line.row.label })) : []))
function menuOf(shown: Shown): MenuItem[] {
  const row = rowOf.value.get(shown.row)!
  const grips = moving.grips(shown)
  const minutes = stepOf(axis.value, props.step)
  const [size, unit] = minutes % 10_080 === 0 && minutes > 0 ? [minutes / 10_080, 'week'] : minutes % 1440 === 0 ? [minutes / 1440, 'day'] : [minutes, 'minute']
  const by = new Intl.NumberFormat(locale.value, { style: 'unit', unit: unit!, unitDisplay: 'long' }).format(size as number)
  const go = (side: 1 | -1, end = false) => (): void => moving.nudge(shown.id, side, end)
  const moves: MenuItem[] = grips === 'none' ? [] : [
    ...(grips === 'all' ? [{ label: t('ui.lanesEarlier', { by }), icon: 'arrow-left', run: go(-1) }, { label: t('ui.lanesLater', { by }), icon: 'arrow-right', run: go(1) }] as MenuItem[] : []),
    ...(moving.resizable(shown) ? [{ label: t('ui.lanesEndsEarlier', { by }), icon: 'minus', run: go(-1, true) }, { label: t('ui.lanesEndsLater', { by }), icon: 'plus', run: go(1, true) }] as MenuItem[] : []),
  ]
  if (editable(shown)) moves.push({ label: t(grips === 'none' ? 'ui.lanesSetLinks' : ties.can() ? 'ui.lanesSetBoth' : 'ui.lanesSetDates'), icon: grips === 'none' ? 'link' : 'calendar', keys: 'd', run: () => { datedId.value = shown.id } })
  const own = props.actions?.(shown.item, row) ?? []
  // A menu with nothing in it but what a press does already is none.
  if (own.length + moves.length === 0) return []
  const more = [...(opens ? [{ label: t('ui.lanesOpen'), icon: 'maximize', run: () => emit('open', shown.item, row) }] as MenuItem[] : []), ...own]
  return moves.length > 0 && more.length > 0 ? [...more, { label: '-' }, ...moves] : [...more, ...moves]
}
/** How many bars have a name: an order goes through five places, and each of its menus says which one it is. */
const named = computed(() => {
  const found = new Map<string, number>()
  for (const { item } of items.value.values()) found.set(item.label, (found.get(item.label) ?? 0) + 1)
  return found
})
/** What these moves would overload from that moment on, more than it is: "Test and pack, Jan 11: 10 of 8 h". Whoever saves by a dialog reads all of it. */
function strains(shifts: readonly Shift[], from = -Infinity): string[] {
  const after = new Map(items.value)
  for (const { id, ...spot } of shifts) if (after.has(id)) after.set(id, { ...after.get(id)!, ...spot })
  const texts = shifts.flatMap(({ row: id, start, end }) => {
    const row = rowOf.value.get(id)
    if (row?.capacity === undefined || end <= from) return []
    const there = axisOf({ scale: props.scale, from: Math.max(start, from), to: end, calendar: calendar.value, compact: props.workedOnly })
    const loads = (all: ReadonlyMap<string, Shown>) => loadsIn([...all.values()].filter((item) => item.row === id), (each) => items.value.get(each)?.item.load ?? 0, there, calendar.value)
    const before = new Map(loads(items.value).map(({ unit, load }) => [unit, load]))
    return loads(after).filter(({ unit, load }) => load > row.capacity! && load > (before.get(unit) ?? 0))
      .map(({ unit, load }) => `${row.label}, ${words.short(there.timeAt(unit), props.scale !== 'hours')}: ${loadText(load, row.capacity)}`)
  })
  return [...new Set(texts)]
}
/** Within the time that is shown the sums say it themselves. The card at the pointer has room for three. */
const strained = computed(() => (draft.value ? strains([draft.value, ...draft.value.pushed], axis.value.to).slice(0, 3) : []))
/** The bar of that row whose menu is within reach. */
const menuAt = (line: Line): string | undefined => (!draft.value && !ties.now.value && near.value !== undefined && lineOf.value.get(near.value) === line.row.id && menuOf(items.value.get(near.value)!).length > 0 ? near.value : undefined)
/** The sum somebody pressed; what it is made of is counted while the card is open. */
const summing = shallowRef<{ row: string; at: number; anchor: HTMLElement }>()
const loaded = computed(() => {
  const row = summing.value && rowOf.value.get(summing.value.row)
  if (!summing.value || !row || row.capacity === undefined) return undefined
  const { at, anchor } = summing.value
  const unit = Math.floor(axis.value.at(at))
  const cell = loadsIn(summed(row) ?? inRow.value.get(row.id) ?? [], (id) => items.value.get(id)?.item.load ?? 0, axis.value, calendar.value).find((each) => each.unit === unit)
  return { row, at, anchor, capacity: row.capacity, load: cell?.load ?? 0, items: (cell?.ids ?? []).map((id) => items.value.get(id)!.item) }
})

function openItem(item: LaneItem, row: LaneRow): void {
  hide()
  if (opens) return emit('open', item, rowOf.value.get(items.value.get(item.id)?.row ?? '') ?? row)
  // On a touch screen nothing else shows the card, and Safari does not focus what was pressed: its menu stands at the
  // bar with the focus.
  const bar = elementOf({ row: row.id, item: item.id })
  bar?.focus({ preventScroll: true })
  if (bar) show(item.id)
}
const useRow = useFar(box, () => lines.value.length, () => props.height !== undefined)
provide(lanesKey, {
  useRow, axis, calendar, measure, words, moving, ties, waiting, conflicts, loadText, spareText, menuOf, glide, glides: useGlides(), goTo, fold, near,
  nameOf, itemOf: (id) => items.value.get(id),
  calledFor: (shown) => (named.value.get(shown.item.label)! < 2 ? shown.item.label : [...new Set([shown.item.label, rowOf.value.get(shown.row)?.label ?? '']), words.dates(shown)].join(', ')),
  columns: () => columnsNow.value,
  summed: (row) => summed(row) ?? inRow.value.get(row.id) ?? [],
  valueOf,
  opens: () => opens,
  opensRows: () => opensRows,
  open: openItem,
  openRow: (row) => (opensRows ? emit('openRow', row) : lines.value.find((line) => line.row.id === row.id)?.open === undefined ? undefined : fold(row.id, folded.value.includes(row.id))),
  opensLoads: () => slots.load !== undefined,
  openLoad: (row, at, anchor) => { summing.value = { row: row.id, at, anchor } },
  retry: (row) => emit('retry', row),
})

const showsNow = computed(() => props.now && props.scale !== 'elapsed' && time.value >= axis.value.from && time.value <= axis.value.to)
/** Nothing on it knows an hour, and a day is wide enough to be seen: then today is a column and not a line. */
const byDay = computed(() => props.scale === 'days' && measure.px.value >= 40 && [...items.value.values()].every((item) => item.days)
  // On a Saturday that takes no room no day here is today: a line between Friday and Monday is.
  && dayText(axis.value.timeAt(Math.floor(axis.value.at(time.value)))) === dayText(time.value))
const sight = useSight({ box, axis, measure, zoom, scale: () => props.scale, now: () => (showsNow.value ? time.value : undefined), rtl, leave: hide })
/** What is open beside it is in sight: chosen by a link, or pressed at the edge that what opened then covers. Where it is seen already nothing moves. */
function showSelected(): void {
  const item = props.selected === undefined || draft.value ? undefined : items.value.get(props.selected)
  if (!item) return
  const [start, end, { from, to }] = [axis.value.at(item.start), axis.value.at(item.end), measure.sight.value]
  // With room behind it: what comes after it is looked at next.
  if (start < from || end > to) sight.scrollTo(start, 0.3, true)
}
// After the first scroll to today, which waits for the box as well.
watch([box, () => measure.size.value.box, () => props.selected, () => items.value.get(props.selected ?? '')?.start], () => void nextTick(showSelected), { flush: 'post' })

// ---- Lanes or a table ----

const narrow = ref(false)
let observer: ResizeObserver | undefined
const seen = computed(() => view.value ?? (narrow.value ? 'table' : 'lanes'))
function look(): void {
  const width = root.value?.clientWidth ?? 0
  if (width > 0) narrow.value = width < 640
}
onMounted(() => {
  look()
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  observer = new ResizeObserver(look)
  observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())
/** The button that was pressed goes with its view; the one that leads back has its place. */
function swap(to: 'lanes' | 'table'): void {
  hide()
  view.value = to
  void nextTick(() => root.value?.querySelector<HTMLElement>('[data-lanes-swap]')?.focus())
}
/** Nothing is there yet. What is there stays while it is read again. */
const waits = computed(() => props.loading && items.value.size === 0)
const marks = computed(() => {
  if (props.marked) return new Set(props.marked)
  // The things of one series stand out while one of them is at the pointer.
  const series = near.value === undefined || draft.value ? undefined : items.value.get(near.value)?.item.series
  return series === undefined ? undefined : new Set([...items.value.values()].filter((item) => item.item.series === series).map((item) => item.id))
})
const high = computed(() => props.tall || props.rows.some((row) => row.bars.some((bar) => bar.detail !== undefined)))
const empty = computed(() => !props.loading && !props.error && props.rows.length === 0)
const placeholders: LaneRow[] = Array.from({ length: 6 }, (_, index) => ({ id: `ui-lanes-${index}`, label: '', bars: [] }))
/** Nothing could be read: rows without their bars would say that nothing is planned. */
const drawn = computed(() => (props.error && !props.loading && items.value.size === 0 ? [] : props.loading && lines.value.length === 0 ? linesOf(placeholders, [], () => []) : lines.value))

defineExpose({
  /** Scrolls to now. */
  toNow: sight.toNow,
  /** Scrolls to a bar and gives it the focus. */
  goTo: (id: string) => {
    const row = lineOf.value.get(id)
    if (row === undefined) return
    // The table has no line of its own for what is folded away.
    if (seen.value === 'table' && lines.value.some((line) => line.row.id === row && line.open === false)) fold(row, true)
    goTo({ row, item: id })
  },
})
</script>

<template>
  <section ref="root" class="ui-lanes" :data-view="seen" :data-tall="high || undefined" :data-sums="$slots.load !== undefined || undefined" :data-state="draft ? 'moving' : ties.now.value ? 'tying' : undefined" :aria-busy="loading || undefined">
    <p v-if="error" class="ui-lanes__failed" role="alert"><Icon name="circle-exclamation-point" />{{ error }}<Button size="sm" @click="$emit('retry')">{{ t('ui.retry') }}</Button></p>
    <slot v-if="empty" name="empty"><EmptyState kind="first-use" :title="t('ui.lanesEmpty')" /></slot>
    <LanesTable
      v-else-if="seen === 'table' && drawn.length > 0" :refusal="datedId === undefined ? refusal : undefined" :lines="drawn" :label="label" :heading="heading" :now="time" :narrow="narrow" :selected="selected" :marked="marks" :height="height" :loading="waits" @lanes="swap('lanes')"
    >
      <template v-if="$slots.label" #label="scope"><slot name="label" v-bind="scope" /></template>
    </LanesTable>
    <div
      v-else-if="drawn.length > 0" ref="box" class="ui-lanes__box" :role="tree ? 'treegrid' : 'grid'" :aria-label="label" :aria-rowcount="drawn.length + 1"
      :style="{ '--u': `${measure.px.value}px`, '--units': axis.units, '--_room': `${sight.room()}px`, '--_ends': columnsNow.length, maxBlockSize: height }"
      @keydown="onKeydown" @focusin="onFocusin" @focusout="onFocusout" @pointerover="onOver" @pointerleave="onLeave"
    >
      <i class="ui-lanes__probe" data-lanes-probe aria-hidden="true" />
      <LanesHead :heading="heading" :label="label" :now="time" :show-now="showsNow" :out="sight.canOut.value" :in="sight.canIn.value" :as-table="asTable" :week-numbers="weekNumbers" @now="sight.toNow" @zoom="sight.zoomBy" @table="swap('table')" />
      <div class="ui-lanes__body" role="rowgroup">
        <div class="ui-lanes__back" aria-hidden="true">
          <span v-for="stretch in axis.off" :key="stretch.at" class="ui-lanes__off" :style="{ '--at': stretch.at, '--size': stretch.size }" />
          <span v-for="at in rules" :key="at" class="ui-lanes__rule" :style="{ '--at': at }" />
          <LanesLinks :lines="linesNow" :items="shownNow" :draft="draft" :tie="ties.now.value" :all="links === 'all'" />
        </div>
        <!-- v-memo: a component with a slot is drawn anew at each step of a drag, a hundred times for one row that changed. -->
        <LanesRow
          v-for="(line, index) in drawn" :key="line.row.id" v-memo="[line, drafted.get(line.row.id), drafted.has(line.row.id) && draft, summed(line.row), spans.get(line.row.id), index, tree, waits, stop?.row === line.row.id && stop.item, stop?.row === line.row.id, selected, marks, menuAt(line), slacks.get(line.row.id)?.text, columnsNow, spare?.row === line.row.id && spare, margins.get(line.row.id)?.map(({ from, text }) => `${from} ${text}`).join(), ties.now.value?.id !== undefined && lineOf.get(ties.now.value.id) === line.row.id && ties.now.value.id, moving.closed.value.has(line.row.id), $slots.label]"
          :line="line" :stack="drafted.get(line.row.id)" :summed="summed(line.row)" :span="spans.get(line.row.id)" :index="index" :tree="tree" :loading="waits"
          :draft="drafted.has(line.row.id) ? draft : undefined" :stop="stop?.row === line.row.id ? stop.item ?? '' : undefined" :selected="selected" :marked="marks" :menu="menuAt(line)"
          :spare="spare?.row === line.row.id ? spare : undefined" :margins="margins.get(line.row.id)" :tied="ties.now.value?.id" :closed="moving.closed.value.has(line.row.id)"
        >
          <template v-if="$slots.label" #label="scope"><slot name="label" v-bind="scope" /></template>
        </LanesRow>
        <span v-if="showsNow" class="ui-lanes__now" aria-hidden="true" :data-day="byDay || undefined" :style="{ '--at': byDay ? Math.floor(axis.at(time)) : axis.at(time) }" />
      </div>
    </div>
    <LanesNote
      v-if="seen === 'lanes'" :item="note?.item" :draft="note?.draft" :tie="note?.tie" :spare="spare?.id === note?.item?.id ? spare : undefined" :refusal="note?.refusal" :strained="strained" :anchor="anchor"
      :row-label="note?.draft && note.item && note.draft.row !== items.get(note.draft.id)?.row ? rowOf.get(note.draft.row)?.label : undefined"
    >
      <template v-if="$slots.note" #default="scope"><slot name="note" v-bind="scope" /></template>
    </LanesNote>
    <LanesLoad v-if="loaded" :key="`${loaded.row.id} ${loaded.at}`" :anchor="loaded.anchor" :label="`${loaded.row.label}, ${words.short(loaded.at, scale !== 'hours')}`" @close="summing = undefined">
      <template #default="{ close }">
        <slot name="load" :row="loaded.row" :at="loaded.at" :load="loaded.load" :capacity="loaded.capacity" :items="loaded.items" :close="close" />
      </template>
    </LanesLoad>
    <LanesDates :item="dated" :rows="targets" :heading="heading" :items="items" :refuse="moving.refusedAt" :strains="strains" :save="saveDates" @close="closeDates" />
    <moving.Words /><moving.EndWords /><ties.Words />
  </section>
</template>

<style scoped src="./Lanes.css"></style>
