// What somebody has counted at a machine and not reported yet, by order and step: looking at the parts of
// another step, or at another order, takes nothing of it away.
import { reactive } from 'vue'
import type { Op } from '../data/model'
import { kept } from '../kept'

export interface Pieces {
  /** Undefined while nobody has changed it: all that is left is offered, and goes along with what others report. */
  good: number | null | undefined
  scrap: number | null
  reason: string | null
}
const none = (): Pieces => ({ good: undefined, scrap: 0, reason: null })

const useAll = kept(() => reactive<Record<string, Pieces>>({}))
/** The count of one step, and what clears it once it is reported: only what is still as it was sent. */
export function usePieces(order: string, op: Op): { pieces: Pieces; sent: () => () => void } {
  const all = useAll()
  all[`${order} ${op}`] ??= none()
  const pieces = all[`${order} ${op}`]!
  return {
    pieces,
    sent() {
      const before = JSON.stringify(pieces)
      return () => { if (JSON.stringify(pieces) === before) Object.assign(pieces, none()) }
    },
  }
}
