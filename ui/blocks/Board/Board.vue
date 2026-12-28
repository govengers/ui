<script setup lang="ts" generic="Item extends Keyed, Query extends ListQuery, Params extends object, Body">
// Board: a kanban board over ONE live list read (a per-column subscription would flash a moved
// card in every column, because the runtime upserts an optimistic item into every live list of
// its resource). Columns and their order are computed here (board.ts); a move, by pointer, by
// keyboard on the grip (ui/drag.ts) or by the card menu, calls the page's move mutation with the
// moved card as the optimistic item.
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ListQuery, ListResponse, LiveTarget, MutationTarget } from '@/api/runtime'
import { useLiveConnection, useLiveList, useLiveStatus, type UseLiveListOptions } from '@/api/vue'
import Badge from '../../Badge/Badge.vue'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Menu, { type MenuItem } from '../../Menu/Menu.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { indexAmong, useDrag, type Drag } from '../../drag'
import { aim, entries, group, place, resolve, sameSpot, step, without, type BoardColumn, type Keyed, type Lift, type Placement, type Spot, type Target } from './board'

const props = withDefaults(defineProps<{
  /** The board-wide list read, e.g. `live.tasks`; its items carry the column and rank fields. */
  target: LiveTarget<Query, ListResponse<Item>>
  /** The read's filter document, e.g. the cards of one board; a new value reloads the cards. */
  filter?: Query['filter'] | undefined
  /** The read's sort; rank first keeps the right cards when the list is cut at `limit`. */
  sort?: Query['sort'] | undefined
  /** Cards loaded at most (the resource's MaximumLimit caps it); a cut list says so. */
  limit?: number | undefined
  columns: BoardColumn[]
  /** The field naming a card's column, e.g. `status`. */
  columnField: keyof Item & string
  /** The numeric field ordering cards in a column, e.g. `position`. */
  rankField: keyof Item & string
  /** A card's name for menus and announcements. */
  itemLabel: (item: Item) => string
  /** The move mutation, e.g. `calls.moveTask`; it answers the moved item and upserts into the read's resource. */
  move: MutationTarget<Params, Body, Item>
  /** Its parameters and body for a placement (column, index, neighbours, rank). */
  moveArgs: (item: Item, placement: Placement) => { parameters: Params; body: Body }
  /** More items for a card's menu, under the move items. */
  cardActions?: ((item: Item) => MenuItem[]) | undefined
  /** The board's accessible name. */
  label?: string | undefined
}>(), { limit: 100 })

const emit = defineEmits<{ moved: [item: Item, placement: Placement]; 'move-error': [error: unknown, item: Item] }>()
defineSlots<{
  card?: (props: { item: Item; column: BoardColumn }) => unknown
  'column-actions'?: (props: { column: BoardColumn }) => unknown
  empty?: (props: { column: BoardColumn }) => unknown
}>()

const { t } = useI18n()
const uid = useId()
const connection = useLiveConnection()
const status = useLiveStatus()
const options: UseLiveListOptions<Query> = { limit: props.limit }
if (props.filter !== undefined) options.filter = props.filter
if (props.sort !== undefined) options.sort = props.sort
const list = useLiveList(props.target, options)
const { error, retry, total } = list
watch(() => props.filter, (filter) => (list.filter.value = filter))
watch(() => props.sort, (sort) => (list.sort.value = sort as Query['sort']))
watch(() => props.limit, (limit) => (list.limit.value = limit))

const rankOf = (item: Item): number => Number(item[props.rankField])
const columnOf = (item: Item): string => String(item[props.columnField])
// useLiveList keeps the cards of the query before until the new first page arrives, and drops
// them on the connection's end or a new pair (livewire D76, D83).
const items = list.items
const grouped = computed(() => group(items.value, props.columns, columnOf, rankOf))
const keys = computed(() => props.columns.map((column) => column.key))
const loading = computed(() => !error.value && list.loading.value)
const stale = computed(() => status.value !== 'open' && items.value.length > 0)
const cut = computed(() => (total.value !== undefined && total.value > items.value.length ? total.value : undefined))

const root = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)

const cardsOf = (column: string): Item[] => grouped.value.get(column) ?? []
const columnLabel = (key: string): string => props.columns.find((column) => column.key === key)?.label ?? key
const lookUp = (id: string): Item | undefined => items.value.find((item) => item.id === id)
const spotOf = (item: Item): Spot => ({ column: columnOf(item), index: cardsOf(columnOf(item)).findIndex((card) => card.id === item.id) })
// The lift aims between two cards, not at an index: another user's card put into the column keeps
// the user's spot and leaves the lifted card's element where it is (a moved node loses focus).
// A lift not moved yet stays at the card's own spot in the list (D72).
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
const counts = computed(() => new Map(props.columns.map((column) => [column.key, without(cardsOf(column.key), lifted.value?.id ?? '').length])))
/** "Backlog, position 2 of 4" for card `id` at `spot`: the column's other cards plus this one. */
const where = (spot: Spot, id: string): string => t('ui.cardPosition', { column: columnLabel(spot.column), n: spot.index + 1, total: without(cardsOf(spot.column), id).length + 1 })

/** The column by its place across alone: a card dropped under a short column belongs to it. */
function spotAt(x: number, y: number, id: string): Target | undefined {
  const board = scroller.value?.getBoundingClientRect()
  if (!board || y < board.top - reach || y > board.bottom + reach) return undefined
  const away = (column: HTMLElement): number => {
    const { left, right } = column.getBoundingClientRect()
    return Math.max(left - x, x - right, 0)
  }
  const column = [...root.value!.querySelectorAll<HTMLElement>('[data-board-column]')].reduce((near, other) => (away(other) < away(near) ? other : near))
  const key = column.dataset['boardColumn']!
  return aim(cardsOf(key), id, { column: key, index: indexAmong(column.querySelectorAll('[data-board-card]:not([data-origin])'), y) })
}
/** So far above or below the board still counts, in px. */
const reach = 48

const drag: Drag<Target> = useDrag<Target>({
  from: homeOf,
  at: (x, y, { ids: [id] }) => spotAt(x, y, id),
  step: (key, { ids: [id] }): Target | undefined => {
    const next: Spot | undefined = aimed.value ? step(keys.value, counts.value, aimed.value, key) : undefined
    return next && aim(cardsOf(next.column), id, next)
  },
  drop: ({ ids: [id], spot }) => commit(id, spot),
  name: ([id]) => (lookUp(id!) ? props.itemLabel(lookUp(id!)!) : ''),
  where: (spot, [id]) => where(resolve(cardsOf(spot.column), id!, spot), id!),
})

// The end of the connection or a new pair (logout, 4401, account switch): nothing of the old
// identity stays, not a lift, or the last announcement naming a card.
watch([connection, () => status.value === 'ended'], () => drag.stop())

/** Moves a card: the optimistic item at once, the mutation behind it; an error takes it back. False: it stands there. */
function commit(id: string, spot: Target): Promise<unknown> | false {
  const item = lookUp(id)
  const to = resolve(cardsOf(spot.column), id, spot)
  if (item === undefined || sameSpot(spotOf(item), to)) return false
  const placement = place(cardsOf(to.column), id, to, rankOf)
  const optimistic = { ...item, [props.columnField]: to.column, [props.rankField]: placement.rank } as Item
  const { parameters, body } = props.moveArgs(item, placement)
  const from = connection.value
  // After the answer: nothing of a connection that ended or was replaced meanwhile (logout, 4401,
  // account switch) reaches the page, its card names included.
  const gone = (): boolean => connection.value !== from || status.value === 'ended'
  return from.call(props.move, parameters, body, { optimistic }).then(() => {
    if (!gone()) emit('moved', item, placement)
  }, (failure: unknown) => {
    if (!gone()) emit('move-error', failure, item)
    throw failure
  })
}

function menuOf(item: Item): MenuItem[] {
  const from = spotOf(item)
  const last = cardsOf(from.column).length - 1
  const move = (spot: Spot) => () => drag.move(item.id, aim(cardsOf(spot.column), item.id, spot))
  const moves: MenuItem[] = props.columns.map((column) => ({
    label: t('ui.moveToColumn', { column: column.label }),
    icon: 'arrow-right',
    action: props.move.name,
    disabled: column.key === from.column,
    run: move({ column: column.key, index: counts.value.get(column.key) ?? 0 }),
  }))
  moves.push(
    { label: '-' },
    { label: t('ui.moveUp'), icon: 'arrow-up', action: props.move.name, disabled: from.index <= 0, run: move({ ...from, index: from.index - 1 }) },
    { label: t('ui.moveDown'), icon: 'arrow-down', action: props.move.name, disabled: from.index >= last, run: move({ ...from, index: from.index + 1 }) },
  )
  const extra = props.cardActions?.(item) ?? []
  return extra.length > 0 ? [...moves, { label: '-' }, ...extra] : moves
}

function countLabel(column: BoardColumn): string {
  const n = cardsOf(column.key).length
  return column.limit === undefined ? t('ui.cardCount', { n }, n) : t('ui.cardCountLimit', { n, limit: column.limit })
}
const overLimit = (column: BoardColumn): boolean => column.limit !== undefined && cardsOf(column.key).length > column.limit
</script>

<template>
  <section ref="root" class="ui-board" :aria-label="label" :data-state="drag.lift.value ? 'moving' : undefined">
    <Banner v-if="error" variant="danger">
      {{ error.message }}
      <template #action><Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>
    <p v-else-if="stale" class="ui-board__note" role="status"><Icon name="clock" size="sm" />{{ t('ui.stale') }}</p>
    <p v-if="cut !== undefined" class="ui-board__note" role="status"><Icon name="info" size="sm" />{{ t('ui.boardCut', { shown: items.length, total: cut }) }}</p>
    <div ref="scroller" class="ui-board__columns">
      <section v-for="column in columns" :key="column.key" class="ui-board__column" :data-board-column="column.key" :aria-labelledby="`${uid}-${column.key}`">
        <header class="ui-board__header">
          <h3 :id="`${uid}-${column.key}`" class="ui-board__title">{{ column.label }}</h3>
          <Badge v-if="!loading" size="sm" :variant="overLimit(column) ? 'warning' : 'neutral'" :aria-label="countLabel(column)">
            {{ cardsOf(column.key).length }}<template v-if="column.limit !== undefined">/{{ column.limit }}</template>
          </Badge>
          <span class="ui-board__header-actions"><slot name="column-actions" :column="column" /></span>
        </header>
        <ol class="ui-board__cards">
          <template v-if="loading">
            <li v-for="n in 2" :key="n" class="ui-board__skeleton"><Skeleton shape="rect" height="4rem" /></li>
          </template>
          <template v-for="entry in loading ? [] : entries(cardsOf(column.key), column.key, aimed, lifted)" :key="entry.kind === 'card' ? entry.item.id : 'placeholder'">
            <li v-if="entry.kind === 'placeholder'" class="ui-board__placeholder" :style="{ height: `${drag.lift.value?.size.height ?? 0}px` }" aria-hidden="true" />
            <li
              v-else
              class="ui-board__card"
              :data-board-card="entry.item.id"
              :data-origin="entry.origin || undefined"
              v-bind="drag.item(entry.item.id)"
            >
              <button type="button" class="ui-board__grip" data-board-grip v-bind="drag.grip(entry.item.id)">
                <Icon name="grip-vertical" />
              </button>
              <div class="ui-board__body"><slot name="card" :item="entry.item" :column="column">{{ itemLabel(entry.item) }}</slot></div>
              <Menu :items="menuOf(entry.item)" :label="t('ui.actionsFor', { row: itemLabel(entry.item) })" class="ui-board__menu" />
            </li>
          </template>
          <li v-if="!loading && cardsOf(column.key).length === 0 && aimed?.to.column !== column.key" class="ui-board__empty">
            <slot name="empty" :column="column">{{ t('ui.noCards') }}</slot>
          </li>
        </ol>
      </section>
    </div>
    <drag.Words />
  </section>
</template>

<style scoped>
.ui-board { display: flex; flex-direction: column; gap: var(--ui-space-3); min-width: 0; }
.ui-board__note { display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-board__columns {
  display: flex;
  gap: var(--ui-space-3);
  overflow-x: auto;
  /* The columns never widen the page: their width is the board's, they scroll inside it. */
  contain: inline-size;
  padding-block-end: var(--ui-space-2);
  scroll-snap-type: x proximity;
}
/* Snapping pulls every small auto-scroll step of a drag back to the column start. */
.ui-board[data-state="moving"] .ui-board__columns { scroll-snap-type: none; }
.ui-board__column {
  display: flex;
  flex: 0 0 18rem;
  flex-direction: column;
  gap: var(--ui-space-2);
  min-width: 0;
  padding: var(--ui-space-3);
  /* The border draws the column where sunk equals the page (dark themes). */
  border: var(--ui-border-width) solid var(--ui-divider);
  border-radius: var(--ui-radius-card);
  background: var(--ui-sunk);
  scroll-snap-align: start;
}
.ui-board__header { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); }
.ui-board__title { font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.ui-board__header-actions { display: flex; margin-inline-start: auto; }
.ui-board__cards { display: flex; flex-direction: column; gap: var(--ui-space-2); min-height: 3rem; margin: 0; padding: 0; list-style: none; }
.ui-board__card {
  display: flex;
  align-items: flex-start;
  gap: var(--ui-space-1);
  padding: var(--ui-space-2);
  border: var(--ui-border-width) solid var(--ui-border);
  border-radius: var(--ui-radius-control);
  background: var(--ui-surface);
  box-shadow: var(--ui-shadow-sm);
  user-select: none;
  -webkit-user-select: none;
}
.ui-board__card[data-origin] { display: none; }
.ui-board__card[data-lifted="keyboard"] { border-color: var(--ui-accent); box-shadow: var(--ui-shadow-md); }
.ui-board__body { flex: 1; min-width: 0; padding-block: var(--ui-space-1); overflow-wrap: anywhere; }
.ui-board__grip {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--ui-control-h-sm);
  height: var(--ui-control-h-sm);
  padding: 0;
  border: 0;
  border-radius: var(--ui-radius-sm);
  background: none;
  color: var(--ui-muted);
  cursor: grab;
}
@media (hover: hover) {
  .ui-board__grip:hover { background: var(--ui-surface-2); color: var(--ui-ink); }
}
.ui-board__grip[aria-pressed="true"] { background: var(--ui-surface-2); color: var(--ui-ink); }
.ui-board__menu { flex: none; }
.ui-board__placeholder { border: 2px dashed var(--ui-border-strong); border-radius: var(--ui-radius-control); }
.ui-board__empty { padding: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); text-align: center; }
/* The copy at the pointer. */
[data-drag-ghost] > .ui-board__card { border-color: var(--ui-accent); }
.ui-board[data-state="moving"] { cursor: grabbing; }
@media (pointer: coarse) {
  .ui-board__grip { width: var(--ui-touch-min); height: var(--ui-touch-min); }
}
/* Phones: one column per screen, swiped sideways. */
@media (max-width: 48rem) {
  .ui-board__column { flex-basis: 85%; }
}
</style>
