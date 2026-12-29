<script setup lang="ts">
// LoadGrid: who has how much to do when. Rows by periods, each cell a sum and a strip to one scale: a thing is
// as long as the time it takes, a line says what fits, and what goes beyond it is seen and said. What stands
// where is counted in load.ts, moving.ts is the hand, card.ts the card; this file puts them together: the
// table, one period at a time on a phone, the one tab stop and the keys.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { useDragKeys } from '../../drag'
import { formatNumber } from '../../format'
import { errorText } from '../../submit'
import { useCard } from './card'
import { loadKey } from './context'
import LoadCard from './LoadCard.vue'
import LoadCell from './LoadCell.vue'
import LoadList from './LoadList.vue'
import LoadPiece from './LoadPiece.vue'
import LoadPlan from './LoadPlan.vue'
import { capacityOf, cellKey, cellsOf, due, placeOf, reachOf, roomWith, samePlace, stopsOf, sumOf, unplanned, walk, type LoadItem, type LoadMove, type LoadPeriod, type LoadPlace, type LoadRow } from './load'
import { outside, useMoving } from './moving'

const props = defineProps<{
  rows: readonly LoadRow[]
  periods: readonly LoadPeriod[]
  items: readonly LoadItem[]
  /** What it is, for a screen reader: "Work of the team". */
  label: string
  /** What the rows are: "Person", "Machine". */
  heading?: string | undefined
  /** Behind an amount: "d", "h". */
  unit?: string | undefined
  /** An amount as text; default the figures of the language. */
  format?: ((amount: number) => string) | undefined
  /** Saves a move; a promise is waited for, a rejection puts it back. Without it nothing moves. */
  move?: ((move: LoadMove) => unknown) | undefined
  /** Why this may not be, in a sentence for the person; undefined when it may. */
  refuse?: ((move: LoadMove) => string | undefined) | undefined
  /** What is not planned yet stands under the rows, and things can be put back there. */
  tray?: boolean | undefined
  /** Moves somebody or something proposes: drawn, not made. */
  suggested?: readonly LoadMove[] | undefined
  /** The id of the thing that is open beside it. */
  selected?: string | undefined
  /** Only these things stand out. */
  marked?: readonly string[] | undefined
  /** A CSS length: the rows scroll in it, the head and what is not planned stay in sight. */
  height?: string | undefined
  loading?: boolean | undefined
  error?: string | undefined
}>()
/** On a phone: the key of the one period that is seen. */
const period = defineModel<string | undefined>('period')
const emit = defineEmits<{
  open: [item: LoadItem]
  openRow: [row: LoadRow]
  /** While something is in the hand, what would happen; undefined when it is put down. */
  preview: [move: LoadMove | undefined]
  /** A row's id, or none for all of it. */
  retry: [row?: string]
}>()
const slots = defineSlots<{
  /** The name of a row: a person with a picture. */
  label?: (props: { row: LoadRow }) => unknown
  /** More on the card of a thing. */
  note?: (props: { item: LoadItem }) => unknown
  empty?: () => unknown
}>()

const { t, locale } = useI18n()
useDragKeys(() => props.label, () => props.move !== undefined, () => [...(props.move ? [{ keys: 'p' as const, label: t('ui.loadPlanKey') }] : []), { keys: 'l', label: t('ui.loadListKey') }])
const root = ref<HTMLElement | null>(null)
const listens = (name: string): boolean => getCurrentInstance()?.vnode.props?.[name] !== undefined
const opens = listens('onOpen')
const opensRows = listens('onOpenRow')
const rtl = (): boolean => root.value !== null && getComputedStyle(root.value).direction === 'rtl'
const say = (amount: number, unit = false): string => {
  const text = props.format?.(amount) ?? formatNumber(amount, locale.value)
  return unit && props.unit ? `${text}\u00a0${props.unit}` : text
}

// ---- What stands where ----

const groups = computed(() => {
  const found = new Map<string | undefined, LoadRow[]>()
  for (const row of props.rows) found.set(row.group, [...(found.get(row.group) ?? []), row])
  return [...found].map(([name, rows]) => ({ name, rows }))
})
const ordered = computed(() => groups.value.flatMap(({ rows }) => rows))
const moving = useMoving({
  items: () => props.items, rows: () => ordered.value, periods: () => props.periods, tray: () => props.tray === true, cells: () => base.value,
  move: () => props.move, refuse: () => props.refuse, placeAt, rtl, narrow: () => narrow.value, say, t,
})
const { items, itemOf, arrived, draft, refused, refusal, lifted, movable, moveTo } = moving
watch(draft, (now) => emit('preview', now))
/** What is not made yet: what is in the hand, else what is proposed and may be. */
const moves = computed(() => (draft.value ? (samePlace(draft.value.from, draft.value.to) ? [] : [draft.value]) : due(props.suggested ?? [], itemOf.value).filter((move) => moving.reasonFor(move.id, move.to) === undefined)))
const base = computed(() => cellsOf({ rows: props.rows, periods: props.periods, items: items.value, arrived: arrived.value }))
/** Only the cells a move takes from or puts into are new ones: a step of a drag draws two, not all. */
const cells = computed(() => {
  if (moves.value.length === 0) return base.value
  const moved = cellsOf({ rows: props.rows, periods: props.periods, items: items.value, moves: moves.value, arrived: arrived.value })
  const now = new Map(base.value)
  for (const { from, to } of moves.value) for (const place of [from, to]) {
    const key = place && cellKey(place.row, place.period)
    if (key && moved.has(key)) now.set(key, moved.get(key)!)
  }
  return now
})
/**
 * How much a strip holds. It only grows while the same rows and periods are shown: the scale for all would change with
 * one thing that moved, and thirty strips would grow where one got shorter.
 */
let shown = ''
let most = 0
const reach = computed(() => {
  const now = [...props.rows, ...props.periods.map(({ key }) => ({ id: key }))].map(({ id }) => id).join(' ')
  if (now !== shown) most = 0
  shown = now
  return most = Math.max(most, reachOf(base.value.values()))
})
/** What stands under the rows, and what the pointer took from there: its button has to stay where it is. */
const loose = computed(() => (props.tray ? unplanned(items.value, moves.value) : []))
const byPointer = computed(() => lifted.value?.by === 'pointer')
const inTray = computed(() => items.value.filter((item) => loose.value.includes(item) || (byPointer.value && props.tray && draft.value?.id === item.id && draft.value.from === null)))
/** What everybody has in a period, and who of them has too much and how much: others may still have room. */
const totals = computed(() => {
  // Of a row that could not be read nobody knows what it has: the sum is one without it, and says so.
  // What may not be changes no sum of a period.
  const read = [...(refused.value === undefined ? cells : base).value.values()].filter((cell) => props.rows.find((row) => row.id === cell.row)?.error === undefined)
  const missing = props.rows.filter((row) => row.error !== undefined).map((row) => row.label)
  const without = missing.length === 0 ? '' : t('ui.loadWithout', { rows: new Intl.ListFormat(locale.value).format(missing) })
  return new Map(props.periods.map(({ key }) => {
    const { load, capacity } = sumOf(read, (cell) => cell.period === key)
    const much = read.filter((cell) => cell.period === key && cell.load - cell.capacity > 0.0005)
    const over = Math.round(much.reduce((sum, cell) => sum + cell.load - cell.capacity, 0) * 1000) / 1000
    return [key, { sum: t('ui.amountOf', { value: say(load), limit: say(capacity, true) }), without, over: much.length > 0 ? t('ui.loadRowsOver', { n: much.length, sum: say(over, true) }) : '' }] as const
  }))
})

// ---- One period at a time where there is no room for more ----

const narrow = ref(false)
/** The columns are so wide that the sum has room beside its strip: a row is one line, and more of them are seen. */
const roomy = ref(false)
/** About how long a strip is, in px: what of the room behind a short thing its number takes. */
const strip = ref(0)
let observer: ResizeObserver | undefined
function look(): void {
  const width = root.value?.clientWidth ?? 0
  if (width === 0) return
  // As the queries in the stylesheets: larger letters need more room.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  narrow.value = width < 40 * rem
  const column = Math.max(9 * rem, (width - 13 * rem) / props.periods.length)
  roomy.value = !narrow.value && column >= 16 * rem
  strip.value = (narrow.value ? width : column) - (roomy.value ? 7 * rem : 1.5 * rem)
}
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
const at = computed(() => Math.max(0, props.periods.findIndex((each) => (period.value === undefined ? each.now : each.key === period.value))))
const seen = computed(() => (narrow.value ? props.periods.slice(at.value, at.value + 1) : props.periods))
const wayTo = (by: 1 | -1): string => [t(by < 0 ? 'ui.previous' : 'ui.next'), props.periods[at.value + by]?.label].filter(Boolean).join(': ')
const turn = (by: 1 | -1): void => { hide(); period.value = props.periods[at.value + by]?.key }
// With one period in sight it goes along with what the keys move, and back when that was put back.
watch(lifted, (now, last) => {
  const item = last && !now ? itemOf.value.get(last.id) : undefined
  if (narrow.value && last?.by === 'keyboard' && item) show(placeOf(item)?.period)
})
watch(() => (lifted.value?.by === 'keyboard' ? draft.value?.to?.period : undefined), show)
// What was refused is back where it was, however late the answer: there stands the reason, too.
watch(refusal, (now) => { const item = now && itemOf.value.get(now.id); if (item) show(placeOf(item)?.period) }, { flush: 'sync' })
/** Its rows went meanwhile, to those of another team: then the reason stands over the grid. */
const lost = computed(() => (refusal.value && !itemOf.value.has(refusal.value.id) ? `${refusal.value.name}: ${refusal.value.text}` : ''))
function show(key: string | undefined): void {
  if (narrow.value && key !== undefined && key !== seen.value[0]?.key) period.value = key
}

/** What a finger can take, in px. */
const touchable = (): number => 2.75 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
/** So far above or below the rows still counts, in px. */
const near = 48
function placeAt(x: number, y: number): LoadPlace | undefined {
  const box = root.value
  if (!box) return undefined
  const { left, right } = box.getBoundingClientRect()
  if (right > left && (x < left - near || x > right + near)) return undefined
  const under = box.querySelector('[data-load-tray]')?.getBoundingClientRect()
  if (under && y >= under.top && y <= under.bottom + near) return outside
  const rows = [...box.querySelectorAll<HTMLElement>('tr[data-load-row]')].map((row) => ({ id: row.dataset['loadRow']!, box: row.getBoundingClientRect() }))
  const [first, last] = [rows[0], rows.at(-1)]
  if (!first || !last || y < first.box.top - near || y > last.box.bottom + near) return undefined
  const row = rows.find((each) => y < each.box.bottom) ?? last
  if (seen.value.length === 1) return { row: row.id, period: seen.value[0]!.key }
  const columns = [...box.querySelectorAll<HTMLElement>(`tr[data-load-row="${CSS.escape(row.id)}"] > [data-load-period]`)].map((cell) => ({ key: cell.dataset['loadPeriod']!, box: cell.getBoundingClientRect() }))
  // Over the names it is the period that stands nearest.
  const next = columns.map(({ key, box: { left, right } }) => ({ key, away: Math.max(left - x, x - right, 0) })).sort((left, right) => left.away - right.away)[0]
  return next && { row: row.id, period: next.key }
}

// ---- The one tab stop, and the keys ----

const focused = ref<string>()
const stops = computed(() => stopsOf(ordered.value, seen.value, cells.value, loose.value))
const stop = computed(() => {
  const all = stops.value.flatMap((each) => each.items)
  return all.find((item) => item.id === focused.value)?.id ?? all[0]?.id
})
const elementOf = (id: string): HTMLElement | null => root.value?.querySelector<HTMLElement>(`button[data-load-item="${CSS.escape(id)}"]`) ?? null
function onFocusin(event: FocusEvent): void {
  const element = event.target as HTMLElement
  const id = element.dataset['loadItem']
  if (id === undefined) return
  focused.value = id
  onFocus(id, element)
}
function onKeydown(event: KeyboardEvent): void {
  const id = (event.target as HTMLElement).dataset['loadItem']
  if (id === undefined || event.defaultPrevented || event.altKey) return
  const item = itemOf.value.get(id)
  if (event.key === 'Escape') return hide()
  const mod = event.ctrlKey || event.metaKey
  // The cell it is drawn in: what is proposed elsewhere is drawn there.
  const cell = (event.target as Element).closest('td')
  const sum = cell?.querySelector<HTMLElement>('button.ui-load__figures')
  if (!mod && event.key.toLowerCase() === 'l' && sum) {
    event.preventDefault()
    hide()
    return void (listing.value = { row: cell!.dataset['loadRow']!, period: cell!.dataset['loadPeriod']!, anchor: sum })
  }
  if (!mod && event.key.toLowerCase() === 'p' && item && movable(item)) {
    event.preventDefault()
    hide()
    planning.value = id
    return
  }
  const key = rtl() ? { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[event.key] ?? event.key : event.key
  if (!/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(key)) return
  event.preventDefault()
  const next = walk(stops.value, id, key, mod)
  if (next !== undefined) elementOf(next)?.focus()
}

// ---- The card at a thing ----

const { card, pressed, hide, onOver, onFocus } = useCard({ draft, refused, refusal })
/** By its id: what the dialog is about may change, or go, while it is open. */
const planning = ref<string>()
const planned = computed(() => { const item = planning.value === undefined ? undefined : itemOf.value.get(planning.value); return item && movable(item) ? item : undefined })
/** The cell whose sum was pressed: all that stands in it by name. */
const listing = shallowRef<{ row: string; period: string; anchor: HTMLElement }>()
const listed = computed(() => {
  const cell = listing.value && cells.value.get(cellKey(listing.value.row, listing.value.period))
  if (!listing.value || !cell || cell.parts.length === 0) return undefined
  const over = Math.round((cell.load - cell.capacity) * 1000) / 1000
  return { cell, anchor: listing.value.anchor, title: moving.nameOf(cell), line: t('ui.amountOf', { value: say(cell.load), limit: say(cell.capacity, true) }), over: over > 0 ? t('ui.amountOver', { n: say(over, true) }) : undefined }
})
function press(item: LoadItem, event?: MouseEvent): void {
  hide()
  // Under a finger the short ones lie too close together: it gets all that stand there, by name.
  const cell = event instanceof PointerEvent && event.pointerType === 'touch' ? (event.currentTarget as Element).closest('td') : null
  const sum = cell?.querySelector<HTMLElement>('button.ui-load__figures')
  if (sum && (event!.currentTarget as Element).clientWidth < touchable()) {
    pressed.value = undefined
    return void (listing.value = { row: cell!.dataset['loadRow']!, period: cell!.dataset['loadPeriod']!, anchor: sum })
  }
  // Nothing to choose from: the press opens it.
  if (opens && !movable(item)) return emit('open', item)
  pressed.value = pressed.value === item.id ? undefined : item.id
}
/** What stands under the rows says that it is not planned; there `placeText` is the word for it. */
const stateText = (item: LoadItem): string | undefined => (placeOf(item) === null && !item.fixed && (item.state ?? 'planned') === 'planned' ? undefined : { planned: item.fixed ? t('ui.lanesFixed') : t('ui.lanesPlanned'), running: t('ui.running'), done: t('ui.lanesDone') }[item.state ?? 'planned'])
/** While its dialog is open that says why it did not go. */
const cardItem = computed(() => (card.value && planning.value === undefined ? itemOf.value.get(card.value.id) : undefined))
/** "Panel saw, Tuesday, proposed for Panel saw, Thursday": it is drawn there, and stands here. */
function proposedText(item: LoadItem): string | undefined {
  const move = draft.value ? undefined : moves.value.find((each) => each.id === item.id)
  return move && t('ui.loadProposed', { place: move.to ? moving.nameOf(move.to) : t('ui.loadTray') })
}
/** What nobody has given an amount is not said to take nothing. */
const sayOf = ({ amount }: LoadItem): string => (amount === 0 ? t('ui.loadNoAmount') : say(amount, true))
const placeText = (item: LoadItem): string => { const place = placeOf(item); return place ? moving.nameOf(place) : t('ui.loadTray') }
const cardLine = computed(() => {
  if (draft.value) return draft.value.to === null ? t('ui.loadTray') : moving.nameOf(draft.value.to)
  const item = cardItem.value
  if (!item) return ''
  const proposed = proposedText(item)
  return [sayOf(item), stateText(item), ...(proposed || placeOf(item) === null ? [placeText(item)] : []), proposed].filter(Boolean).join(', ')
})
/** Who has room for all of it in its period, the most first: the answer to what one asks before moving it. */
const roomFor = computed(() => {
  const item = cardItem.value
  if (!item || item.amount === 0 || !movable(item) || proposedText(item) !== undefined) return undefined
  const here = placeOf(item)
  const key = here?.period ?? (props.periods.find((each) => each.now) ?? props.periods[0])?.key
  if (key === undefined) return undefined
  const found = props.rows.flatMap((row) => {
    const cell = base.value.get(cellKey(row.id, key))
    const room = cell && cell.capacity > 0 && row.id !== here?.row ? roomWith(item, cell) : -1
    return room >= 0 && moving.reasonFor(item.id, { row: row.id, period: key }) === undefined ? [{ label: row.label, room }] : []
  }).sort((left, right) => right.room - left.room).map(({ label }) => label)
  const rows = new Intl.ListFormat(locale.value, { type: 'disjunction' }).format(found.length > 3 ? [...found.slice(0, 2), t('ui.andMore', { n: found.length - 2 })] : found)
  return t(found.length > 0 ? 'ui.loadRoomAt' : 'ui.loadRoomNone', { period: props.periods.find((each) => each.key === key)!.label, rows })
})
/** The next period in time, for the one move that needs no choice. */
const onward = computed(() => {
  const place = cardItem.value && proposedText(cardItem.value) === undefined ? placeOf(cardItem.value) : null
  const next = place ? props.periods[props.periods.findIndex((each) => each.key === place.period) + 1] : undefined
  const to = place && next ? { row: place.row, period: next.key } : undefined
  if (!to || moving.reasonFor(cardItem.value!.id, to) !== undefined) return undefined
  // Said before it is pressed: there it would be too much.
  const room = roomWith(cardItem.value!, base.value.get(cellKey(to.row, to.period))!)
  return { label: next!.label, to, ...(room < 0 ? { over: t('ui.amountOver', { n: say(-room, true) }) } : {}) }
})
function anchorOf(): Element | null {
  const id = card.value?.id
  if (id === undefined) return null
  return (byPointer.value ? root.value?.querySelector('[data-way="comes"]') ?? (draft.value?.to === null ? root.value?.querySelector('[data-load-tray]') : null) : null) ?? elementOf(id)
}

const marks = computed(() => (props.marked ? new Set(props.marked) : undefined))
provide(loadKey, {
  reach, say, sayOf, movable, press, stop, lifted, open: pressed, bind: moving.bind, placeName: moving.nameOf, strip,
  list: (row, key, anchor) => { hide(); listing.value = { row, period: key, anchor } },
  sentence: (item) => [item.label, sayOf(item), stateText(item), placeText(item), proposedText(item), item.problem, item.note, typeof item.fixed === 'string' ? item.fixed : undefined].filter(Boolean).join(', '),
  selected: () => props.selected,
  marked: () => marks.value,
})
const { offers } = moving
/** The button that asked for another try goes with the reason; the focus then stands at what came, or at the name. */
const asked = ref<string>()
function retry(row: string): void {
  asked.value = row
  emit('retry', row)
}
watch(() => asked.value !== undefined && props.rows.find((row) => row.id === asked.value)?.error === undefined, async (came) => {
  if (!came) return
  const row = asked.value!
  asked.value = undefined
  await nextTick()
  if (document.activeElement !== document.body) return
  const first = stops.value.find((each) => each.row === row)?.items[0]
  const name = root.value?.querySelector<HTMLElement>(`tr[data-load-row="${CSS.escape(row)}"] > th`)
  if (first) elementOf(first.id)?.focus()
  else if (name) { name.tabIndex = -1; name.focus() }
})
/**
 * From a card or a dialog. Where one period is seen at a time it goes along with the thing. Undefined when it went,
 * else why not.
 */
async function put(id: string, to: LoadPlace | null): Promise<string | undefined> {
  const went = moveTo(id, to)
  show(to?.period)
  if (await went) return undefined
  return refusal.value?.text ?? errorText(undefined, t)
}
/** The dialog says it itself, and stays open with what was chosen. */
async function save(id: string, to: LoadPlace | null): Promise<string | undefined> {
  const reason = await put(id, to)
  refusal.value = undefined
  return reason
}
async function closePlan(): Promise<void> {
  const id = planning.value
  planning.value = undefined
  await nextTick()
  // What had the focus before went with the cell it stood in.
  if (id !== undefined && document.activeElement === document.body) elementOf(id)?.focus()
}
const isTarget = (row: string, key: string): boolean => draft.value?.to?.row === row && draft.value.to.period === key

/** Nothing is there yet. What is there stays while it is read again. */
const waits = computed(() => props.loading === true && !props.error && (props.items.length === 0 || props.rows.length === 0))
const placeholders: LoadRow[] = Array.from({ length: 5 }, (_, index) => ({ id: `ui-load-${index}`, label: '', capacity: 1 }))
/** Nothing could be read: rows without their things would say that everybody is free. */
const drawn = computed(() => (props.error && props.items.length === 0 ? [] : props.loading && props.rows.length === 0 ? [{ name: undefined, rows: placeholders }] : groups.value))
const blank = (row: LoadRow, key: string) => ({ row: row.id, period: key, capacity: capacityOf(row, key), parts: [], goes: [], load: 0, was: 0 })
</script>

<template>
  <section ref="root" class="ui-load" :data-narrow="narrow || undefined" :data-roomy="roomy || undefined" :data-state="byPointer ? 'moving' : lifted ? 'lifted' : undefined" :data-scrolls="height !== undefined || undefined" :style="{ maxBlockSize: height, '--periods': seen.length }" :aria-busy="loading || undefined" @keydown="onKeydown" @focusin="onFocusin" @focusout="hide" @pointerover="onOver" @pointerleave="hide">
    <p v-if="error" class="ui-load__failed" role="alert"><Icon name="circle-exclamation-point" />{{ error }}<Button size="sm" @click="$emit('retry')">{{ t('ui.retry') }}</Button></p>
    <p v-if="lost" class="ui-load__failed" role="alert"><Icon name="circle-exclamation-point" />{{ lost }}<Button size="sm" variant="ghost" :label="t('ui.close')" @click="refusal = undefined"><template #icon><Icon name="x" /></template></Button></p>
    <slot v-if="!loading && !error && rows.length === 0" name="empty"><EmptyState kind="first-use" :title="t('ui.loadEmpty')" /></slot>
    <div v-else-if="drawn.length > 0" class="ui-load__box">
      <table role="grid" :aria-label="label">
        <thead>
          <tr role="row">
            <th scope="col" role="columnheader" class="ui-load__name">{{ heading }}</th>
            <th v-for="each in seen" :key="narrow ? 'one' : each.key" scope="col" role="columnheader" class="ui-load__period" :data-now="each.now || undefined">
              <span class="ui-load__head">
                <Button v-if="narrow" size="sm" variant="ghost" :label="wayTo(-1)" :disabled="at === 0" @click="turn(-1)"><template #icon><Icon name="chevron-left" /></template></Button>
                <span class="ui-load__when">{{ each.label }}<span v-if="each.note" class="ui-load__quiet">{{ each.note }}</span></span>
                <span v-if="!waits" class="ui-load__total"><span>{{ `${totals.get(each.key)!.sum} ` }}<span v-if="totals.get(each.key)!.without" class="ui-load__quiet">{{ `${totals.get(each.key)!.without} ` }}</span></span><span v-if="totals.get(each.key)!.over" class="ui-load__much">{{ totals.get(each.key)!.over }}</span></span>
                <Button v-if="narrow" size="sm" variant="ghost" :label="wayTo(1)" :disabled="at >= periods.length - 1" @click="turn(1)"><template #icon><Icon name="chevron-right" /></template></Button>
              </span>
            </th>
          </tr>
        </thead>
        <tbody v-for="group in drawn" :key="group.name ?? ''" role="rowgroup">
          <tr v-if="group.name !== undefined" role="row" class="ui-load__group"><th :colspan="seen.length + 1" scope="rowgroup" role="rowheader"><span>{{ group.name }}</span></th></tr>
          <tr v-for="(row, index) in group.rows" :key="row.id" role="row" class="ui-load__row" :data-load-row="row.id">
            <th scope="row" role="rowheader" class="ui-load__name">
              <Skeleton v-if="waits && row.label === ''" width="8rem" />
              <component :is="opensRows ? 'button' : 'span'" v-else :type="opensRows ? 'button' : undefined" class="ui-load__title" @click="opensRows && $emit('openRow', row)">
                <slot name="label" :row="row"><span class="ui-load__label">{{ row.label }}</span><span v-if="row.note" class="ui-load__quiet">{{ row.note }}</span></slot>
              </component>
            </th>
            <td v-if="row.error" :colspan="seen.length" role="gridcell" class="ui-load__broken">
              <span role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ row.error }}<Button size="sm" variant="ghost" :aria-label="`${t('ui.retry')}: ${row.label}`" @click="retry(row.id)">{{ t('ui.retry') }}</Button></span>
            </td>
            <template v-else>
              <LoadCell
                v-for="each in seen" :key="each.key" :cell="cells.get(cellKey(row.id, each.key)) ?? blank(row, each.key)" :away="row.away?.[each.key]" v-bind="offers.get(cellKey(row.id, each.key))"
                :target="isTarget(row.id, each.key)" :loading="waits" :index="index"
              />
            </template>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="tray && !waits && drawn.length > 0" class="ui-load__tray" data-load-tray :data-target="(draft && draft.from !== null && draft.to === null) || undefined">
      <p class="ui-load__tray-title">{{ t('ui.loadTray') }}<span class="ui-load__quiet">{{ say(loose.reduce((sum, item) => sum + item.amount, 0), true) }}</span></p>
      <p v-if="inTray.length === 0" class="ui-load__quiet">{{ t('ui.loadTrayNone') }}</p>
      <ul v-else>
        <li v-for="item in inTray" :key="item.id"><LoadPiece :item="item" :as="byPointer && draft?.id === item.id && draft.from !== null ? 'comes' : 'button'" whole /></li>
      </ul>
    </div>
    <LoadCard
      :item="cardItem" :mode="card?.mode ?? 'rest'" :line="cardLine" :refused="card?.mode === 'refused' ? refusal?.text : card?.mode === 'hand' ? refused : undefined"
      :onward="onward?.label" :too-much="onward?.over" :room="roomFor" :opens="opens" :movable="cardItem !== undefined && movable(cardItem)" :anchor="anchorOf"
      @close="pressed = undefined" @open="cardItem && $emit('open', cardItem)" @plan="planning = cardItem?.id" @onward="cardItem && onward && put(cardItem.id, onward.to)"
    >
      <template v-if="slots.note" #default="scope"><slot name="note" v-bind="scope" /></template>
    </LoadCard>
    <LoadList v-if="listed" :key="`${listed.cell.row} ${listed.cell.period}`" :cell="listed.cell" :title="listed.title" :line="listed.line" :over="listed.over" :say="sayOf" :anchor="listed.anchor" @close="listing = undefined" @choose="press" />
    <LoadPlan :item="planned" :rows="ordered" :periods="periods" :cells="base" :heading="heading ?? t('ui.lanesRow')" :tray="tray === true" :say="say" :refuse="moving.reasonFor" :save="save" @close="closePlan" />
    <moving.Words />
  </section>
</template>

<style scoped src="./LoadGrid.css"></style>
