// The earliest date a new order can ship: its parts from what is free, then what can still be bought,
// then a day at assembly with room for it. What is more than a day's work is made one day after the
// other. And the choices that come out of it: all together, a part of it on the wished day, or the
// wished day against the plan.
import { bomOf, centres, hoursPer, isMade, itemOf } from '../data/catalogue'
import { ops, type Op, type ProductionOrder, type SalesLine, type State } from '../data/model'
import { nextId, Draft } from './changes'
import { coverage, round, sum } from './plan'

/** `open`: nobody has ordered it yet, the day is that of an order that goes out today. */
export interface Needed { part: string; day: number; open: boolean }
export interface Promise { ship: number; assemble: number; waitsFor: Needed[] }

/** The day from which so much of an item is free for good, beside everything that is planned already. */
function freeFrom(state: State, item: string, need: number): Omit<Needed, 'part'> {
  const lead = itemOf(item).lead ?? 0
  const { balance } = coverage(state, item)
  const day = balance.findIndex((_, from) => Math.min(...balance.slice(from)) >= need)
  return day < 0 || day > lead ? { day: lead, open: true } : { day, open: false }
}

/** So many pieces are a day's work at the work centre that takes longest for them: the most one production order has. */
export const dayOfWork = (item: string): number => Math.min(...centres.map(({ op, hours }) => Math.floor(hours / hoursPer(item, op))))

export function promise(state: State, item: string, quantity: number): Promise {
  const waitsFor = bomOf(item).map((line) => ({ part: line.part, op: line.op, ...freeFrom(state, line.part, round(line.per * quantity)) }))
  const at = (op: Op): number => Math.max(0, ...waitsFor.filter((wait) => wait.op === op).map((wait) => wait.day))
  const saw = Math.max(1, at('saw'))
  const coat = Math.max(saw + 2, at('coat'))
  let assemble = Math.max(coat + 1, at('assemble'))
  const room = centres.find((centre) => centre.op === 'assemble')!.hours
  const hoursOf = (order: Pick<ProductionOrder, 'item' | 'quantity'>): number => order.quantity * hoursPer(order.item, 'assemble')
  const taken = (day: number): number => sum(state.production.filter((order) => order.day.assemble === day), hoursOf)
  while (taken(assemble) > 0 && taken(assemble) + hoursOf({ item, quantity }) > room) assemble += 1
  return { ship: assemble + 2, assemble, waitsFor: waitsFor.map(({ part, day, open }) => ({ part, day, open })).sort((left, right) => right.day - left.day) }
}

const firstDays = (assemble: number): ProductionOrder['day'] => Object.fromEntries(ops.map((op, index) => [op, assemble - 3 + index])) as ProductionOrder['day']

type Wish = Pick<SalesLine, 'item' | 'quantity' | 'price'>
/** In days of work: 30 benches of which 12 fill a day are 12, 12 and 6. */
const byDay = (line: Wish): Wish[] => {
  const most = isMade(line.item) ? dayOfWork(line.item) : line.quantity
  return Array.from({ length: Math.ceil(line.quantity / most) }, (_, index) => ({ ...line, quantity: Math.min(most, line.quantity - index * most) }))
}
/**
 * Puts a production order for each day of work into the plan; answers the lines with their numbers and the day all of it can
 * leave. `waitsFor`: what the line waits for that decides the day, then whatever else has to be ordered for the others.
 */
export function book(draft: Draft, order: string, lines: readonly Wish[]): { lines: SalesLine[]; ship: number; waitsFor: Needed[] } {
  let ship = 0
  let waitsFor: Needed[] = []
  const toBuy = new Map<string, Needed>()
  const note = (parts: readonly Needed[]): void => { for (const part of parts) if (part.open && part.day >= (toBuy.get(part.part)?.day ?? 0)) toBuy.set(part.part, part) }
  // Two lines of one item are not both served from the same pieces.
  const sold = new Map<string, number>()
  const booked = lines.flatMap(byDay).map((line): SalesLine => {
    if (!isMade(line.item)) {
      const need = (sold.get(line.item) ?? 0) + line.quantity
      sold.set(line.item, need)
      const { day, open } = freeFrom(draft.state, line.item, need)
      note([{ part: line.item, day, open }])
      if (day >= ship) [ship, waitsFor] = [day, day > 0 ? [{ part: line.item, day, open }] : waitsFor]
      return { item: line.item, quantity: line.quantity, price: line.price }
    }
    const answer = promise(draft.state, line.item, line.quantity)
    note(answer.waitsFor)
    if (answer.ship >= ship) [ship, waitsFor] = [answer.ship, answer.waitsFor]
    const id = nextId('MO', draft.state.production)
    draft.add({ table: 'production', insert: { id, item: line.item, quantity: line.quantity, order, day: firstDays(answer.assemble), made: { saw: 0, weld: 0, coat: 0, assemble: 0, pack: 0 }, released: false } })
    return { item: line.item, quantity: line.quantity, price: line.price, made: id }
  })
  return { lines: booked, ship, waitsFor: [...waitsFor, ...[...toBuy.values()].filter(({ part }) => !waitsFor.some((each) => each.part === part))] }
}

/** The lines of an order by what was ordered: one item for one day at one price, however many production orders it has. */
export function ordered<Line extends { item: string; price?: number; promised?: unknown; gone?: unknown }>(lines: readonly Line[]): [Line, ...Line[]][] {
  const kindOf = ({ item, price, promised, gone }: Line): string => [item, price, promised, gone].join(' ')
  return [...new Set(lines.map(kindOf))].map((kind) => lines.filter((line) => kindOf(line) === kind) as [Line, ...Line[]])
}

export type Choice = 'all' | 'split' | 'wish'
export interface Delivery { day: number; /** Of what is made. */ pieces: number; /** Everything that is on this truck. */ lines: readonly Wish[] }
export interface Offer { choice: Choice; deliveries: Delivery[] }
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

/** The largest first delivery that makes the wished day: more pieces are never there sooner. */
function largestBy(state: State, lines: readonly Wish[], wanted: number): number | undefined {
  let [makes, fails] = [0, pieces(lines)]
  while (fails - makes > 1) {
    const first = Math.floor((makes + fails) / 2)
    if (book(new Draft(state), '', splitAt(lines, first)[0]).ship <= wanted) makes = first
    else fails = first
  }
  return makes === 0 ? undefined : makes
}

export function offersFor(state: State, lines: readonly Wish[], wanted: number | null): Offers {
  const { ship, waitsFor } = book(new Draft(state), '', lines)
  const all = pieces(lines)
  // Sooner than it is wanted is no use to anybody.
  const offers: Offer[] = [{ choice: 'all', deliveries: [{ day: Math.max(ship, wanted ?? 0), pieces: all, lines }] }]
  if (wanted === null || ship <= wanted) return { ship, waitsFor, offers }
  const first = largestBy(state, lines, wanted)
  if (first !== undefined) {
    const draft = new Draft(state)
    const [now, later] = splitAt(lines, first)
    book(draft, '', now)
    offers.push({ choice: 'split', deliveries: [{ day: wanted, pieces: first, lines: now }, { day: Math.max(wanted, book(draft, '', later).ship), pieces: all - first, lines: later }] })
  }
  offers.push({ choice: 'wish', deliveries: [{ day: wanted, pieces: all, lines }] })
  return { ship, waitsFor, offers }
}
