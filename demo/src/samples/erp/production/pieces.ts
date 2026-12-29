// What somebody has counted at a machine and not reported yet, by order and step: looking at the parts of
// another step, or at another order, takes nothing of it away.
import { reactive } from 'vue'
import type { Op } from '../data/model'
import { kept } from '../kept'
import { round, sum } from '../rules/plan'
import type { MakingStep, Need } from '../world/hall'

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

/** The step as it stands with what was counted at it and has not arrived yet: the pieces, and the parts that are built in or spoiled. */
export function withCounted(step: MakingStep, counted: readonly { good: number; scrap: number }[]): MakingStep {
  if (counted.length === 0) return step
  const [good, scrap] = [sum(counted, (each) => each.good), sum(counted, (each) => each.scrap)]
  return { ...step, made: step.made + good, scrapped: step.scrapped + scrap, enough: Math.max(step.made + good, step.enough - scrap), needs: step.needs.map((need) => taken(need, good, scrap)) }
}
/** From the first place on, as the parts are fetched. */
function taken(need: Need, good: number, scrap: number): Need {
  const quantity = round(need.quantity - need.per * good)
  if (need.at !== 'racks') return { ...need, quantity }
  let out = need.per * (good + scrap)
  const places = need.places.flatMap((place) => {
    const from = Math.min(place.quantity, out)
    out -= from
    return from === place.quantity ? [] : [{ ...place, quantity: round(place.quantity - from) }]
  })
  return { ...need, quantity, places, missing: Math.max(0, round(quantity - sum(places, (place) => place.quantity))) }
}
