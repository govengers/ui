// The commands as calls: dates in, dates out, the command's changes written into the tables. Every
// answer names what was done (for the message about it) and what that did to the promises; the undo
// token comes from the engine, which notes each row that a call touches.
import { customers, itemOf, items, language, suppliers } from '../data/catalogue'
import { ops, type Entry, type NoticeKind, type Tables } from '../data/model'
import * as buying from '../commands/buying'
import * as floor from '../commands/floor'
import * as planning from '../commands/planning'
import * as selling from '../commands/selling'
import * as store from '../commands/store'
import type { Draft } from '../rules/changes'
import { lateOrders, plan } from '../rules/plan'
import { Refused } from '../rules/refused'
import { effectOf, type Effect } from '../rules/shortages'
import type { FixKind } from '../rules/fixes'
import { Refusal } from '../../../fake/query'
import { amount, count, flag, listOf, nonEmpty, nullable, objectOf, oneOf, optional, text, time } from '../../../fake/rules'
import { worldOf, type Context as ContextOf } from '../../../fake/world'
import { tell, type NoticeRow } from './notices'
import { showPurchase, spoken, visitCalendar, type BinRow, type HistoryRow, type ItemRow, type ProductionRow, type PurchaseRow, type SalesRow, type SupplierRow } from './rows'

export interface Shown { sales: SalesRow; production: ProductionRow; purchases: PurchaseRow; suppliers: SupplierRow; items: ItemRow; bins: BinRow; history: HistoryRow; notices: NoticeRow }
export type Context = ContextOf<Tables, Shown>
const { call } = worldOf<Tables, Shown>()

/** `runsOut`: the names of the parts that are short because of it. `lateNow`: how many customer orders are late after it, for whatever reason. */
export interface Done { done: { kind: string; data: Entry['data'] }[]; effect: Effect & { runsOut: string[]; lateNow: number } }

/** In ms on the clock of the visit. */
const supplierAnswers = 40_000

const wished = { customer: oneOf(customers.map((customer) => customer.id)), reference: optional(text), wanted: nullable(time), lines: listOf({ item: oneOf(items.map((item) => item.id)), quantity: count, price: optional(amount) }) }
const wish = (wanted: string | null): number | null => (wanted === null ? null : day(wanted))

/** When it was done: what was counted without a line arrives later than that, never before it. */
const doneAt = (context: Context, at: string | undefined): string => (at !== undefined && at < context.now() ? at : context.now())
/** Runs a command against the tables and writes what it answers; a refusal says its reason and the facts of it. */
export function carryOut(context: Context, command: () => Draft, by = context.user, at = context.now()): Done {
  try {
    const before = plan(context.tables)
    const { changes } = command()
    const done: Done['done'] = []
    for (const change of changes) {
      if (change.table === 'history' && 'insert' in change) {
        const entry = { ...change.insert, id: context.id(), at, by }
        context.insert('history', entry)
        done.push({ kind: entry.kind, data: spoken(entry.data, visitCalendar()) })
      } else if ('insert' in change) context.insert(change.table, change.insert as never)
      else if ('remove' in change) context.remove(change.table, change.remove)
      else context.update(change.table, change.id, change.set as never)
    }
    const after = plan(context.tables)
    const effect = effectOf(before, after)
    return { done, effect: { ...effect, runsOut: effect.short.map((item) => itemOf(item).name), lateNow: lateOrders(after).orders.length } }
  } catch (error) {
    if (!(error instanceof Refused)) throw error
    throw new Refusal('conflict', { reason: error.reason, ...Object.fromEntries(Object.entries(spoken(error.data, visitCalendar())).map(([key, value]) => [key, String(value)])) })
  }
}
const day = (date: string): number => visitCalendar().dayOf(date)
const itemRule = oneOf(items.map((item) => item.id))
type Id = { id: string }

export const calls = {
  applyFixes: call({
    body: { item: itemRule, fixes: listOf({ key: oneOf(['release', 'transfer', 'express', 'second', 'later', 'order'] satisfies FixKind[]) }) },
    run: (context, _, { item, fixes }) => carryOut(context, () => planning.applyFixes(context.tables, { item, fixes: fixes.map((fix) => fix.key) })),
  }),
  promiseNewDates: call({
    body: { orders: listOf({ id: nonEmpty, promised: time, was: optional(time), ships: optional(time) }) },
    run: (context, _, { orders }) => carryOut(context, () => planning.promiseNewDates(context.tables, { orders: orders.map(({ id, promised, was, ships }) => ({ id, day: day(promised), was: was === undefined ? undefined : day(was), ships: ships === undefined ? undefined : day(ships) })) })),
  }),
  moveOperation: call({
    body: { op: oneOf(ops), day: time },
    run: (context, { id }: Id, body) => carryOut(context, () => planning.moveOperation(context.tables, { id, op: body.op, day: day(body.day) })),
  }),
  releaseProduction: call({ body: { orders: listOf({ id: nonEmpty }) }, run: (context, _, { orders }) => carryOut(context, () => planning.releaseProduction(context.tables, { ids: orders.map(({ id }) => id) })) }),

  startOperation: call({ run: (context, { id }: Id) => carryOut(context, () => floor.startOperation(context.tables, { id }, context.now())) }),
  pauseOperation: call({ body: { reason: optional(text) }, run: (context, { id }: Id, { reason = '' }) => carryOut(context, () => floor.pauseOperation(context.tables, { id, reason }, context.now())) }),
  reportPieces: call({
    body: { op: optional(oneOf(ops)), good: amount, scrap: amount, reason: optional(text), at: optional(time) },
    run: (context, { id }: Id, { op, good, scrap, reason = '', at }) => carryOut(context, () => floor.reportPieces(context.tables, { id, op, good, scrap, reason }, doneAt(context, at)), context.user, doneAt(context, at)),
  }),

  placePurchase: call({
    body: { supplier: oneOf(suppliers.map((supplier) => supplier.id)), lines: listOf({ item: itemRule, quantity: amount }) },
    run: (context, _, { supplier, lines }) => carryOut(context, () => buying.placePurchase(context.tables, { supplier, lines, by: context.user })),
  }),
  approvePurchase: call({ run: (context, { id }: Id) => carryOut(context, () => buying.approvePurchase(context.tables, { id })) }),
  returnPurchase: call({ body: { reason: text }, run: (context, { id }: Id, { reason }) => carryOut(context, () => buying.returnPurchase(context.tables, { id, reason })) }),
  finishService: call({ run: (context, { id }: Id) => carryOut(context, () => buying.finishService(context.tables, { id }, context.now())) }),
  /** The supplier answers a moment later, to Tamara, who writes it down. */
  askEarlierDate: call({
    run(context, { id }: Id) {
      const answer = carryOut(context, () => {
        const order = context.tables.purchases.find((each) => each.id === id)
        // One question has one answer: the second would come after the first and say something else.
        if (order !== undefined && showPurchase(context)(order).askedAt !== null) throw new Refused('asked', { supplier: order.supplier })
        return buying.askEarlierDate(context.tables, { id })
      })
      context.after(supplierAnswers, () => {
        if (context.tables.purchases.find((order) => order.id === id)?.status !== 'ordered') return
        const { kind, data } = carryOut(context, () => buying.answerDate(context.tables, { id }), 'tamara').done[0]!
        tell(context, { what: kind as NoticeKind, about: data, kind: 'delivery', route: kind === 'offers' ? `/?part=${data['item']}` : `/purchasing?tab=open&item=${id}` })
      })
      return answer
    },
  }),

  registerArrival: call({ body: { dock: count }, run: (context, { id }: Id, { dock }) => carryOut(context, () => store.registerArrival(context.tables, { id, dock }, context.now())) }),
  bookReceipt: call({
    body: { counted: listOf({ item: itemRule, bin: nonEmpty, quantity: amount, damaged: flag }), closed: optional(listOf({ item: itemRule })), at: optional(time) },
    run: (context, { id }: Id, { counted, closed = [], at }) => carryOut(context, () => store.bookReceipt(context.tables, { id, counted, closed: closed.map(({ item }) => item) }), context.user, doneAt(context, at)),
  }),
  releaseInspection: call({ body: { bin: nonEmpty }, run: (context, _, { bin }) => carryOut(context, () => store.releaseInspection(context.tables, { bin })) }),
  moveStock: call({ body: { from: nonEmpty, to: nonEmpty, quantity: amount }, run: (context, _, body) => carryOut(context, () => store.moveStock(context.tables, body)) }),
  correctStock: call({ body: { bin: nonEmpty, item: optional(nonEmpty), quantity: amount, before: optional(amount), reason: text }, run: (context, _, body) => carryOut(context, () => store.correctStock(context.tables, body)) }),

  /** A new draft without an `id`; its number is in `done`. */
  saveSalesOrder: call({
    body: { id: optional(nonEmpty), ...wished },
    run: (context, _, { wanted, ...order }) => carryOut(context, () => selling.saveSalesOrder(context.tables, { ...order, wanted: wish(wanted), by: context.user })),
  }),
  /** With `order` what stands in the form is saved first, all in one step; a new order has no `id`. With `dates` it is refused when the plan can no longer hold just those. */
  confirmSalesOrder: call({
    body: { choice: oneOf(['all', 'split', 'wish']), dates: optional(listOf({ day: time })), order: optional(objectOf(wished)) },
    run: (context, { id }: Partial<Id>, { choice, dates, order }) => carryOut(context, () => selling.confirmSalesOrder(context.tables, { id, choice, days: dates?.map((each) => day(each.day)), content: order && { ...order, wanted: wish(order.wanted), by: context.user } })),
  }),
  shipSalesOrder: call({ run: (context, { id }: Id) => carryOut(context, () => selling.shipSalesOrder(context.tables, { id })) }),
  cancelSalesOrder: call({ run: (context, { id }: Id) => carryOut(context, () => selling.cancelSalesOrder(context.tables, { id })) }),

  /** Items have their names and the news come in the language somebody reads. */
  saveLanguage: call({
    body: { language: oneOf(['en', 'de']) },
    run(context, _, { language: next }) {
      if (language.value === next) return
      language.value = next
      context.update('people', context.user, { language: next })
    },
  }),
  deletePhoto: call({ removes: 'photos', run: (context, { id }: Id) => void context.remove('photos', id) }),
  markNoticeRead: call({
    upserts: 'notices',
    run(context, { id }: Id) {
      context.update('notices', id, { readAt: context.get('notices', id).readAt ?? context.now() })
      return context.shown('notices', id)
    },
  }),
  markNoticeUnread: call({
    upserts: 'notices',
    run(context, { id }: Id) {
      context.update('notices', id, { readAt: null })
      return context.shown('notices', id)
    },
  }),
  markAllNoticesRead: call({
    run(context) {
      for (const { id } of context.tables.notices.filter((notice) => notice.readAt === null)) context.update('notices', id, { readAt: context.now() })
    },
  }),
}
