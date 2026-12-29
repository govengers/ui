// What the page of a sales order reads beside its row: why it ships on its day, and when it would ship
// with other quantities.
import { itemOf } from '../data/catalogue'
import type { State, Tables } from '../data/model'
import { saveSalesOrder } from '../commands/selling'
import { supplierOf } from '../rules/buying'
import { chainOf, type ChainLine, type Missing } from '../rules/chain'
import { plan } from '../rules/plan'
import { Refused } from '../rules/refused'
import { effectOf } from '../rules/shortages'
import { notFound } from '../../../fake/query'
import { showProduction, spoken, visitCalendar, type Step } from './rows'

interface Context { tables: Tables }

export interface Coming { id: string; quantity: number; day: string; /** Before the supplier moved it. */ was: string | null; supplier: string | null; dock: number | null }
export interface ShownMissing {
  item: string; name: string; unit: string; op: string; needed: number; here: number; missing: number
  /** The day all of it is there, and what is on no order yet. */
  day: string; open: number
  comes: Coming[]
}
export interface ShownChainLine {
  item: string; name: string; quantity: number; price: number; sum: number; made: string | null; /** Work on it has started: its quantity stays. */ begun: boolean
  ships: string; late: number; /** The day of its own, on an order that leaves with two trucks. */ promised: string | null
  /** The way through the hall; empty for goods from stock. */
  steps: Step[]
  missing: ShownMissing[]; complete: number; places: string[]
}

function coming(state: State, { source, day, quantity }: Missing['comes'][number]): Coming {
  const { dateOf } = visitCalendar()
  const order = state.purchases.find((each) => each.id === source)
  const line = order?.lines.find((each) => each.due === day)
  return { id: source, quantity, day: dateOf(day), was: line?.was === undefined ? null : dateOf(line.was), supplier: order === undefined ? null : supplierOf(order.supplier).name, dock: order?.status === 'arrived' ? order.dock ?? null : null }
}

export function chain(context: Context, { id }: { id: string }): ShownChainLine[] {
  const { tables } = context
  const { dateOf, span } = visitCalendar()
  const order = tables.sales.find((each) => each.id === id) ?? notFound()
  if (order.status !== 'confirmed') return []
  const show = showProduction(context)
  return chainOf(tables, order).map(({ line, made, ship, late, missing, complete, places }: ChainLine) => ({
    item: line.item, name: itemOf(line.item).name, quantity: line.quantity, price: line.price, sum: Math.round(line.quantity * line.price * 100) / 100, made: line.made ?? null, begun: (made?.order.made.saw ?? 0) > 0,
    ships: dateOf(ship), late: span(ship - late, ship), promised: line.promised === undefined ? null : dateOf(line.promised), steps: made === undefined ? [] : show(made.order).steps, complete, places,
    missing: missing.map((each) => ({
      item: each.item, name: itemOf(each.item).name, unit: itemOf(each.item).unit, op: each.op, needed: each.needed, here: each.here, missing: Math.round((each.needed - each.here) * 100) / 100,
      day: dateOf(each.day), open: each.open, comes: each.comes.map((share) => coming(tables, share)),
    })),
  }))
}

/** `WB-2000:6,PS-6:6`: the lines of an order in an address. */
export function linesFrom(text: string): { item: string; quantity: number; price: number }[] {
  return text.split(',').filter(Boolean).map((line) => {
    const [item = '', quantity = '0'] = line.split(':')
    return { item, quantity: Number(quantity), price: itemOf(item).price ?? 0 }
  }).filter((line) => line.quantity > 0)
}

export interface WouldShip {
  ships: string; late: number
  /** Other orders that would be on time again, or late, because of it. */
  onTime: string[]; lateNow: string[]
  /** Why it cannot be: `erp.refused.<reason>` with its facts. */
  refused: { reason: string; data: Record<string, string | number> } | null
}
/** When a confirmed order would ship with other quantities; nothing is changed by asking. */
export function wouldShip({ tables }: Context, { id, lines }: { id: string; lines: string }): WouldShip {
  const calendar = visitCalendar()
  const order = tables.sales.find((each) => each.id === id) ?? notFound()
  const before = plan(tables)
  const answer = (after: typeof before, refused: WouldShip['refused']): WouldShip => {
    const { ship, late, wish } = after.sales.find((each) => each.order.id === id)!
    const effect = effectOf(before, after)
    const others = (ids: readonly string[]): string[] => ids.filter((other) => other !== id)
    return { ships: calendar.dateOf(ship ?? 0), late: calendar.span(wish, wish + late), onTime: others(effect.onTime), lateNow: others(effect.late), refused }
  }
  try {
    return answer(plan(saveSalesOrder(tables, { id, customer: order.customer, wanted: order.wanted, by: order.by, lines: linesFrom(lines) }).state), null)
  } catch (error) {
    if (!(error instanceof Refused)) throw error
    return answer(before, { reason: error.reason, data: spoken(error.data, calendar) })
  }
}
