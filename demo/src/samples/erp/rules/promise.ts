// The earliest date a new order can ship: its parts from what is free, then what can still be bought,
// then a day at assembly with room for it. And the choices that come out of it: all together, a part
// of it on the wished day, or the wished day against the plan.
import { bomOf, centres, hoursPer, isMade, itemOf } from '../data/catalogue'
import { ops, type Op, type ProductionOrder, type SalesLine, type State } from '../data/model'
import { nextId, Draft } from './changes'
import { coverage, plan, round } from './plan'

export interface Needed { part: string; day: number }
export interface Promise { ship: number; assemble: number; waitsFor: Needed[] }

/** The day from which so much of an item is free for good, beside everything that is planned already. */
function freeFrom(state: State, item: string, need: number): number {
  const lead = itemOf(item).lead ?? 0
  const { balance } = coverage(state, item)
  const day = balance.findIndex((_, from) => Math.min(...balance.slice(from)) >= need)
  return day < 0 || day > lead ? lead : day
}

export function promise(state: State, item: string, quantity: number): Promise {
  const waitsFor = bomOf(item).map((line) => ({ part: line.part, op: line.op, day: freeFrom(state, line.part, round(line.per * quantity)) }))
  const at = (op: Op): number => Math.max(0, ...waitsFor.filter((wait) => wait.op === op).map((wait) => wait.day))
  const saw = Math.max(1, at('saw'))
  const coat = Math.max(saw + 2, at('coat'))
  let assemble = Math.max(coat + 1, at('assemble'))
  const { load } = plan(state)
  const room = centres.find((centre) => centre.op === 'assemble')!.hours
  const hours = quantity * hoursPer(item, 'assemble')
  while (hours <= room && (load.find((cell) => cell.op === 'assemble' && cell.day === assemble)?.hours ?? 0) + hours > room) assemble += 1
  return { ship: assemble + 2, assemble, waitsFor: waitsFor.map(({ part, day }) => ({ part, day })).sort((left, right) => right.day - left.day) }
}

const firstDays = (assemble: number): ProductionOrder['day'] => Object.fromEntries(ops.map((op, index) => [op, assemble - 3 + index])) as ProductionOrder['day']

type Wish = Pick<SalesLine, 'item' | 'quantity' | 'price'>
/** Puts a production order for each line that is made into the plan; answers the lines with their numbers and the day all of it can leave. */
export function book(draft: Draft, order: string, lines: readonly Wish[]): { lines: SalesLine[]; ship: number; waitsFor: Needed[] } {
  let ship = 0
  let waitsFor: Needed[] = []
  const booked = lines.map((line): SalesLine => {
    if (!isMade(line.item)) {
      const day = freeFrom(draft.state, line.item, line.quantity)
      if (day >= ship) [ship, waitsFor] = [day, day > 0 ? [{ part: line.item, day }] : waitsFor]
      return { item: line.item, quantity: line.quantity, price: line.price }
    }
    const answer = promise(draft.state, line.item, line.quantity)
    if (answer.ship >= ship) [ship, waitsFor] = [answer.ship, answer.waitsFor]
    const id = nextId('MO', draft.state.production)
    draft.add({ table: 'production', insert: { id, item: line.item, quantity: line.quantity, order, day: firstDays(answer.assemble), made: { saw: 0, weld: 0, coat: 0, assemble: 0, pack: 0 }, released: false } })
    return { item: line.item, quantity: line.quantity, price: line.price, made: id }
  })
  return { lines: booked, ship, waitsFor }
}

export type Choice = 'all' | 'split' | 'wish'
export interface Offer { choice: Choice; deliveries: { day: number; pieces: number }[] }
export interface Offers { ship: number; waitsFor: Needed[]; offers: Offer[] }

const pieces = (lines: readonly Wish[]): number => lines.filter((line) => isMade(line.item)).reduce((total, line) => total + line.quantity, 0)
/** So many of the made pieces now, the rest later; what comes from stock goes with the first truck. */
export function splitAt(lines: readonly Wish[], first: number): [Wish[], Wish[]] {
  let left = first
  const now: Wish[] = []
  const later: Wish[] = []
  for (const line of lines) {
    const take = isMade(line.item) ? Math.min(left, line.quantity) : line.quantity
    if (isMade(line.item)) left -= take
    if (take > 0) now.push({ ...line, quantity: take })
    if (take < line.quantity) later.push({ ...line, quantity: line.quantity - take })
  }
  return [now, later]
}

/** The largest first delivery that makes the wished day. */
function largestBy(state: State, lines: readonly Wish[], wanted: number): number | undefined {
  for (let first = pieces(lines) - 1; first > 0; first--) if (book(new Draft(state), '', splitAt(lines, first)[0]).ship <= wanted) return first
  return undefined
}

export function offersFor(state: State, lines: readonly Wish[], wanted: number | null): Offers {
  const { ship, waitsFor } = book(new Draft(state), '', lines)
  const all = pieces(lines)
  // Sooner than it is wanted is no use to anybody.
  const offers: Offer[] = [{ choice: 'all', deliveries: [{ day: Math.max(ship, wanted ?? 0), pieces: all }] }]
  if (wanted === null || ship <= wanted) return { ship, waitsFor, offers }
  const first = largestBy(state, lines, wanted)
  if (first !== undefined) {
    const draft = new Draft(state)
    const [now, later] = splitAt(lines, first)
    book(draft, '', now)
    offers.push({ choice: 'split', deliveries: [{ day: wanted, pieces: first }, { day: Math.max(wanted, book(draft, '', later).ship), pieces: all - first }] })
  }
  offers.push({ choice: 'wish', deliveries: [{ day: wanted, pieces: all }] })
  return { ship, waitsFor, offers }
}
