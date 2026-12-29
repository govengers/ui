<script setup lang="ts" generic="Item extends Keyed, Query extends ListQuery, Params extends object, Body">
// Board: cards in columns over ONE live list read (a read per column would flash a moved card in every
// column, because the runtime puts an optimistic item into every live list of its resource). Columns and
// their order are computed here (board.ts); a move, by hand or keys (ui/drag.ts) or from the card's
// menu, calls the page's mutation with the moved card as the optimistic item (moves.ts). What is seen of
// it is travel.ts; BoardColumn and BoardCard draw.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import type { ListQuery, ListResponse, LiveTarget, MutationTarget } from '@/api/runtime'
import { useLiveConnection, useLiveList, useLiveStatus, type UseLiveListOptions } from '@/api/vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import ContextMenu from '../../Menu/ContextMenu.vue'
import type { MenuEntry } from '../../Menu/menu'
import { indexAmong, useDrag, useDragKeys, type Drag } from '../../drag'
import { useFailure } from '../../failure'
import { controlsIn, rememberFocus, useKeptFocus } from '../../focus'
import { errorText, isTemporary } from '../../submit'
import { toast } from '../../Toast/toast'
import BoardColumnView from './BoardColumn.vue'
import BoardJump from './BoardJump.vue'
import { aim, entries, group, neighbour, place, resolve, sameSpot, settle, standing, step, without, type BoardColumn, type CardFacts, type Keyed, type Lift, type Placement, type Spot, type Target } from './board'
import type { BoardContext } from './context'
import { useMoves } from './moves'
import { useNewCards } from './newcards'
import { bring, glide, restOn, reveal, stand, useTravel } from './travel'

const props = withDefaults(defineProps<{
  /** The board-wide list read, e.g. `live.tasks`; its items carry the column and rank fields. */
  target: LiveTarget<Query, ListResponse<Item>>
  /** The read's filter document, e.g. the cards of one board; a new value reloads the cards. */
  filter?: Query['filter'] | undefined
  /** The read's sort; rank first keeps the right cards when the list is cut at `limit`. */
  sort?: Query['sort'] | undefined
  /** So many cards are loaded, and so many more with each press on "Show more" (the resource's MaximumLimit caps it). */
  limit?: number | undefined
  columns: BoardColumn[]
  /** The field naming a card's column, e.g. `status`. */
  columnField: keyof Item & string
  /** The numeric field ordering cards in a column, e.g. `position`. Without it they stand in the order of the list, and only the column of a card can be changed. */
  rankField?: (keyof Item & string) | undefined
  /** A card's title, also its name in menus and announcements. */
  itemLabel: (item: Item) => string
  /** What stands below the title. */
  cardFacts?: ((item: Item) => CardFacts) | undefined
  /** Where a press on a card leads: a page, or the same page with the card in the address. */
  cardTo?: ((item: Item) => RouteLocationRaw | undefined) | undefined
  /** The id of the card that is open beside the board. */
  current?: string | undefined
  /** The move mutation, e.g. `calls.moveTask`; it answers the moved item and upserts into the read's resource. */
  move: MutationTarget<Params, Body, Item>
  /** Its parameters and body for a placement (column, index, neighbours, rank). */
  moveArgs: (item: Item, placement: Placement) => { parameters: Params; body: Body }
  /** Takes a move back by what the server answered to it, for one that keeps more of a card than column and rank: the day it was begun, who was asked. Without it the card is moved to where it was. */
  takeBack?: ((answer: Item) => Promise<unknown>) | undefined
  /** Why a card cannot go into a column, in words, where that is known before the server says so; undefined: it can. */
  bars?: ((item: Item, column: string) => string | undefined) | undefined
  /** Without the words about a lost connection over the lower edge: the page says it itself. */
  hideStale?: boolean | undefined
  /** Why a move was refused, in the words of the application; undefined: the general words (ui/submit.ts). */
  moveError?: ((failure: unknown, item: Item) => string | undefined) | undefined
  /** Makes a card with this title there: every column gets a plus. Rejects when it was refused. */
  create?: ((title: string, placement: Placement) => Promise<unknown>) | undefined
  /** What a new one is called: "New repair". */
  createLabel?: string | undefined
  /** A sum beside the count of a column: "12.5 h". */
  sum?: ((items: Item[], column: BoardColumn) => string) | undefined
  /** More items for a card's menu, under the move items. */
  cardActions?: ((item: Item) => MenuEntry[]) | undefined
  /** The board's accessible name. */
  label?: string | undefined
}>(), { limit: 100 })
/** The keys of the folded columns. */
const folded = defineModel<string[]>('folded', { default: () => [] })

const emit = defineEmits<{ moved: [item: Item, placement: Placement]; 'move-error': [error: unknown, item: Item] }>()
const slots = defineSlots<{
  /** In place of title and facts. */
  card?: (props: { item: Item; column: BoardColumn }) => unknown
  'column-actions'?: (props: { column: BoardColumn }) => unknown
  empty?: (props: { column: BoardColumn }) => unknown
  /** In place of the columns when the board has no card at all: an EmptyState. `create` opens the field for the first one in the first column; undefined where none can be made. */
  none?: (props: { create: (() => void) | undefined }) => unknown
}>()

const { t } = useI18n()
useDragKeys(() => props.label ?? t('ui.dragKeys'), () => true)
const uid = useId()
const root = ref<HTMLElement | null>(null)
const strip = ref<HTMLElement | null>(null)

// ---- The cards ----

const connection = useLiveConnection()
const status = useLiveStatus()
const options: UseLiveListOptions<Query> = { limit: props.limit }
if (props.filter !== undefined) options.filter = props.filter
if (props.sort !== undefined) options.sort = props.sort
// It keeps the cards of the query before until the new first page arrives, and drops them on the
// connection's end or a new pair (livewire D76, D83).
const list = useLiveList(props.target, options)
const { error, retry, total, items } = list
const { failure, trying } = useFailure(list)
watch(() => props.filter, (filter) => (list.filter.value = filter))
watch(() => props.sort, (sort) => (list.sort.value = sort as Query['sort']))
watch(() => props.limit, (limit) => (list.limit.value = limit))

/** Without a rank: the places in the list. */
const listed = computed(() => new Map(items.value.map((item, at) => [item.id, at])))
const rankOf = (item: Item): number => (props.rankField === undefined ? listed.value.get(item.id) ?? Infinity : Number(item[props.rankField]))
const columnOf = (item: Item): string => String(item[props.columnField])
const grouped = computed(() => group(items.value, props.columns, columnOf, rankOf))
const loading = computed(() => !error.value && list.loading.value)
const failed = computed(() => error.value !== undefined && items.value.length === 0)
const stale = computed(() => status.value !== 'open' && items.value.length > 0)
const cut = computed(() => (total.value !== undefined && total.value > items.value.length ? total.value : undefined))
/** The next ones can be asked for; not where the server gave less than it was asked for already. */
const further = computed(() => (cut.value !== undefined && (list.stale.value || items.value.length >= (list.limit.value ?? 0)) ? Math.min(props.limit, cut.value - items.value.length) : 0))
/** What is not loaded stands behind this. */
const end = computed(() => (cut.value === undefined || props.rankField === undefined ? undefined : items.value.reduce((most, item) => Math.max(most, rankOf(item)), -Infinity)))
const loadFurther = (): void => void (list.limit.value = (list.limit.value ?? 0) + props.limit)

const cardsOf = (column: string): Item[] => grouped.value.get(column) ?? []
const columnName = (key: string): string => props.columns.find((column) => column.key === key)?.label ?? key
const calledOf = (item: Item): string => [props.itemLabel(item), props.cardFacts?.(item)?.id].filter(Boolean).join(', ')
const lookUp = (id: string): Item | undefined => items.value.find((item) => item.id === id)
const spotOf = (item: Item): Spot => ({ column: columnOf(item), index: cardsOf(columnOf(item)).findIndex((card) => card.id === item.id) })

// ---- One column at a time, on a phone ----

/** The names above the columns are their headers then, and nothing is folded: there is no room to win. */
const single = ref(false)
function measure(): void {
  const width = root.value?.clientWidth ?? 0
  single.value = width > 0 && width <= 30 * parseFloat(getComputedStyle(document.documentElement).fontSize)
}
let sized: ResizeObserver | undefined
onMounted(() => {
  measure()
  sized = new ResizeObserver(() => {
    measure()
    resized()
  })
  sized.observe(root.value!)
})
onBeforeUnmount(() => sized?.disconnect())

/** `focused`: whoever came with the keys goes on in that column, at the card one was on, else at what makes one, else at its name. */
function goTo(key: string, focused = false): void {
  unfold(key)
  void nextTick(() => {
    const box = columnBox(key)
    if (strip.value) stand(strip.value)
    box?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: glide(box) })
    if (!focused) return
    const stop = ['[data-board-open]:not([tabindex="-1"])', '[data-board-grip]:not([tabindex="-1"])', '[data-board-new]', '[data-board-fold]', '[data-board-title]']
    const goal = stop.map((part) => box?.querySelector<HTMLElement>(part)).find(Boolean)
    // Not along with the focus: that would end the way to the column.
    goal?.focus({ preventScroll: true })
    const card = goal?.closest<HTMLElement>('[data-board-card]')
    if (card) reveal(card, glide(card))
  })
}

// ---- Folded columns, and the ones that show only their first cards ----

/** Open only while a card is carried through with the keys. */
const passing = ref<string>()
/** Open for the card that is open beside the board, until somebody folds it again. */
const opened = ref<string>()
const isFolded = (key: string): boolean => !single.value && passing.value !== key && opened.value !== key && folded.value.includes(key)
function unfold(key: string): void {
  if (!single.value && folded.value.includes(key)) folded.value = folded.value.filter((other) => other !== key)
}
function toggle(key: string): void {
  const shown = opened.value === key
  if (shown) opened.value = undefined
  if (!folded.value.includes(key)) folded.value = [...folded.value, key]
  else if (!shown) unfold(key)
}
/** So many more than its cap a column shows. */
const more = shallowReactive(new Map<string, number>())
const shownIn = ({ key, cap }: BoardColumn): number => (isFolded(key) ? 0 : cap === undefined ? Infinity : cap + (more.get(key) ?? 0))
/** At most this many more at once: a column of a thousand cards does not stop the page. */
const portion = 50
const showMore = (column: BoardColumn): void => void more.set(column.key, (more.get(column.key) ?? 0) + Math.min(portion, cardsOf(column.key).length - shownIn(column)))

// ---- The card that is open beside the board ----

// In sight when the page comes with it in the address, and when another one is opened. A push moves nothing.
watch(() => (props.current !== undefined && lookUp(props.current) ? props.current : undefined), async (id, was) => {
  const column = props.columns.find(({ key }) => id !== undefined && key === columnOf(lookUp(id)!))
  opened.value = column?.key
  if (!column) return
  const index = cardsOf(column.key).findIndex((card) => card.id === id)
  if (index >= shownIn(column)) more.set(column.key, index + 1 - column.cap!)
  await nextTick()
  measure()
  const [box, card] = [columnBox(column.key), find(id!, '')?.closest<HTMLElement>('[data-board-card]')]
  if (!strip.value || !box || !card) return
  const behavior = was === undefined ? 'instant' : glide(strip.value)
  bring(strip.value, box, behavior)
  reveal(card, behavior)
}, { immediate: true, flush: 'post' })

// ---- The lift ----

// It aims between two cards, not at an index: another person's card put into the column keeps the spot
// and leaves the lifted card's element where it is (a moved node loses focus). A lift not moved yet
// stays at the card's own spot in the list (D72).
const spotIn = (id: string, spot: Spot): Spot => {
  const item = props.rankField === undefined ? lookUp(id) : undefined
  return item ? settle(cardsOf(spot.column), item, spot.column, rankOf) : spot
}
const homeOf = (id: string): Target | undefined => {
  const spot = lookUp(id) && spotOf(lookUp(id)!)
  return spot && spot.index >= 0 ? aim(cardsOf(spot.column), id, spot) : undefined
}
const aimed = computed((): Lift | null => {
  const current = drag.lift.value
  const [id] = current?.ids ?? []
  if (!current || id === undefined) return null
  const to = current.moved ? current.spot && resolve(cardsOf(current.spot.column), id, current.spot) : homeOf(id)
  return to ? { id, to, mode: current.by } : null
})
const lifted = computed(() => (drag.lift.value === null ? undefined : lookUp(drag.lift.value.ids[0])))
/** "Backlog, position 2 of 4": the column's other cards plus this one. */
const where = (spot: Spot, id: string): string => t('ui.cardPosition', { column: columnName(spot.column), n: spot.index + 1, total: without(cardsOf(spot.column), id).length + 1 })

/** The column a card is held over that it cannot go into, and why. */
const barred = ref<{ column: string; why: string }>()
function barOf(id: string, column: string): string | undefined {
  const item = lookUp(id)
  return item && columnOf(item) !== column ? props.bars?.(item, column) : undefined
}
/** Held over it the card has no place there, so let go it goes back; the column says why. */
function isBarred(id: string, column: string): boolean {
  const why = barOf(id, column)
  barred.value = why === undefined ? undefined : { column, why }
  return why !== undefined
}
const columnBox = (key: string): HTMLElement | null => strip.value?.querySelector<HTMLElement>(`[data-board-column="${CSS.escape(key)}"]`) ?? null
/** So far beside the board still counts, in px; further away a card is let go of, and stays where it was. */
const reach = 48
/** The name a card is held over. The names move along with the board, so another one may come under a hand that rests: it counts only once the hand has moved. */
let over: { x: number; y: number; name: string } | undefined
function nameAt(x: number, y: number): string | undefined {
  if (over && Math.hypot(x - over.x, y - over.y) < 8) return over.name
  const name = document.elementFromPoint?.(x, y)?.closest<HTMLElement>('[data-board-jump]')
  const key = root.value?.contains(name ?? null) ? name!.dataset['boardJump'] : undefined
  if (key !== undefined && key !== over?.name) goTo(key)
  over = key === undefined ? undefined : { x, y, name: key }
  return key
}
/** The column by its place across alone: a card dropped under a short column belongs to it. */
function spotAt(x: number, y: number, id: string): Target | undefined {
  // On a phone the names above the columns take a card, too.
  const jump = nameAt(x, y)
  if (jump !== undefined) return isBarred(id, jump) ? undefined : aim(cardsOf(jump), id, spotIn(id, { column: jump, index: 0 }))
  const box = strip.value?.getBoundingClientRect()
  if (!box || y < box.top - reach || y > box.bottom + reach || x < box.left - reach || x > box.right + reach) return void (barred.value = undefined)
  const away = (column: HTMLElement): number => {
    const { left, right } = column.getBoundingClientRect()
    return Math.max(left - x, x - right, 0)
  }
  const column = [...strip.value!.querySelectorAll<HTMLElement>('[data-board-column]')].reduce((near, other) => (away(other) < away(near) ? other : near))
  const key = column.dataset['boardColumn']!
  if (isBarred(id, key)) return undefined
  return aim(cardsOf(key), id, spotIn(id, { column: key, index: indexAmong(column.querySelectorAll('[data-drag-item]:not([data-lifted="pointer"])'), y) }))
}

let dropped: string | undefined
const drag: Drag<Target> = useDrag<Target>({
  from: homeOf,
  at: (x, y, { ids: [id] }) => spotAt(x, y, id),
  step: (key, { ids: [id] }): Target | undefined => {
    if (!aimed.value) return undefined
    const room = new Map(props.columns.map((column) => [column.key, Math.min(without(cardsOf(column.key), id).length, isFolded(column.key) ? Infinity : shownIn(column))]))
    const next = step(props.columns.map((column) => column.key), room, aimed.value, across(key))
    if (!next) return undefined
    const why = barOf(id!, next.column)
    if (why !== undefined) return void toast({ message: why })
    passing.value = folded.value.includes(next.column) ? next.column : undefined
    return aim(cardsOf(next.column), id, spotIn(id, next))
  },
  drop: ({ ids: [id], spot }) => {
    dropped = id
    if (passing.value === spot.column) unfold(spot.column)
    const column = still ? null : columnBox(spot.column)
    if (column) void nextTick(restOn(strip.value!, column))
    return commit(id, spot)
  },
  name: ([id]) => (lookUp(id!) ? calledOf(lookUp(id!)!) : ''),
  where: (spot, [id]) => where(resolve(cardsOf(spot.column), id!, spot), id!),
})
watch(drag.lift, (lift) => {
  if (lift) return
  // Let go of there: the column has no words for it any more, and a folded one had none.
  if (barred.value) toast({ message: barred.value.why })
  passing.value = undefined
  barred.value = undefined
  over = undefined
})
// Somebody else took it to another column while it is carried: to put it down now would undo theirs, and nobody
// would know. One that is only lifted goes along.
watch(() => (drag.lift.value?.moved && lifted.value ? { id: lifted.value.id, column: columnOf(lifted.value) } : undefined), (now, was) => {
  if (!now || now.id !== was?.id || now.column === was.column) return
  const byKeys = drag.lift.value?.by === 'keyboard'
  drag.stop()
  toast({ message: t('ui.movedAway', { card: calledOf(lookUp(now.id)!), where: columnName(now.column) }) })
  if (byKeys) void nextTick(() => (find(now.id, '[data-board-grip]') ?? stripOf(now.id))?.focus())
})
// The end of the connection or a new pair (logout, 4401, account switch): nothing of the old
// identity stays, not a lift, a word written into a field, or the last announcement naming a card.
watch([connection, () => status.value === 'ended'], () => {
  barred.value = undefined
  drag.stop()
  fresh.stop()
})

// ---- A move ----

/** The folded column a card stands in. */
const stripOf = (id: string): HTMLElement | null => {
  const item = lookUp(id)
  return item ? columnBox(columnOf(item))?.querySelector<HTMLElement>('.ui-board__strip') ?? null : null
}
const placeIn = (item: Item): string => `${columnOf(item)} ${props.rankField === undefined ? '' : item[props.rankField]}`
const moves = useMoves<Item, Params, Body>({
  connection, status, columnName,
  target: () => props.move,
  args: (item, placement) => props.moveArgs(item, placement),
  takeBack: () => props.takeBack,
  standsAt: ({ id }) => (lookUp(id) ? placeIn(lookUp(id)!) : undefined),
  placeIn,
  placed: (item, { column, rank }) => ({ ...(lookUp(item.id) ?? item), [props.columnField]: column, ...(props.rankField === undefined ? {} : { [props.rankField]: rank }) }),
  nameOf: calledOf,
  where: (item, placement) => where(placement, item.id),
  reason: (failure, item) => props.moveError?.(failure, item),
  again: (item, placement) => drag.move(item.id, placement),
  holdFocus: ({ id }) => {
    const part = cardOf(document.activeElement) === id ? partOf(document.activeElement!) : undefined
    // Put into a folded column it is not drawn: the strip has it now.
    return () => void (part && (find(id, part) ?? stripOf(id))?.focus())
  },
  moved: (item, placement) => emit('moved', item, placement),
  refused: (failure, item) => emit('move-error', failure, item),
})
/** False: it stands there already. */
function commit(id: string, spot: Target): Promise<unknown> | false {
  const item = lookUp(id)
  const to = resolve(cardsOf(spot.column), id, spot)
  if (item === undefined || sameSpot(spotOf(item), to)) return false
  const from = { ...aim(cardsOf(columnOf(item)), id, spotOf(item)), rank: rankOf(item) }
  // Put down after the last card that is drawn: it is drawn, too.
  const column = props.columns.find(({ key }) => key === to.column)
  if (column?.cap !== undefined && to.index >= shownIn(column) && !isFolded(column.key)) more.set(column.key, to.index + 1 - column.cap)
  return moves.move(item, from, place(cardsOf(to.column), id, to, rankOf, end.value))
}

function menuOf(item: Item): MenuEntry[] {
  const from = spotOf(item)
  const last = cardsOf(from.column).length - 1
  const to = (spot: Spot) => () => {
    // Where the card is not drawn any more (folded, behind "Show more"), the focus goes to its neighbour.
    const neighbourOf = rememberFocus()
    drag.move(item.id, aim(cardsOf(spot.column), item.id, spotIn(item.id, spot)))
    void nextTick(() => nextTick(neighbourOf))
  }
  const inColumn: MenuEntry = { items: [
    { label: t('ui.moveUp'), icon: 'arrow-up', action: props.move.name, disabled: from.index <= 0, run: to({ ...from, index: from.index - 1 }) },
    { label: t('ui.moveDown'), icon: 'arrow-down', action: props.move.name, disabled: from.index >= last, run: to({ ...from, index: from.index + 1 }) },
    { label: t('ui.moveTop'), action: props.move.name, disabled: from.index <= 0, run: to({ ...from, index: 0 }) },
    // Where the end of the column is not loaded, nobody knows the rank of its last card.
    ...(cut.value === undefined ? [{ label: t('ui.moveBottom'), action: props.move.name, disabled: from.index >= last, run: to({ ...from, index: last }) }] : []),
  ] }
  return [
    // To the top: what was just moved is in sight there, however long the column is.
    {
      heading: t('ui.moveTo'), single: true,
      items: props.columns.map(({ key, label }) => {
        const why = barOf(item.id, key)
        return { label, checked: key === from.column, ...(key === from.column ? {} : why === undefined ? { action: props.move.name, run: to({ column: key, index: 0 }) } : { disabled: true, hint: why }) }
      }),
    },
    ...(props.rankField === undefined ? [] : [inColumn]),
    ...(props.cardActions?.(item) ?? []),
  ]
}

/** The same menu on the card itself, with the right button or the menu key: one for the whole board. */
const pointed = ref<string>()
const pointedOpen = ref(false)
const pointedItems = computed(() => {
  const item = pointed.value === undefined ? undefined : lookUp(pointed.value)
  return item ? menuOf(item) : []
})
function onContextmenu(event: MouseEvent): void {
  const id = cardOf(event.target)
  pointed.value = id
  // Beside the cards the browser's own menu opens.
  if (id === undefined) return event.stopPropagation()
  // The menu gives the focus back to what had it: that is this card.
  if (cardOf(document.activeElement) !== id) (find(id, '[data-board-open]') ?? find(id, '[data-board-grip]'))?.focus({ preventScroll: true })
}

// ---- New cards ----

const fresh = useNewCards({
  create: (title, placement) => props.create!(title, placement),
  top: (column) => place(cardsOf(column), '', aim(cardsOf(column), '', { column, index: 0 }), rankOf, end.value),
  reason: (failure) => errorText(failure, t),
  temporary: isTemporary,
  missing: () => t('ui.fieldMissing'),
  refused: (card, reason) => void toast({ variant: 'danger', message: t('ui.cardNotCreated', { card, reason }) }),
})
/** The first card of an empty board. */
function writeFirst(): void {
  const [{ key }] = props.columns as [BoardColumn]
  unfold(key)
  fresh.open(key)
}
/** The page has the word instead of the columns. */
const blank = computed(() => slots.none !== undefined && !loading.value && !error.value && items.value.length === 0 && !fresh.busy.value)
// The field was closed again, and the plus went with its column.
useKeptFocus(root, () => controlsIn(root.value!)[0])

// ---- What is drawn ----

const stood = computed(() => standing(grouped.value, aimed.value, lifted.value))
const lanes = computed(() => props.columns.map((column) => {
  const cards = cardsOf(column.key)
  const shown = shownIn(column)
  const coming = fresh.in(column.key)
  return {
    column,
    folded: isFolded(column.key),
    coming,
    count: (stood.value.get(column.key) ?? []).length + coming.filter(({ problem }) => problem === undefined).length,
    aimed: drag.lift.value?.by === 'pointer' && aimed.value?.to.column === column.key,
    barred: barred.value?.column === column.key ? barred.value.why : undefined,
    cards: stood.value.get(column.key) ?? [],
    more: isFolded(column.key) ? 0 : Math.min(portion, Math.max(0, cards.length - shown)),
    entries: loading.value || shown === 0 ? [] : entries(shown < cards.length ? cards.slice(0, shown) : cards, column.key, aimed.value, lifted.value),
  }
}))
const drawn = computed(() => lanes.value.map((lane) => lane.entries.flatMap((entry) => (entry.kind === 'card' && !entry.origin ? [entry.item.id] : []))))

let still = false
watch(() => drag.lift.value?.by, (now, was) => {
  still = now === 'keyboard' || was === 'keyboard'
  if (was === 'keyboard') void nextTick(() => (still = drag.lift.value?.by === 'keyboard'))
}, { flush: 'sync' })
const { resized } = useTravel(root, {
  layout: () => lanes.value.map((lane) => `${lane.column.key}:${lane.coming.length}:${lane.entries.map((entry) => (entry.kind === 'card' ? entry.item.id : '')).join()}`).join('|'),
  still: () => still,
  dropped: () => dropped,
  awaited: fresh.awaited,
})

// ---- From card to card with the arrows ----

/** Where one was last, per column: Tab comes back to it. */
const visited = shallowReactive(new Map<string, string>())
const stops = computed(() => new Set(drawn.value.flatMap((ids, at) => {
  const last = visited.get(props.columns[at]!.key)
  return last !== undefined && ids.includes(last) ? [last] : ids.slice(0, 1)
})))
const across = (key: string): string => (root.value && getComputedStyle(root.value).direction === 'rtl' ? ({ ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[key] ?? key) : key)
const cardOf = (target: EventTarget | null): string | undefined => (target as Element | null)?.closest<HTMLElement>('[data-board-card]')?.dataset['boardCard']
const partOf = (target: Element): string | undefined => ['[data-board-open]', '[data-board-grip]'].find((part) => target.closest(part) !== null)
const find = (id: string, part: string): HTMLElement | null => strip.value?.querySelector<HTMLElement>(`[data-board-card="${CSS.escape(id)}"] ${part}`) ?? null
function onFocusin(event: FocusEvent): void {
  const id = cardOf(event.target)
  const item = id === undefined ? undefined : lookUp(id)
  if (item) visited.set(aimed.value?.id === id ? aimed.value!.to.column : columnOf(item), item.id)
}
function onKeydown(event: KeyboardEvent): void {
  const part = partOf(event.target as Element)
  const id = cardOf(event.target)
  if (part === undefined || id === undefined || drag.lift.value || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  // On the title Space lifts as on the grip, Enter opens.
  if (event.key === ' ' && part === '[data-board-open]') {
    event.preventDefault()
    if (!event.repeat) find(id, '[data-board-grip]')?.click()
    return
  }
  const next = neighbour(drawn.value, id, across(event.key))
  if (next === undefined) return
  event.preventDefault()
  // One without a link has no title to press.
  ;(find(next, part) ?? find(next, '[data-board-grip]'))?.focus()
}

const board: BoardContext<Item> = {
  uid, drag, menuOf, stops,
  nameOf: (item) => props.itemLabel(item),
  calledOf,
  linkOf: (item) => props.cardTo?.(item),
  factsOf: (item) => props.cardFacts?.(item),
  numbered: computed(() => slots.card === undefined && items.value.some((item) => props.cardFacts?.(item).id)),
  sumOf: (cards, column) => props.sum?.(cards, column),
  current: computed(() => props.current),
  marked: computed(() => (pointedOpen.value ? pointed.value : undefined)),
  creates: computed(() => props.create !== undefined),
  fresh,
  createLabel: computed(() => props.createLabel ?? t('ui.newCard')),
}
</script>

<template>
  <section ref="root" class="ui-board" :aria-label="label" :aria-describedby="`${uid}-help`" :data-state="drag.lift.value ? 'moving' : undefined">
    <EmptyState v-if="failed" kind="failed" :description="errorText(error, t)">
      <template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <slot v-if="blank" name="none" :create="create && columns.length > 0 ? writeFirst : undefined" />
    <template v-else-if="!failed">
      <BoardJump :lanes="lanes" :strip="strip" :loading="loading" :partial="cut !== undefined" @go="goTo" />
      <ContextMenu v-model="pointedOpen" :items="pointedItems" :label="pointed && lookUp(pointed) && t('ui.actionsFor', { row: calledOf(lookUp(pointed)!) })">
        <div ref="strip" class="ui-board__columns" data-board-strip @focusin="onFocusin" @keydown="onKeydown" @contextmenu="onContextmenu">
          <BoardColumnView v-for="(lane, at) in lanes" :key="lane.column.key" v-bind="lane" :loading="loading" :partial="cut !== undefined" :shapes="[4, 2, 3][at % 3]!" :single="single" :board="board" @fold="toggle(lane.column.key)" @more="showMore(lane.column)">
            <template v-if="slots.card" #card="scope"><slot name="card" v-bind="scope" /></template>
            <template v-if="slots['column-actions']" #actions="scope"><slot name="column-actions" v-bind="scope" /></template>
            <template v-if="slots.empty" #empty="scope"><slot name="empty" v-bind="scope" /></template>
          </BoardColumnView>
        </div>
      </ContextMenu>
      <!-- Under the cards: what is said here comes and goes, and no card moves for it. -->
      <Banner v-if="failure !== undefined" variant="danger" class="ui-board__late">
        {{ errorText(failure, t) }}
        <template #action><Button size="sm" :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template>
      </Banner>
      <div v-else class="ui-board__lost" role="status"><p v-if="stale && !hideStale"><Icon name="clock" size="sm" />{{ t('ui.stale') }}</p></div>
      <div v-if="cut !== undefined" class="ui-board__cut">
        <p role="status">{{ t('ui.boardCut', { shown: items.length, total: cut }) }}</p>
        <Button v-if="further > 0" size="sm" :loading="list.stale.value && !stale" @click="loadFurther">{{ t('ui.showMore', { n: further }) }}</Button>
      </div>
    </template>
    <p :id="`${uid}-help`" class="ui-visually-hidden">{{ t('ui.boardHelp') }}</p>
    <drag.Words />
  </section>
</template>

<style scoped>
/* In a box of a given height it takes what is left there (`--ui-board-h: none`). */
.ui-board { display: flex; flex: 1 1 auto; flex-direction: column; gap: var(--ui-space-3); min-width: 0; min-height: 0; container: ui-board / inline-size; }
.ui-board__cut { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* The lower edge of the board, or of the screen where the board goes on below it. */
.ui-board__late, .ui-board__lost { position: sticky; inset-block-end: calc(max(0px, var(--ui-sticky-bottom)) + var(--ui-space-3)); z-index: 1; }
/* The tint of a Banner lets through what is behind it, here the cards. */
.ui-board__late { border-radius: var(--ui-radius-control); background: var(--ui-bg); }
/* It takes no room: it lies over the lower edge. */
.ui-board__lost { display: flex; align-items: flex-end; justify-content: center; height: 0; margin-block-start: calc(-1 * var(--ui-space-3)); pointer-events: none; }
.ui-board__lost > p {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-2);
  margin-block-end: var(--ui-space-3);
  padding: var(--ui-space-2) var(--ui-space-3);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-control);
  background: var(--ui-raised);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
}
/* The columns scroll sideways inside the board, each one up and down inside itself. */
.ui-board__columns {
  display: flex;
  flex: 1 1 auto;
  /* Not wider than the gap of a card grid needs to be here: five columns have room on a laptop. */
  gap: min(var(--ui-grid-gap), var(--ui-space-4));
  min-height: 0;
  max-height: var(--ui-board-h, 80dvh);
  overflow-x: auto;
  overscroll-behavior-x: contain;
  background: var(--ui-grid-line);
  scroll-snap-type: x proximity;
}
.ui-board[data-state="moving"], .ui-board[data-state="moving"] :deep(*) { cursor: grabbing; }
/* A card on its way to another column. */
.ui-board > :deep(.ui-board__flight) { position: fixed; inset: 0 auto auto 0; margin: 0; padding: 0; overflow: visible; border: 0; background: none; color: inherit; pointer-events: none; list-style: none; }
.ui-board > :deep(.ui-board__flight) > * { box-sizing: border-box; height: 100%; box-shadow: var(--ui-shadow-md); }
.ui-board :deep([data-drag-ghost] .ui-board__tools) { opacity: 0; }
/* The cards one passes on the way are not asked. */
@media (hover: hover) { .ui-board[data-state="moving"] :deep(.ui-board__card:not([data-lifted]) .ui-board__tools) { opacity: 0; } }
/* Two columns, on a phone one at a time, with the edge of the next. */
@container ui-board (max-width: 38rem) {
  .ui-board__columns { scroll-snap-type: x mandatory; }
  .ui-board__columns > :deep(:not([data-folded])) { flex-basis: 17rem; }
}
@container ui-board (max-width: 30rem) {
  .ui-board__columns > :deep(:not([data-folded])) { flex-basis: 86%; }
}
</style>
