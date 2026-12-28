// The order of the tiles. A wide one takes two columns; where it does not fit into what is left of a
// row, the next narrow one of the group goes first. So the rows are full, and what stands next to
// each other on the screen also follows each other for the keyboard.
import type { Entry } from './types'

/**
 * How much of a row a tile takes, in halves of a column: a page half a row, so that two stand beside
 * each other, a wide piece two columns.
 */
export const span = ({ wide, tier }: Pick<Entry, 'wide' | 'tier'>, columns: number): number =>
  columns === 1 ? 2 : tier === 'page' ? columns : wide ? 4 : 2

export function packed<Item extends Pick<Entry, 'wide' | 'tier' | 'preview'>>(items: readonly Item[], columns: number): Item[] {
  // What draws nothing has no picture: such tiles are words, and stand together behind the others.
  const left = [...items].sort((a, b) => Number(b.preview) - Number(a.preview))
  const out: Item[] = []
  let free = columns * 2
  while (left.length > 0) {
    const at = left.findIndex(item => span(item, columns) <= free)
    if (at < 0) { free = columns * 2; continue }
    const [item] = left.splice(at, 1)
    out.push(item!)
    free -= span(item!, columns)
    if (free === 0) free = columns * 2
  }
  return out
}

/** What a search found: the best answer first, whatever it looks like, and the others as they fill the rows. */
export function ranked<Item extends Pick<Entry, 'wide' | 'tier' | 'preview'>>(items: readonly Item[], columns: number): Item[] {
  const [best, ...others] = items
  return best && !best.preview ? [best, ...packed(others, columns)] : packed(items, columns)
}

/** How many columns of at least `least` pixels fit. */
export const columnsIn = (width: number, least: number, gap: number, most: number): number => Math.max(1, Math.min(most, Math.floor((width + gap) / (least + gap))))
