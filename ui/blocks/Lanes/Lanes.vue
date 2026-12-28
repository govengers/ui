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
import { useChanged } from '../../changed'
import { formatNumber } from '../../format'
import { useNow } from '../../now'
import { claim, focusVisible, release, tooltipDelay } from '../../Tooltip/tooltip'
import { axisOf, unitWidth, type LaneScale } from './axis'
import { lanesKey } from './context'
import LanesDates from './LanesDates.vue'
import LanesHead from './LanesHead.vue'
import LanesLinks from './LanesLinks.vue'
import LanesLoad from './LanesLoad.vue'
import LanesNote from './LanesNote.vue'
import LanesRow from './LanesRow.vue'
import LanesTable from './LanesTable.vue'
import { linesOf, placed, rangeOf, stepTo, within, type LaneColumn, type LaneItem, type LaneMove, type LaneRow, type Line, type Place, type Shown } from './lanes'
import { useMeasure } from './measure'
import { useMoving } from './moving'
import { conflictsIn, stepOf, type Load, type Shift } from './rules'
import { calendarOf, momentOf, type LaneTime, type Working } from './time'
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
  /** Saves a move; a promise is waited for, a rejection puts everything back. Without it nothing moves. */
  move?: ((move: LaneMove) => unknown) | undefined
  /** Why this may not be, in a sentence for the person; undefined when it may. */
  refuse?: ((move: LaneMove) => string | undefined) | undefined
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
  loading?: boolean | undefined
  error?: string | undefined
}>(), { scale: 'days', links: 'near', resize: true, now: true })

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

const sent = shallowRef<ReadonlyMap<string, Shift>>(new Map())
const items = computed(() => {
  const found = new Map<string, Shown>()
  for (const row of props.rows) for (const bar of row.bars) {
    const item = placed(bar, row.id, time.value)
    found.set(item.id, { ...item, ...sent.value.get(item.id) })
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
  const all = rangeOf([...items.value.values()], time.value, run ? 0 : undefined)
  const last = run ? all.to + (all.to - all.from) * 0.05 : all.to
  return { from: props.from === undefined ? all.from : momentOf(props.from), to: props.to === undefined ? last : momentOf(props.to, true) }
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
const conflicts = computed(() => new Map(conflictsIn(items.value, calendar.value).map((each) => [each.id, each])))

const measure = useMeasure(box, () => axis.value, () => zoom.value)
const words = useLaneWords(() => axis.value, () => calendar.value, () => props.working !== undefined)
const { t, locale } = words
function nameOf(id: string, beside?: string): string {
  const found = items.value.get(id)
  const other = beside === undefined || beside === id ? undefined : items.value.get(beside)
  return found && found.item.label === other?.item.label ? rowOf.value.get(found.row)?.label ?? found.item.label : found?.item.label ?? id
}
const rtl = (): boolean => box.value !== null && getComputedStyle(box.value).direction === 'rtl'
const loadText = (load: number, capacity?: number): string => props.loadText?.(load, capacity) ?? (capacity === undefined ? formatNumber(load, locale.value) : t('ui.lanesOf', { load: formatNumber(load, locale.value), capacity: formatNumber(capacity, locale.value) }))

// ---- Moving ----

const plane = (): DOMRect => box.value!.querySelector('.ui-lanes__scale')!.getBoundingClientRect()
/** So far above or below the rows still counts, in px. */
const reach = 48
const moving = useMoving({
  sent, words, rtl,
  items: () => items.value, axis: () => axis.value, calendar: () => calendar.value, step: () => props.step,
  move: () => props.move, refuse: () => props.refuse, resize: () => props.resize, across: () => props.across,
  rows: () => lines.value.filter((line) => line.open === undefined).map((line) => line.row.id),
  nameOf, rowLabel: (id) => rowOf.value.get(id)?.label ?? id,
  unitsAt: (x) => { const { left, right } = plane(); return (rtl() ? right - x : x - left) / measure.px.value },
  rowAt: (y) => {
    const all = [...box.value!.querySelectorAll<HTMLElement>('.ui-lanes__row')].filter((row) => !row.hasAttribute('aria-expanded'))
    const [first, last] = [all[0]?.getBoundingClientRect(), all.at(-1)?.getBoundingClientRect()]
    if (!first || !last || y < first.top - reach || y > last.bottom + reach) return undefined
    return (all.find((row) => y < row.getBoundingClientRect().bottom) ?? all.at(-1)!).dataset['laneRow']
  },
})
const { draft, refusal } = moving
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
/** Only the rows something moves in or out of get new bars. */
const drafted = computed(() => {
  const found = new Map<string, Shown[]>()
  if (!draft.value) return found
  for (const { id, row } of [draft.value, ...draft.value.pushed]) for (const line of new Set([lineOf.value.get(id), lines.value.some((each) => each.row.id === row) ? row : lineOf.value.get(id)])) {
    if (line === undefined || found.has(line)) continue
    const own = lines.value.find((each) => each.row.id === line)!.items
    const folds = rowOf.value.get(line) !== undefined && !own.every((item) => item.row === line)
    const moved = [draft.value, ...draft.value.pushed].filter((shift) => shift.row === line && !own.some((item) => item.id === shift.id))
    found.set(line, [...own.map((item) => shownNow.value.get(item.id)!).filter((item) => folds || item.row === line), ...moved.map((shift) => shownNow.value.get(shift.id)!)])
  }
  return found
})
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
const { changed } = useChanged(() => [...items.value.values()].map(({ id, start, end }) => `${id}${start}${end}`).join())
function glide(id: string): number | undefined {
  if (draft.value) {
    if (draft.value.id === id) return draft.value.by === 'keyboard' ? 0 : undefined
    const order = draft.value.pushed.findIndex((shift) => shift.id === id)
    return order < 0 ? undefined : Math.min(order, 4) * 40
  }
  return changed.value || moving.justSettled() ? 0 : undefined
}

// ---- The one tab stop, and the keys ----

const place = ref<Place>()
const stop = computed((): Place | undefined => {
  const line = lines.value.find((each) => each.row.id === place.value?.row) ?? lines.value.find((each) => place.value?.item !== undefined && each.items.some((item) => item.id === place.value!.item)) ?? lines.value[0]
  return line && { row: line.row.id, item: line.items.find((item) => item.id === place.value?.item)?.id }
})
function elementOf({ row, item }: Place): HTMLElement | null {
  return box.value?.querySelector<HTMLElement>(item === undefined ? `[data-lane-row="${CSS.escape(row)}"] [data-lane-title]` : `[data-lane-item="${CSS.escape(item)}"]`) ?? null
}
function goTo(to: Place, how: 'focus' | 'scroll' = 'focus'): void {
  place.value = to
  void nextTick(() => {
    const element = elementOf(to)
    if (how === 'focus') return element?.focus()
    const item = to.item === undefined ? undefined : items.value.get(to.item)
    if (item) scrollTo(axis.value.at(item.start), 0.15, true)
  })
}
function fold(row: string, open: boolean): void {
  folded.value = open ? folded.value.filter((id) => id !== row) : [...folded.value, row]
  place.value = { row }
}
function onFocusin(event: FocusEvent): void {
  const element = event.target as HTMLElement
  const row = element.closest<HTMLElement>('[data-lane-row]')?.dataset['laneRow']
  const item = element.closest<HTMLElement>('[data-lane-item]')?.dataset['laneItem']
  if (row === undefined || !element.matches('[data-lane-item], [data-lane-title]')) return
  place.value = { row, item }
  focused.value = item
  if (item !== undefined && focusVisible(element)) show(item, element)
}
function onFocusout(event: FocusEvent): void {
  const next = event.relatedTarget as HTMLElement | null
  if (next?.closest('.ui-lanes__menu') && box.value?.contains(next)) return
  focused.value = undefined
  hide()
}
function onKeydown(event: KeyboardEvent): void {
  const element = event.target as HTMLElement
  if (event.defaultPrevented || event.altKey || !element.matches('[data-lane-item], [data-lane-title]') || !stop.value) return
  const mod = event.ctrlKey || event.metaKey
  if (!mod && (event.key === '+' || event.key === '-')) {
    event.preventDefault()
    return zoomBy(event.key === '+' ? 1 : -1)
  }
  const item = stop.value.item === undefined ? undefined : items.value.get(stop.value.item)
  if (!mod && event.key.toLowerCase() === 'd' && moving.grips(item) !== 'none') {
    event.preventDefault()
    dated.value = item
    return
  }
  if (event.key === 'Escape') return hide()
  // Shift with an arrow belongs to what is lifted; here it does nothing.
  if (event.shiftKey || (mod && event.key !== 'Home' && event.key !== 'End')) return
  const key = rtl() ? { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[event.key] ?? event.key : event.key
  const next = stepTo(lines.value, stop.value, key, mod)
  if (!next) return
  event.preventDefault()
  if ('to' in next) goTo(next.to)
  else fold(next.fold, next.open)
}

// ---- The card, and the menu of the bar at the pointer ----

const pointed = ref<string>()
const focused = ref<string>()
const noted = shallowRef<{ id: string; anchor: Element; x?: number | undefined }>()
/** Bars whose menu is within reach: the one at the pointer, else the one with the focus. */
const near = computed(() => draft.value?.id ?? pointed.value ?? focused.value)
let delay: ReturnType<typeof setTimeout> | undefined
function show(id: string, anchor: Element, x?: number): void {
  noted.value = { id, anchor, x }
  claim(hide)
}
function hide(): void {
  clearTimeout(delay)
  delay = undefined
  noted.value = undefined
  release(hide)
}
const menuOpen = (): boolean => !!box.value?.querySelector('.ui-lanes__menu [aria-expanded="true"]')
function onOver(event: PointerEvent): void {
  if (event.pointerType === 'touch' || draft.value || menuOpen()) return
  const element = event.target as Element
  if (element.closest('.ui-lanes__menu')) return hide()
  const bar = element.closest<HTMLElement>('[data-lane-item]')
  const id = bar?.dataset['laneItem']
  // Between a bar and its menu there is a gap; the row keeps the bar.
  if (id === undefined && element.closest<HTMLElement>('[data-lane-row]')?.dataset['laneRow'] === lineOf.value.get(pointed.value ?? '')) return hide()
  if (id === pointed.value && noted.value) return
  pointed.value = id
  const shown = noted.value !== undefined
  hide()
  if (bar && id !== undefined) delay = setTimeout(() => show(id, bar, event.clientX), shown ? 0 : tooltipDelay)
}
function onLeave(): void {
  if (menuOpen()) return
  pointed.value = undefined
  hide()
}
const note = computed(() => {
  if (draft.value) return { item: shownNow.value.get(draft.value.id), draft: draft.value }
  if (refusal.value) return { item: items.value.get(refusal.value.id), refusal: refusal.value.text }
  return noted.value && !menuOpen() ? { item: items.value.get(noted.value.id) } : undefined
})
/** Over the bar, where the pointer is; a bar longer than the screen would put it out of sight. */
function anchorOf() {
  const id = draft.value?.id ?? refusal.value?.id ?? noted.value?.id
  const bar = id === undefined ? null : elementOf({ row: '', item: id })
  const frame = box.value?.getBoundingClientRect()
  if (!bar || !frame) return null
  const rect = bar.getBoundingClientRect()
  const name = measure.size.value.name
  const [left, right] = rtl() ? [frame.left + measure.size.value.ends, frame.right - name] : [frame.left + name, frame.right - measure.size.value.ends]
  const from = Math.min(Math.max(rect.left, left), Math.max(left, right - 24))
  return { left: noted.value?.x === undefined || draft.value || refusal.value ? from : noted.value.x, top: rect.top, width: Math.max(1, Math.min(rect.right, right) - from), height: rect.height }
}
/** The reason stays until the person does something else. */
const clearRefusal = (): void => { refusal.value = undefined }
watch(refusal, (now, _, cleanup) => {
  if (!now) return
  const listen = setTimeout(() => window.addEventListener('pointerdown', clearRefusal, { capture: true, once: true }), 0)
  window.addEventListener('keydown', clearRefusal, { capture: true, once: true })
  cleanup(() => { clearTimeout(listen); window.removeEventListener('pointerdown', clearRefusal, true); window.removeEventListener('keydown', clearRefusal, true) })
})

const dated = shallowRef<Shown>()
const targets = computed(() => (props.across && moving.grips(dated.value) === 'all' ? lines.value.filter((line) => line.open === undefined).map((line) => ({ value: line.row.id, label: line.row.label })) : []))
function refuseAt(id: string, spot: { row: string; start: number; end: number }): string | undefined {
  return props.refuse?.(moving.consequence(id, spot, false).move)
}
function menuOf(shown: Shown): MenuItem[] {
  const row = rowOf.value.get(shown.row)!
  const grips = moving.grips(shown)
  const minutes = stepOf(axis.value, props.step)
  const [size, unit] = minutes % 10_080 === 0 && minutes > 0 ? [minutes / 10_080, 'week'] : minutes % 1440 === 0 ? [minutes / 1440, 'day'] : [minutes, 'minute']
  const by = new Intl.NumberFormat(locale.value, { style: 'unit', unit: unit!, unitDisplay: 'long' }).format(size as number)
  const go = (key: 'ArrowLeft' | 'ArrowRight', end = false) => (): void => {
    const to = moving.nextTo(shown.id, key, end)
    if (to) moving.move(shown.id, to)
  }
  const moves: MenuItem[] = grips === 'none' ? [] : [
    ...(grips === 'all' ? [{ label: t('ui.lanesEarlier', { by }), icon: 'arrow-left', run: go('ArrowLeft') }, { label: t('ui.lanesLater', { by }), icon: 'arrow-right', run: go('ArrowRight') }] as MenuItem[] : []),
    ...(moving.resizable(shown) ? [{ label: t('ui.lanesEndsEarlier', { by }), icon: 'minus', run: go('ArrowLeft', true) }, { label: t('ui.lanesEndsLater', { by }), icon: 'plus', run: go('ArrowRight', true) }] as MenuItem[] : []),
    { label: t('ui.lanesSetDates'), icon: 'calendar', run: () => { dated.value = shown } },
  ]
  const own = props.actions?.(shown.item, row) ?? []
  // A menu with nothing in it but what a press does already is none.
  if (own.length + moves.length === 0) return []
  const more = [...(opens ? [{ label: t('ui.lanesOpen'), icon: 'maximize', run: () => emit('open', shown.item, row) }] as MenuItem[] : []), ...own]
  return moves.length > 0 && more.length > 0 ? [...more, { label: '-' }, ...moves] : [...more, ...moves]
}
/** The bar of that row whose menu is within reach. */
const menuAt = (line: Line): string | undefined => (!draft.value && near.value !== undefined && lineOf.value.get(near.value) === line.row.id && menuOf(items.value.get(near.value)!).length > 0 ? near.value : undefined)
const loaded = shallowRef<{ row: LaneRow; load: Load; anchor: HTMLElement }>()

function openItem(item: LaneItem, row: LaneRow): void {
  hide()
  if (opens) return emit('open', item, rowOf.value.get(items.value.get(item.id)?.row ?? '') ?? row)
  // On a touch screen nothing else shows the card.
  const bar = elementOf({ row: row.id, item: item.id })
  if (bar) show(item.id, bar)
}
provide(lanesKey, {
  axis, calendar, measure, words, moving, waiting, conflicts, loadText, menuOf, glide, goTo, fold, near, box,
  nameOf, itemOf: (id) => items.value.get(id),
  columns: () => props.columns ?? [],
  opens: () => opens,
  opensRows: () => opensRows,
  open: openItem,
  openRow: (row) => (opensRows ? emit('openRow', row) : lines.value.find((line) => line.row.id === row.id)?.open === undefined ? undefined : fold(row.id, folded.value.includes(row.id))),
  opensLoads: () => slots.load !== undefined,
  openLoad: (row, load, anchor) => { loaded.value = { row, load, anchor } },
  retry: (row) => emit('retry', row),
})

// ---- Scrolling and zoom: the same moment stays where it is ----

const roomFor = (): number => Math.max(0, measure.size.value.box - measure.size.value.name - measure.size.value.ends)
function scrollTo(units: number, share: number, smooth = false): void {
  const left = Math.max(0, units * measure.px.value - roomFor() * share)
  const glides = smooth && Number(box.value && getComputedStyle(box.value).getPropertyValue('--ui-motion')) !== 0
  box.value?.scrollTo?.({ left: rtl() ? -left : left, behavior: glides ? 'smooth' : 'instant' })
}
/** Px from the start of the time to the moment that is held; the middle, or the pointer. */
let held: number | undefined
/** How far it was scrolled before the page changed: asked afterwards, a narrower time has already cut it. */
let stood = 0
watch([axis, measure.px], () => { stood = Math.abs(box.value?.scrollLeft ?? 0) })
watch([axis, measure.px], ([, now], [before, last]) => {
  if (!box.value || (axis.value === before && now === last)) return
  const share = held ?? roomFor() / 2
  const moment = before.timeAt((stood + share) / last)
  held = undefined
  scrollTo(axis.value.at(moment), roomFor() === 0 ? 0 : share / roomFor())
  measure.look()
}, { flush: 'post' })
function zoomBy(by: number): void {
  hide()
  zoom.value = Math.min(most, Math.max(whole.value, seenZoom.value * 1.5 ** by))
}
const most = 64
/** The zoom at which all of it is in sight; there is nothing beyond it. */
const whole = computed(() => (props.scale === 'elapsed' ? 1 : roomFor() / axis.value.units / unitWidth[props.scale]))
/** What is seen: a short range is stretched over the width, and the first press must show. */
const seenZoom = computed(() => (props.scale === 'elapsed' ? Math.max(1, zoom.value) : measure.px.value / unitWidth[props.scale]))
function onWheel(event: WheelEvent): void {
  if (!event.ctrlKey || !box.value) return
  event.preventDefault()
  const { left, right } = box.value.getBoundingClientRect()
  held = Math.max(0, (rtl() ? right - event.clientX : event.clientX - left) - measure.size.value.name)
  zoomBy(-Math.sign(event.deltaY) * Math.min(1, Math.abs(event.deltaY) / 40))
}
const showsNow = computed(() => props.now && props.scale !== 'elapsed' && time.value >= axis.value.from && time.value <= axis.value.to)
const toNow = (): void => scrollTo(axis.value.at(time.value), 0.3, true)

// ---- Lanes or a table ----

const narrow = ref(false)
let observer: ResizeObserver | undefined
const seen = computed(() => view.value ?? (narrow.value ? 'table' : 'lanes'))
function look(): void {
  const width = root.value?.clientWidth ?? 0
  if (width > 0) narrow.value = width < 640
}
/** Where one begins: today a little in, or the first bar. */
function begin(): void {
  if (showsNow.value) scrollTo(axis.value.at(time.value), 0.3)
}
watch(box, (now, before) => {
  before?.removeEventListener('wheel', onWheel)
  now?.addEventListener('wheel', onWheel, { passive: false })
  if (now) void nextTick(begin)
}, { flush: 'post' })
onMounted(() => {
  look()
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  observer = new ResizeObserver(look)
  observer.observe(root.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  hide()
})
const swap = (to: 'lanes' | 'table'): void => { hide(); view.value = to }
const marks = computed(() => {
  if (props.marked) return new Set(props.marked)
  // The things of one series stand out while one of them is at the pointer.
  const series = near.value === undefined || draft.value ? undefined : items.value.get(near.value)?.item.series
  return series === undefined ? undefined : new Set([...items.value.values()].filter((item) => item.item.series === series).map((item) => item.id))
})
const empty = computed(() => !props.loading && !props.error && props.rows.length === 0)
const placeholders: LaneRow[] = Array.from({ length: 6 }, (_, index) => ({ id: `ui-lanes-${index}`, label: '', bars: [] }))
const drawn = computed(() => (props.loading && lines.value.length === 0 ? linesOf(placeholders, [], () => []) : lines.value))

defineExpose({
  /** Scrolls to now. */
  toNow,
  /** Scrolls to a bar and gives it the focus. */
  goTo: (id: string) => { const row = lineOf.value.get(id); if (row !== undefined) goTo({ row, item: id }) },
})
</script>

<template>
  <section ref="root" class="ui-lanes" :data-view="seen" :data-state="draft ? 'moving' : undefined" :aria-busy="loading || undefined">
    <p v-if="error" class="ui-lanes__failed" role="alert"><Icon name="circle-exclamation-point" />{{ error }}<Button size="sm" @click="$emit('retry')">{{ t('ui.retry') }}</Button></p>
    <slot v-if="empty" name="empty"><EmptyState kind="first-use" :title="t('ui.lanesEmpty')" /></slot>
    <LanesTable
      v-else-if="seen === 'table' && !loading" :lines="lines" :label="label" :heading="heading" :now="time" :narrow="narrow" :movable="move !== undefined" :selected="selected" :marked="marks" @lanes="swap('lanes')"
    />
    <div
      v-else-if="drawn.length > 0" ref="box" class="ui-lanes__box" :role="tree ? 'treegrid' : 'grid'" :aria-label="label" :aria-rowcount="drawn.length + 1"
      :style="{ '--u': `${measure.px.value}px`, '--units': axis.units, '--_room': `${roomFor()}px`, '--_ends': columns?.length ?? 0, maxBlockSize: height }"
      @keydown="onKeydown" @focusin="onFocusin" @focusout="onFocusout" @pointerover="onOver" @pointerleave="onLeave"
    >
      <i class="ui-lanes__probe" data-lanes-probe aria-hidden="true" />
      <LanesHead :heading="heading" :label="label" :now="time" :show-now="showsNow" :out="seenZoom > whole * 1.001" :in="seenZoom < most" @now="toNow" @zoom="zoomBy" @table="swap('table')" />
      <div class="ui-lanes__body" role="rowgroup">
        <div class="ui-lanes__back" aria-hidden="true">
          <span v-for="stretch in axis.off" :key="stretch.at" class="ui-lanes__off" :style="{ '--at': stretch.at, '--size': stretch.size }" />
          <LanesLinks :lines="lines" :items="shownNow" :draft="draft" :all="links === 'all'" />
        </div>
        <!-- v-memo: a component with a slot is drawn anew at each step of a drag, a hundred times for one row that changed. -->
        <LanesRow
          v-for="(line, index) in drawn" :key="line.row.id" v-memo="[line, drafted.get(line.row.id), drafted.has(line.row.id) && draft, summed(line.row), spans.get(line.row.id), index, tree, loading, stop?.row === line.row.id && stop.item, stop?.row === line.row.id, selected, marks, menuAt(line), $slots.label]"
          :line="line" :items="drafted.get(line.row.id) ?? line.items" :summed="summed(line.row)" :span="spans.get(line.row.id)" :index="index" :tree="tree" :loading="loading"
          :draft="drafted.has(line.row.id) ? draft : undefined" :stop="stop?.row === line.row.id ? stop.item ?? '' : undefined" :selected="selected" :marked="marks" :menu="menuAt(line)"
        >
          <template v-if="$slots.label" #label="scope"><slot name="label" v-bind="scope" /></template>
        </LanesRow>
        <span v-if="showsNow" class="ui-lanes__now" aria-hidden="true" :style="{ '--at': axis.at(time) }" />
      </div>
    </div>
    <LanesNote
      :item="note?.item" :draft="note?.draft" :refusal="note?.refusal" :anchor="anchorOf"
      :row-label="note?.draft && note.item && note.draft.row !== items.get(note.draft.id)?.row ? rowOf.get(note.draft.row)?.label : undefined"
    >
      <template v-if="$slots.note" #default="scope"><slot name="note" v-bind="scope" /></template>
    </LanesNote>
    <LanesLoad v-if="loaded" :anchor="loaded.anchor" :label="`${loaded.row.label}, ${words.short(axis.timeAt(loaded.load.unit), scale !== 'hours')}`" @close="loaded = undefined">
      <template #default="{ close }">
        <slot name="load" :row="loaded.row" :at="axis.timeAt(loaded.load.unit)" :load="loaded.load.load" :capacity="loaded.row.capacity!" :items="loaded.load.ids.map((id) => items.get(id)!.item)" :close="close" />
      </template>
    </LanesLoad>
    <LanesDates :item="dated" :rows="targets" :refuse="refuseAt" @close="dated = undefined" @move="moving.move" />
    <moving.Words /><moving.EndWords />
  </section>
</template>

<style scoped src="./Lanes.css"></style>
