// The model of Board: grouping one live list into columns, ordering by rank, the lift a pointer
// or keyboard move carries, where a drop lands, and the rank sent to the move mutation. No DOM.
import { withGap } from '../../drag'
import type { IconName } from '../../Icon/icons'

export interface BoardColumn {
  /** The value of the item's column field, e.g. a status. */
  key: string
  label: string
  /** The most cards that should stand here: the header shows count/limit and warns above it. Nothing is refused. */
  limit?: number | undefined
  /** So many more cards stand here than the read of the board brings, because its filter leaves them out: they count against `limit`. */
  hidden?: number | undefined
  /** So many cards are drawn at first, the rest behind "Show 16 more": for a column that only grows, like Done. */
  cap?: number | undefined
  /** `false`: no new card begins here, for a column like Done. It gets no plus. */
  create?: false | undefined
}

/** A short fact in the last line of a card: "1.5 h", or with a sign and a tone where someone must see it. */
export interface CardFact {
  text: string
  icon?: IconName | undefined
  tone?: 'warning' | 'danger' | undefined
}

/** What the built-in card says below its title. Everything is optional; an empty line is not drawn. */
export interface CardFacts {
  /** The number people call it by: "R-1184". */
  id?: string | undefined
  /** One line about what holds it up or must be known. */
  note?: CardFact | string | undefined
  /** At most three. */
  facts?: readonly (CardFact | string | undefined)[] | undefined
  /** Who has it. */
  person?: { name: string; src?: string | undefined } | string | undefined
}

/** With a limit all that stand in the column count, also those a filter hides: whoever looks at the cards of one person sees that it is full. */
const countedIn = (count: number, { limit, hidden = 0 }: BoardColumn): number => (limit === undefined ? count : count + hidden)
/** Where a column stands to its limit: at it nothing more should come, above it something should go. */
export function fill(count: number, column: BoardColumn): 'over' | 'full' | undefined {
  const free = column.limit === undefined ? 1 : column.limit - countedIn(count, column)
  return free < 0 ? 'over' : free === 0 ? 'full' : undefined
}

/** The count of a column as it is shown: "4", "4/3", and "4+" while not all cards of the board are loaded. */
export const tally = (count: number, column: BoardColumn, partial: boolean): string => `${countedIn(count, column)}${partial ? '+' : ''}${column.limit === undefined ? '' : `/${column.limit}`}`

/** The same in words, for `t`: a screen reader gets no "4+/3". */
export function counted(t: (key: string, named: object, n: number) => string, shown: number, column: BoardColumn, partial: boolean): string {
  const [n, { limit }] = [countedIn(shown, column), column]
  const count = t(partial ? 'ui.cardCountLeast' : 'ui.cardCount', { n }, n)
  if (limit === undefined) return count
  if (partial) return `${count}, ${t('ui.cardLimit', { limit }, limit)}`
  return t(n > limit ? 'ui.cardCountOver' : n === limit ? 'ui.cardCountFull' : 'ui.cardCountLimit', { n, limit }, n)
}

/** A text in parts, every second one the number of a card, such as FW-214: they are not torn apart at their hyphen. A long one is, or it would leave the card. */
export const numbersApart = (text: string): string[] => text.split(/(?<![\p{L}\d-])((?=[\p{L}\d-]{3,16}(?![\p{L}\d-]))(?:[\p{L}\d]+-)+\d+)/u)

export interface Spot {
  column: string
  /** The index among the column's cards without the moving one. */
  index: number
}

/** A spot and the column's cards around it: what a lift aims at, so a push keeps it between them. */
export interface Target extends Spot {
  /** The id of the card above, if any. */
  before: string | undefined
  /** The id of the card below, if any. */
  after: string | undefined
}

/** A card in flight and where it would land now. */
export interface Lift {
  id: string
  to: Target
  /** pointer: the card follows the pointer and a placeholder marks the spot; keyboard: the card itself moves. */
  mode: 'pointer' | 'keyboard'
}

/** Where a drop lands: the column, the index, its neighbours and a rank between them. */
export interface Placement extends Target {
  /** Says nothing on a board without a `rankField`, where the order is the list's. */
  rank: number
}

export interface Keyed {
  id: string
}

/** One rendered entry of a column: a card (hidden while it follows the pointer) or the drop placeholder. */
export type Entry<Item> = { kind: 'card'; item: Item; origin: boolean } | { kind: 'placeholder' }

/** The gap between ranks a move into an empty column or past an end leaves. */
export const rankStep = 1024

/** The items by column key, each column ordered by rank, ties by id. Items of no column are left out. */
export function group<Item extends Keyed>(items: readonly Item[], columns: readonly BoardColumn[], columnOf: (item: Item) => string, rankOf: (item: Item) => number): Map<string, Item[]> {
  const out = new Map<string, Item[]>(columns.map((column) => [column.key, []]))
  for (const item of items) out.get(columnOf(item))?.push(item)
  for (const list of out.values()) list.sort((left, right) => rankOf(left) - rankOf(right) || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0))
  return out
}

/**
 * A rank between two neighbours. shortcut: plain floats halve the gap on every move between the
 * same two cards, about 50 moves before they collide; the server should renumber a column when
 * neighbours get closer than, say, 1e-6 (equal ranks still order by id).
 */
export function rankBetween(above: number | undefined, below: number | undefined): number {
  if (above === undefined && below === undefined) return rankStep
  if (above === undefined) return (below as number) - rankStep
  if (below === undefined) return above + rankStep
  return (above + below) / 2
}

/** The column's cards without the moving one. */
export function without<Item extends Keyed>(cards: readonly Item[], id: string): Item[] {
  return cards.filter((card) => card.id !== id)
}

/** The target of card `id` at `spot` (index clamped) among the column's other cards. */
export function aim<Item extends Keyed>(cards: readonly Item[], id: string, spot: Spot): Target {
  const others = without(cards, id)
  const index = Math.max(0, Math.min(spot.index, others.length))
  return { column: spot.column, index, before: others[index - 1]?.id, after: others[index]?.id }
}

/**
 * Where a target is in the column's cards now: under the card it was aimed below (none: the top),
 * else above the card it was aimed above, else at its index. A card another user puts into the
 * column moves the index, never the spot between the neighbours the user picked.
 */
export function resolve<Item extends Keyed>(cards: readonly Item[], id: string, target: Target): Target {
  const others = without(cards, id)
  const at = (key: string | undefined): number => (key === undefined ? -1 : others.findIndex((card) => card.id === key))
  const above = at(target.before)
  const below = at(target.after)
  const index = target.before === undefined ? 0 : above >= 0 ? above + 1 : below >= 0 ? below : target.index
  return aim(cards, id, { column: target.column, index })
}

/**
 * Where dropping card `id` at `spot` lands, computed from the target column's cards. `end`: the highest rank that is
 * loaded, where not all cards are. What is not loaded stands behind it, so nothing put at the end goes further.
 */
export function place<Item extends Keyed>(cards: readonly Item[], id: string, spot: Spot, rankOf: (item: Item) => number, end?: number): Placement {
  const target = aim(cards, id, spot)
  const others = without(cards, id)
  const above = others[target.index - 1]
  const below = others[target.index]
  const over = above === undefined ? undefined : rankOf(above)
  // Behind the last one that is loaded there may be one right after it: as close as can be.
  const behind = end === undefined || over === undefined ? end : Math.max(end, over + 2)
  return { ...target, rank: rankBetween(over, below === undefined ? behind : rankOf(below)) }
}

/** The spot of a card in a column whose order is not for people to change: after all that come before it. */
export function settle<Item extends Keyed>(cards: readonly Item[], item: Item, column: string, orderOf: (item: Item) => number): Spot {
  return { column, index: without(cards, item.id).filter((card) => orderOf(card) < orderOf(item)).length }
}

export function sameSpot(left: Spot, right: Spot): boolean {
  return left.column === right.column && left.index === right.index
}

/** The columns' cards with the lifted one where it is aimed: what the counts and sums in the headers say meanwhile. */
export function standing<Item extends Keyed>(grouped: ReadonlyMap<string, Item[]>, lift: Lift | null, lifted: Item | undefined): ReadonlyMap<string, Item[]> {
  if (!lift || !lifted) return grouped
  return new Map([...grouped].map(([key, cards]) => {
    const others = without(cards, lift.id)
    return [key, key === lift.to.column ? [...others, lifted] : others]
  }))
}

/** The spot a key moves a lifted card to; undefined for a key that does not move it. */
export function step(columns: readonly string[], counts: ReadonlyMap<string, number>, lift: Lift, key: string): Spot | undefined {
  // counts are per column without the moving card: a column has `count + 1` spots.
  const { column, index } = lift.to
  const last = (name: string): number => counts.get(name) ?? 0
  const at = columns.indexOf(column)
  switch (key) {
    case 'ArrowUp': return { column, index: Math.max(0, index - 1) }
    case 'ArrowDown': return { column, index: Math.min(last(column), index + 1) }
    case 'Home': return { column, index: 0 }
    case 'End': return { column, index: last(column) }
    case 'ArrowLeft':
    case 'ArrowRight': {
      const next = columns[at + (key === 'ArrowLeft' ? -1 : 1)]
      return next === undefined ? lift.to : { column: next, index: Math.min(index, last(next)) }
    }
    default: return undefined
  }
}

/** Where an arrow goes from one card to another: up and down in the column, across to the nearest column that has cards, at the same height. */
export function neighbour(columns: readonly (readonly string[])[], id: string, key: string): string | undefined {
  const at = columns.findIndex((ids) => ids.includes(id))
  const ids = columns[at]
  if (!ids) return undefined
  const index = ids.indexOf(id)
  switch (key) {
    case 'ArrowUp': return ids[index - 1]
    case 'ArrowDown': return ids[index + 1]
    case 'Home': return ids[0]
    case 'End': return ids.at(-1)
    case 'ArrowLeft':
    case 'ArrowRight': {
      const beside = (key === 'ArrowLeft' ? columns.slice(0, at).reverse() : columns.slice(at + 1)).find((other) => other.length > 0)
      return beside?.[Math.min(index, beside.length - 1)]
    }
    default: return undefined
  }
}

/**
 * What a column renders while a card is lifted (`lift.to` resolved against `cards`). Keyboard: the
 * card itself at its target spot. Pointer: the placeholder at the target spot, and the card kept
 * hidden where the list has it (`origin`), so the element the pointer went down on stays mounted.
 */
export function entries<Item extends Keyed>(cards: readonly Item[], column: string, lift: Lift | null, lifted: Item | undefined): Entry<Item>[] {
  const drawn = lift && lifted ? withGap(cards, { ids: [lift.id], by: lift.mode }, lift.to.column === column ? lift.to.index : undefined, [lifted]) : withGap(cards, null, undefined, [])
  return drawn.map((entry) => (entry.kind === 'gap' ? { kind: 'placeholder' } : { kind: 'card', item: entry.item, origin: entry.hidden }))
}
