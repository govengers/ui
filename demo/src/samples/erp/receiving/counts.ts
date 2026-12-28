// What somebody has counted at the dock and not booked in yet. It belongs to the application, not to a
// page: whoever looks something up in Stock comes back to the same count. What could not be sent waits
// in the outbox.
import { reactive } from 'vue'
import { useSample } from '../../sample'
import type { Delivery } from '../world/incoming'

export interface LineCount {
  /** What was still to come when the count began; with another number it begins anew. */
  of: number
  quantity: number | null
  /** Somebody has looked at it and said that it is right. */
  checked: boolean
  damaged: boolean; bad: number | null
  /** Places chosen by hand, in place of those that suggest themselves. */
  chosen: string[]; blocked?: string | undefined
}
export interface Count { lines: Record<string, LineCount>; open: string | null; rest: 'later' | 'close' }
interface Counts { counts: Record<string, Count> }

const kept = new WeakMap<object, Counts>()
export function useCounts(): Counts {
  const sample = useSample()
  const known = kept.get(sample) ?? reactive<Counts>({ counts: {} })
  kept.set(sample, known)
  return known
}

/** A count begins at what was ordered: most deliveries are right, and then nobody types a number. */
export function countOf({ counts }: Counts, { id, lines }: Delivery): Count {
  const count = counts[id] ??= { lines: {}, open: null, rest: 'later' }
  const open = lines.filter((line) => line.open > 0)
  for (const line of open) {
    if (count.lines[line.item]?.of !== line.open) count.lines[line.item] = { of: line.open, quantity: line.open, checked: false, damaged: false, bad: null, chosen: [] }
  }
  if (!open.some((line) => line.item === count.open)) count.open = open[0]?.item ?? null
  return counts[id]
}
