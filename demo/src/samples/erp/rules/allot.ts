// Which piece in the rack and which delivery is meant for whom. The plan serves the earliest need
// first; laid along one line, stock first and then each delivery, every need gets its stretch of it.
import type { Bin, State } from '../data/model'
import { coverage, round, sum, type Coverage, type Demand } from './plan'

/** A part of a delivery. */
export interface Share { source: string; day: number; quantity: number }
export interface Allotment {
  demand: Demand
  /** Lies in the hall for it already. */
  here: number
  comes: Share[]
  /** On no order yet. */
  open: number
}

/** How much two stretches of the line have in common. */
const common = (from: number, to: number, start: number, end: number): number => round(Math.max(0, Math.min(to, end) - Math.max(from, start)))

export function allot({ stock, supplies, demands }: Coverage): Allotment[] {
  let claimed = 0
  return demands.map((demand) => {
    const from = claimed
    const to = claimed = round(claimed + demand.quantity)
    const here = common(from, to, 0, stock)
    let at = stock
    const comes = supplies.flatMap(({ source, day, quantity }): Share[] => {
      const start = at
      at = round(at + quantity)
      const share = common(from, to, start, at)
      return share > 0 ? [{ source, day, quantity: share }] : []
    })
    return { demand, here, comes, open: round(demand.quantity - here - sum(comes, (share) => share.quantity)) }
  })
}

export interface Claim { order: string; quantity: number; day: number }
/** Who gets what lies in a place: the oldest lot goes first, to whoever needs it first. What waits for its release, or lies in the other building, is nobody's yet. */
export function claimsOn(state: State, bin: Bin): Claim[] {
  if (bin.warehouse !== 'hall2' || bin.state !== 'free') return []
  const oldest = state.bins.filter((each) => each.item === bin.item && each.warehouse === 'hall2' && each.state === 'free').sort((left, right) => left.since - right.since)
  const start = sum(oldest.slice(0, oldest.findIndex((each) => each.id === bin.id)), (each) => each.quantity)
  let claimed = 0
  return coverage(state, bin.item).demands.flatMap((demand) => {
    const from = claimed
    claimed = round(claimed + demand.quantity)
    const quantity = common(from, claimed, start, round(start + bin.quantity))
    return quantity > 0 ? [{ order: demand.order, quantity, day: demand.need }] : []
  })
}
