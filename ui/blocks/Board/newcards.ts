// New cards on their way: each stands in its column from the moment it is written until the server has
// answered, and each gets a place above the one before, also while none of them is there yet.
import { shallowReactive } from 'vue'
import { rankStep, type Placement } from './board'

/** Written, and not answered yet. */
export interface NewCard {
  id: number
  title: string
}

/** After an answer, the card from the server may still take as long as this to come in, in ms. */
const settles = 200

export function useNewCards(create: (title: string, placement: Placement) => Promise<unknown>, top: (column: string) => Placement) {
  const coming = shallowReactive(new Map<string, readonly NewCard[]>())
  /** The rank given last, per column. */
  const given = new Map<string, number>()
  const answered = new Map<string, number>()
  let made = 0

  async function make(title: string, column: string): Promise<void> {
    const place = top(column)
    // Never the same twice: between two equal ranks nothing can be put.
    const rank = Math.min(place.rank, (given.get(column) ?? Infinity) - rankStep)
    given.set(column, rank)
    const card: NewCard = { id: (made += 1), title }
    coming.set(column, [card, ...(coming.get(column) ?? [])])
    try {
      await create(title, { ...place, rank })
    } finally {
      answered.set(column, performance.now())
      coming.set(column, coming.get(column)!.filter((other) => other !== card))
    }
  }

  return {
    make,
    in: (column: string): readonly NewCard[] => coming.get(column) ?? [],
    /** A card that comes into this column now takes the place of one that stood there already. */
    awaited: (column: string): boolean => (coming.get(column)?.length ?? 0) > 0 || performance.now() - (answered.get(column) ?? -Infinity) < settles,
  }
}
