// The order of the tiles. A wide one takes two columns; where it does not fit into what is left of a
// row, the next narrow one of the group goes first, and in three columns two wide ones may share a row.
// So the rows are full, and what stands next to each other on the screen also follows each other for the keyboard.
import type { Entry } from './types'

type Tile = Pick<Entry, 'wide' | 'tier' | 'preview'>
/** A tile with the part of a row it gets, in halves of a column. */
export interface Placed<Item> { item: Item; span: number }

/**
 * How much of a row a tile takes, in halves of a column: a page half a row, so that two stand beside
 * each other, a wide piece two columns.
 */
const span = ({ wide, tier }: Tile, columns: number): number =>
  columns === 1 ? 2 : tier === 'page' ? columns : wide ? 4 : 2

export function packed<Item extends Tile>(items: readonly Item[], columns: number): Placed<Item>[] {
  // What draws nothing has no picture: such tiles are words, and stand together behind the others.
  const [drawn, words] = [items.filter(({ preview }) => preview), items.filter(({ preview }) => !preview)]
  return [...(columns === 3 ? inThree(drawn) : inTurn(drawn, columns)), ...inTurn(words, columns)]
}

function inTurn<Item extends Tile>(items: readonly Item[], columns: number): Placed<Item>[] {
  const left = [...items]
  const out: Placed<Item>[] = []
  let free = columns * 2
  while (left.length > 0) {
    const at = left.findIndex(item => span(item, columns) <= free)
    if (at < 0) { free = columns * 2; continue }
    const [item] = left.splice(at, 1)
    out.push({ item: item!, span: span(item!, columns) })
    free -= span(item!, columns)
    if (free === 0) free = columns * 2
  }
  return out
}

/**
 * Two columns of three leave one free, and a group may have more wide tiles than narrow ones to put there.
 * So a row is a wide one and a narrow one, three narrow ones, or two wide ones with half of it each, as
 * pages have it: mixed so that the least stays empty, and what ends short stands last.
 */
function inThree<Item extends Tile>(items: readonly Item[]): Placed<Item>[] {
  const isBig = (item: Item): boolean => span(item, 3) > 2
  const [big, small] = [items.filter(isBig), items.filter(item => !isBig(item))]
  const wide = big.filter(({ tier }) => tier !== 'page')
  const empty = (mixed: number): number => ((big.length - mixed) % 2) * 2 + ((3 - ((small.length - mixed) % 3)) % 3) * 2
  let mixed = Math.min(wide.length, small.length)
  for (let fewer = mixed - 1; fewer >= 0; fewer -= 1) if (empty(fewer) < empty(mixed)) mixed = fewer
  const beside = wide.slice(0, mixed)
  const rows = [
    ...beside.map((item, index) => [item, small[index]!]),
    ...inRowsOf(2, big.filter(item => !beside.includes(item))),
    ...inRowsOf(3, small.slice(mixed)),
  ].map(row => {
    const shared = row.length === 2 && row.every(isBig)
    return row.sort((a, b) => items.indexOf(a) - items.indexOf(b)).map(item => ({ item, span: shared ? 3 : span(item, 3) }))
  })
  // The first one stays first: it is the best answer of a search.
  const last = (row: readonly Placed<Item>[]): boolean => row[0]!.item !== items[0] && row.reduce((sum, { span }) => sum + span, 0) < 6
  return rows.sort((a, b) => Number(last(a)) - Number(last(b)) || items.indexOf(a[0]!.item) - items.indexOf(b[0]!.item)).flat()
}
const inRowsOf = <Item>(size: number, items: readonly Item[]): Item[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size))

/** What a search found: the best answer first, whatever it looks like, and the others as they fill the rows. */
export function ranked<Item extends Tile>(items: readonly Item[], columns: number): Placed<Item>[] {
  const [best, ...others] = items
  return best && !best.preview ? [{ item: best, span: columns * 2 }, ...packed(others, columns)] : packed(items, columns)
}

/** How many columns of at least `least` pixels fit. */
export const columnsIn = (width: number, least: number, gap: number, most: number): number => Math.max(1, Math.min(most, Math.floor((width + gap) / (least + gap))))
