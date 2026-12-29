// Why an order ships on its day: each of its lines with the work it goes through, the parts that work
// still waits for and where they come from, or the places its goods lie in.
import { bomOf } from '../data/catalogue'
import type { Op, SalesLine, SalesOrder, State } from '../data/model'
import { allot, claimsOn, type Share } from './allot'
import { coverage, plan, type Forecast } from './plan'

/** Something that is not all there yet. */
export interface Missing {
  item: string; op: Op
  needed: number; here: number; comes: Share[]
  /** On no order yet; bought today it is here on `day`. */
  open: number
  day: number
}
export interface ChainLine {
  line: SalesLine
  /** The production order it is made in. */
  made: Forecast | undefined
  ship: number; late: number
  missing: Missing[]
  /** How many other parts there are, all of them here. */
  complete: number
  /** Where goods from stock lie. */
  places: string[]
}

const missingOf = (state: State, item: string, order: string): Missing[] => allot(coverage(state, item))
  .filter(({ demand, here }) => demand.order === order && here < demand.quantity)
  .map(({ demand, here, comes, open }) => ({ item, op: demand.op, needed: demand.quantity, here, comes, open, day: demand.covered }))

export function chainOf(state: State, order: SalesOrder): ChainLine[] {
  const forecasts = new Map(plan(state).production.map((each) => [each.order.id, each]))
  return order.lines.filter((line) => !line.gone).map((line) => {
    const wish = line.promised ?? order.promised ?? 0
    const made = line.made === undefined ? undefined : forecasts.get(line.made)
    if (made === undefined) {
      const missing = missingOf(state, line.item, order.id)
      const ship = Math.max(0, ...missing.map((each) => each.day))
      const places = state.bins.filter((bin) => bin.item === line.item && claimsOn(state, bin).some((claim) => claim.order === order.id)).map((bin) => bin.id)
      return { line, made, ship, late: Math.max(0, ship - wish), missing, complete: 0, places }
    }
    const parts = bomOf(line.item)
    // The last to come stands last: that is the one the step waits for.
    const missing = parts.flatMap((part) => missingOf(state, part.part, made.order.id)).sort((left, right) => left.day - right.day)
    return { line, made, ship: made.ship, late: Math.max(0, made.ship - wish), missing, complete: parts.length - missing.length, places: [] }
  })
}
