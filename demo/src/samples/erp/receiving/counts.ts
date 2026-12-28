// What somebody has counted at the dock and not booked in yet. It belongs to the application, not to a
// page: whoever looks something up in Stock comes back to the same count, and what could not be sent
// waits here until there is a connection again.
import { reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveStatus } from '@/api/vue'
import { errorText } from '../../../../../ui/submit'
import { useSample } from '../../sample'
import { useCommands } from '../commands'
import type { Counted } from '../commands/store'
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
/** A count that is on its way, and why it was not taken, if it was refused. */
export interface Booking { body: { counted: Counted[]; rest: 'later' | 'close' }; refused?: string }
interface Counts { counts: Record<string, Count>; waiting: Record<string, Booking> }

const kept = new WeakMap<object, Counts>()
export function useCounts(): Counts {
  const sample = useSample()
  const known = kept.get(sample) ?? reactive<Counts>({ counts: {}, waiting: {} })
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

/** Once, in the frame: sends what waits as soon as the connection is back. */
export function useOutbox(): void {
  const { t } = useI18n()
  const { waiting } = useCounts()
  const send = useCommands()
  const status = useLiveStatus()
  watch(status, async (now) => {
    if (now !== 'open') return
    for (const [id, booking] of Object.entries(waiting)) {
      if (booking.refused !== undefined) continue
      try {
        await send('bookReceipt', { id, body: booking.body, onFailure: 'throw' })
        delete waiting[id]
      } catch (failure) {
        booking.refused = errorText(failure, t)
      }
    }
  })
}
