// The tables as every visit finds them: the rows of rows.ts, the catalogue, and what has happened so
// far, written from the same rows so that no line of a history says another day than its order.
import { plan } from '../rules/plan'
import { calendar } from '../rules/calendar'
import { totalOf } from '../rules/buying'
import { approvalLimit, customers, items, people, suppliers } from './catalogue'
import type { Entry, Notice, State, Tables } from './model'
import { bins, inspections, production, purchases, sales, transfers } from './rows'

/** When Jonas wrote an order down and when the customer confirmed it: day and time. */
const written: Readonly<Record<string, [number, string, number, string]>> = {
  'SO-4108': [-28, '10:12', -27, '09:30'], 'SO-4109': [-28, '14:05', -26, '08:55'], 'SO-4110': [-20, '09:48', -20, '13:12'], 'SO-4111': [-23, '11:20', -21, '10:41'], 'SO-4112': [-20, '15:02', -19, '09:06'],
  'SO-4113': [-18, '08:51', -18, '11:33'], 'SO-4114': [-18, '13:27', -16, '08:40'], 'SO-4122': [-6, '10:31', -6, '11:10'], 'SO-4123': [-5, '10:18', -5, '10:52'],
  'SO-4115': [-16, '09:12', -16, '14:30'], 'SO-4116': [-15, '10:05', -14, '08:48'], 'SO-4117': [-15, '13:20', -14, '11:15'], 'SO-4118': [-14, '09:40', -11, '10:02'],
  'SO-4119': [-11, '11:31', -10, '09:15'], 'SO-4121': [-6, '15:47', -5, '10:22'], 'SO-4124': [-6, '09:18', -5, '14:06'], 'SO-4125': [-5, '08:55', -5, '16:12'],
  'SO-4127': [-4, '10:44', -3, '09:27'], 'SO-4128': [-4, '13:08', -3, '11:50'], 'SO-4130': [-4, '15:33', -3, '15:02'], 'SO-4133': [-3, '08:39', -2, '10:17'],
  'SO-4139': [-2, '09:21', -1, '08:52'], 'SO-4141': [-1, '10:03', -1, '10:40'],
}
/** When Karim put an order on the truck. */
const gone: Readonly<Record<string, [number, string]>> = {
  'SO-4108': [-14, '10:20'], 'SO-4109': [-14, '10:24'], 'SO-4110': [-10, '11:30'], 'SO-4111': [-5, '09:15'], 'SO-4112': [-5, '13:40'], 'SO-4113': [-4, '10:05'], 'SO-4114': [-3, '14:10'], 'SO-4115': [-1, '13:45'], 'SO-4122': [-2, '15:20'], 'SO-4123': [-1, '13:50'],
}
/** When Tamara sent a purchase order, or asked for its approval. */
const bought: Readonly<Record<string, [number, string]>> = {
  'PO-3303': [-10, '09:26'], 'PO-3307': [-11, '10:14'], 'PO-3309': [-8, '08:51'], 'PO-3311': [-1, '11:37'], 'PO-3312': [-3, '14:20'], 'PO-3315': [-1, '11:42'],
  'PO-3318': [-1, '09:05'], 'PO-3321': [-3, '10:33'], 'PO-3324': [0, '07:48'], 'PO-3325': [-1, '15:20'], 'PO-3326': [-2, '11:05'],
}

export function seedTables(now: number): Tables {
  const { moment } = calendar(now)
  const state: State = structuredClone({ bins: [...bins], production: production(moment), sales: [...sales], purchases: purchases(moment), transfers: [...transfers], inspections: inspections(moment) })
  const history: Entry[] = []
  const entry = (day: number, clock: string, by: string, kind: string, records: string[], data: Entry['data'] = {}): void => void history.push({ id: `h-${String(history.length + 1).padStart(3, '0')}`, at: moment(day, clock), by, kind, records, data })

  for (const order of state.sales) {
    const at = written[order.id]
    if (order.status === 'draft') entry(-1, '14:26', order.by, 'drafted', [order.id])
    if (at === undefined) continue
    entry(at[0], at[1], order.by, 'drafted', [order.id])
    entry(at[2], at[3], order.by, 'confirmed', [order.id], { day: order.promised ?? 0 })
    const left = gone[order.id]
    if (left !== undefined) entry(...left, 'karim', 'shipped', [order.id])
    for (const line of order.lines) if (line.made !== undefined) entry(at[2], at[3], order.by, 'planned', [line.made, order.id], { order: line.made, quantity: line.quantity, item: line.item })
  }
  entry(-4, '11:20', 'marit', 'planned', ['MO-2216'], { order: 'MO-2216', quantity: 20, item: 'PT-1800' })
  for (const order of state.purchases) {
    const [day, clock] = bought[order.id]!
    const records = [order.id, ...order.lines.map((line) => line.item)]
    const large = totalOf(order) > approvalLimit
    entry(day, clock, order.by, large ? 'asked' : 'ordered', records, { supplier: order.supplier })
    // What costs more than the limit and is on its way was approved the same morning.
    if (large && order.status !== 'approval') entry(day, '09:35', 'marit', 'approved', records, { supplier: order.supplier, amount: totalOf(order) })
    if (order.arrivedAt !== undefined) history.push({ id: `h-${String(history.length + 1).padStart(3, '0')}`, at: order.arrivedAt, by: 'karim', kind: 'arrived', records: [order.id, ...order.lines.map((line) => line.item)], data: { dock: order.dock ?? 1, supplier: order.supplier } })
  }
  entry(-1, '16:12', 'tamara', 'supplierMoved', ['PO-3307', 'AC-650'], { supplier: 'vestrup', from: 2, day: 10 })
  for (const bin of state.bins) entry(bin.since, '10:40', 'karim', bin.state === 'inspection' ? 'toInspection' : 'stocked', [bin.id, bin.item], { item: bin.item, bin: bin.id, lot: bin.lot })
  for (const lot of state.inspections) history.push({ id: `h-${String(history.length + 1).padStart(3, '0')}`, at: lot.measuredAt, by: 'karim', kind: 'measured', records: [lot.bin, 'TU-6060'], data: { lot: lot.id, measured: lot.measured } })
  for (const order of state.production) if (order.running) history.push({ id: `h-${String(history.length + 1).padStart(3, '0')}`, at: order.running.since, by: order.running.op === 'assemble' ? 'doerte' : 'emil', kind: 'started', records: [order.id], data: { op: order.running.op } })
  for (const { order, ship, late } of plan(state).sales) if (late > 0) entry(0, '05:30', 'plan', 'dateMoved', [order.id], { from: order.promised ?? 0, day: ship ?? 0 })

  const notices: Notice[] = [
    { id: 'n-1', what: 'supplierMoved', about: { supplier: 'vestrup', order: 'PO-3307', day: 10, item: 'AC-650', quantity: 40, days: 8 }, kind: 'delivery', by: null, order: null, route: '/?part=AC-650', createdAt: moment(-1, '16:12'), readAt: null },
    // Whoever waits for a yes has asked for it: as many as stand under "To approve".
    ...state.purchases.filter(({ status }) => status === 'approval').map(({ id, supplier, by, lines, charges }): Notice => {
      const [day, time] = bought[id]!
      return { id: `n-${id}`, what: 'asked', about: { order: id, supplier, amount: totalOf({ status: 'approval', lines, charges }) }, kind: 'approval', by, order: id, route: `/purchasing?tab=approve&item=${id}`, createdAt: moment(day, time), readAt: day < 0 ? moment(day, '16:40') : null }
    }),
    { id: 'n-3', what: 'measured', about: { lot: 'R-88304', measured: 2.9, quantity: 96, item: 'TU-6060' }, kind: 'inspection', by: 'karim', order: null, route: '/?part=TU-6060', createdAt: moment(0, '07:20'), readAt: null },
    { id: 'n-4', what: 'packing', about: { order: 'MO-2202' }, kind: 'production', by: null, order: null, route: '/production/MO-2202', createdAt: moment(0, '07:02'), readAt: moment(0, '07:31') },
  ]
  return { ...state, items: [...items], suppliers: [...suppliers], customers: [...customers], people: [...people], history: history.sort((left, right) => left.at.localeCompare(right.at)), notices, photos: [] }
}
