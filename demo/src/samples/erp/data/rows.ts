// The state of the works on Tuesday 12.01.2027, 08:10: what lies in the racks, what is being made,
// what was sold and what was bought. Every figure on a screen is worked out from these rows.
import { itemOf } from './catalogue'
import type { Bin, Inspection, Op, ProductionOrder, PurchaseOrder, SalesOrder, Transfer, Warehouse } from './model'
import { ops } from './model'

const bin = (warehouse: Warehouse, id: string, item: string, quantity: number, lot: string, since: number, state: Bin['state'] = 'free'): Bin =>
  ({ id, warehouse, item, quantity, capacity: itemOf(item).perBin, state, lot, since })
export const bins: readonly Bin[] = [
  bin('hall2', 'A-03-2', 'AC-650', 12, 'V6-1118', -17),
  bin('hall2', 'A-03-3', 'AC-650', 6, 'V6-1130', -6),
  bin('dockside', 'E-01-1', 'AC-650', 10, 'V6-1130', -6),
  bin('hall2', 'A-04-2', 'CB-2', 36, 'Q-20611', -4),
  bin('hall2', 'A-04-3', 'HS-4', 52, 'Q-20598', -11),
  bin('hall2', 'B-01-1', 'TP-1500', 5, 'M-4471', -9),
  bin('hall2', 'B-02-1', 'TP-2000', 9, 'M-4466', -15),
  bin('hall2', 'B-03-1', 'TP-1800', 18, 'M-4459', -16),
  bin('hall2', 'B-04-1', 'TP-900', 25, 'M-4459', -16),
  bin('hall2', 'C-01-1', 'TU-6060', 180, 'R-88120', -8),
  bin('hall2', 'C-02-1', 'TU-6060', 140, 'R-88120', -8),
  bin('hall2', 'C-03-1', 'TU-6060', 96, 'R-88304', -1, 'inspection'),
  bin('hall2', 'A-05-1', 'CS-125', 30, 'T-3307', -14),
  bin('hall2', 'D-01-1', 'PC-7016', 48, 'E-7016-52', -14),
  bin('hall2', 'A-01-1', 'LF-M10', 190, 'N-1902', -10),
  bin('hall2', 'A-01-2', 'FK-8', 60, 'N-1874', -19),
  bin('hall2', 'B-05-1', 'DR-4', 22, 'M-4402', -21),
  bin('hall2', 'A-06-1', 'PS-6', 34, 'Q-20577', -15),
  bin('hall2', 'A-06-2', 'LL-12', 19, 'Q-20577', -15),
  bin('dockside', 'E-02-1', 'PT-1800', 9, 'MO-2196', -9),
  bin('dockside', 'E-03-1', 'MT-900', 5, 'MO-2198', -5),
]

/** A moment on a working day, as text: seed.ts brings it, the calendar knows which day that is. */
export type Moment = (day: number, clock: string) => string

/** Tube that was measured this morning; the limits are the drawing's. */
export const inspections = (moment: Moment): Inspection[] =>
  [{ id: 'R-88304', bin: 'C-03-1', measured: 2.9, lower: 2.7, upper: 3.3, measuredAt: moment(0, '07:20') }]

/** One operation a day, five in a row. `reported` are the good pieces of the operation that runs today. */
const making = (id: string, item: string, quantity: number, saw: number, order?: string): ProductionOrder => {
  const day = Object.fromEntries(ops.map((op, index) => [op, saw + index])) as Record<Op, number>
  return { id, item, quantity, ...(order === undefined ? {} : { order }), day, made: Object.fromEntries(ops.map((op) => [op, day[op] < 0 ? quantity : 0])) as Record<Op, number>, released: saw <= 0 }
}
const today: Readonly<Record<string, { reported: number; since: string }>> = {
  'MO-2202': { reported: 3, since: '07:02' },
  'MO-2203': { reported: 6, since: '06:30' },
  'MO-2204': { reported: 2, since: '06:50' },
  'MO-2205': { reported: 4, since: '06:40' },
  'MO-2207': { reported: 5, since: '06:45' },
}
export const production = (moment: Moment): ProductionOrder[] => [
  making('MO-2202', 'PT-1800', 10, -4, 'SO-4116'),
  making('MO-2203', 'MT-900', 12, -3, 'SO-4117'),
  making('MO-2204', 'WB-2000', 6, -2, 'SO-4118'),
  making('MO-2205', 'PT-1800', 12, -1, 'SO-4119'),
  making('MO-2207', 'WB-1500', 8, 0, 'SO-4121'),
  making('MO-2209', 'WB-1500', 4, 1, 'SO-4125'),
  making('MO-2211', 'MT-900', 10, 2, 'SO-4124'),
  making('MO-2212', 'WB-2000', 10, 4, 'SO-4130'),
  making('MO-2213', 'PT-1800', 14, 5, 'SO-4128'),
  making('MO-2215', 'WB-1500', 6, 6, 'SO-4127'),
  making('MO-2216', 'PT-1800', 20, 7),
  making('MO-2217', 'MT-900', 8, 8, 'SO-4133'),
  making('MO-2218', 'WB-1500', 12, 10, 'SO-4139'),
].map((order) => {
  const running = today[order.id]
  const op = ops.find((each) => order.day[each] === 0)
  return running === undefined || op === undefined ? order : { ...order, made: { ...order.made, [op]: running.reported }, running: { op, since: moment(0, running.since) } }
})

/** What the customers call their orders. Dreyholt orders on the phone and has no numbers. */
const theirs: Readonly<Record<string, string>> = {
  'SO-4108': 'B-260097', 'SO-4109': 'AI 5391', 'SO-4110': 'BM 108/26', 'SO-4111': 'SOL-2026-118', 'SO-4112': 'EC/2026/389', 'SO-4113': 'PL 90187', 'SO-4114': '7702-Aretz', 'SO-4122': 'B-270002', 'SO-4123': 'BM 112/27',
  'SO-4115': 'HT-26-1187', 'SO-4116': 'PL 90233', 'SO-4117': 'EC/2026/412', 'SO-4118': '4500018266', 'SO-4119': 'B-260118', 'SO-4121': '7741-Aretz', 'SO-4124': 'HT-27-0009', 'SO-4125': 'BM 114/27',
  'SO-4127': 'AI 5502', 'SO-4128': 'B-270006', 'SO-4130': 'SOL-2027-011', 'SO-4139': '7768-Aretz', 'SO-4140': '4500018701', 'SO-4141': 'BM 117/27',
}
const sold = (id: string, customer: string, promised: number | null, lines: [item: string, quantity: number, made?: string][], status: SalesOrder['status'] = 'confirmed', wanted: number | null = promised): SalesOrder =>
  ({ id, customer, ...(theirs[id] === undefined ? {} : { reference: theirs[id] }), status, promised, wanted, by: 'jonas', lines: lines.map(([item, quantity, made]) => ({ item, quantity, price: itemOf(item).price ?? 0, ...(made === undefined ? {} : { made }) })) })
export const sales: readonly SalesOrder[] = [
  // Gone already: who asks for one of these hears the day it left.
  sold('SO-4108', 'ostrand', -14, [['PT-1800', 8]], 'shipped'),
  sold('SO-4109', 'aldervik', -14, [['WB-1500', 4]], 'shipped'),
  sold('SO-4110', 'birkmoor', -10, [['DR-4', 6], ['LL-12', 6]], 'shipped'),
  sold('SO-4111', 'solvenna', -8, [['WB-2000', 4], ['PS-6', 4]], 'shipped'),
  sold('SO-4112', 'ellerbrook', -5, [['MT-900', 8]], 'shipped'),
  sold('SO-4113', 'pellwitz', -4, [['PT-1800', 6]], 'shipped'),
  sold('SO-4114', 'kettwich', -3, [['WB-1500', 5], ['DR-4', 5]], 'shipped'),
  sold('SO-4115', 'hartlage', -1, [['MT-900', 6]], 'shipped'),
  sold('SO-4116', 'pellwitz', 1, [['PT-1800', 10, 'MO-2202']]),
  sold('SO-4117', 'ellerbrook', 3, [['MT-900', 12, 'MO-2203']]),
  sold('SO-4118', 'rimsdal', 3, [['WB-2000', 6, 'MO-2204'], ['PS-6', 6]]),
  sold('SO-4119', 'ostrand', 5, [['PT-1800', 12, 'MO-2205']]),
  sold('SO-4121', 'kettwich', 5, [['WB-1500', 8, 'MO-2207'], ['DR-4', 8]]),
  sold('SO-4122', 'ostrand', -2, [['PS-6', 12]], 'shipped'),
  sold('SO-4123', 'birkmoor', -1, [['LL-12', 8]], 'shipped'),
  sold('SO-4124', 'hartlage', 7, [['MT-900', 10, 'MO-2211']]),
  sold('SO-4125', 'birkmoor', 7, [['WB-1500', 4, 'MO-2209'], ['LL-12', 4]]),
  sold('SO-4127', 'aldervik', 12, [['WB-1500', 6, 'MO-2215']]),
  sold('SO-4128', 'ostrand', 11, [['PT-1800', 14, 'MO-2213']]),
  sold('SO-4130', 'solvenna', 10, [['WB-2000', 10, 'MO-2212'], ['PS-6', 10]]),
  sold('SO-4133', 'dreyholt', 14, [['MT-900', 8, 'MO-2217']]),
  sold('SO-4139', 'kettwich', 16, [['WB-1500', 12, 'MO-2218']]),
  sold('SO-4140', 'rimsdal', null, [['WB-2000', 6], ['PS-6', 6]], 'draft', 14),
  sold('SO-4141', 'birkmoor', 0, [['DR-4', 4], ['LL-12', 6]]),
]

export const purchases = (moment: Moment): PurchaseOrder[] => [
  { id: 'PO-3303', supplier: 'quindel', status: 'ordered', by: 'tamara', charges: [], lines: [{ item: 'PS-6', quantity: 20, price: 23.75, due: -2 }] },
  { id: 'PO-3307', supplier: 'vestrup', status: 'ordered', by: 'tamara', charges: [], lines: [{ item: 'AC-650', quantity: 40, price: 118.4, due: 10, was: 2 }], express: { item: 'AC-650', quantity: 30, due: 4, freight: 186 } },
  { id: 'PO-3309', supplier: 'moorwald', status: 'ordered', by: 'tamara', charges: [], announced: ['10:30', '11:30'], lines: [{ item: 'TP-1500', quantity: 20, price: 138, due: 0 }, { item: 'TP-1800', quantity: 30, price: 92.4, due: 0 }] },
  { id: 'PO-3311', supplier: 'radevik', status: 'ordered', by: 'tamara', charges: [], lines: [{ item: 'TU-6060', quantity: 300, price: 9.8, due: 8 }] },
  { id: 'PO-3312', supplier: 'nettbrook', status: 'arrived', by: 'tamara', charges: [], dock: 1, arrivedAt: moment(0, '07:35'), lines: [{ item: 'LF-M10', quantity: 200, price: 2.15, due: 0 }, { item: 'FK-8', quantity: 100, price: 3.8, due: 0 }] },
  { id: 'PO-3315', supplier: 'moorwald', status: 'ordered', by: 'tamara', charges: [], lines: [{ item: 'TP-2000', quantity: 12, price: 188.6, due: 8 }] },
  { id: 'PO-3318', supplier: 'tillmark', status: 'arrived', by: 'tamara', charges: [], dock: 2, arrivedAt: moment(0, '07:10'), lines: [{ item: 'CS-125', quantity: 60, price: 11.6, due: 6 }] },
  { id: 'PO-3321', supplier: 'vestrup', status: 'ordered', by: 'tamara', charges: [], lines: [{ item: 'AC-650', quantity: 40, price: 118.4, due: 12 }] },
  { id: 'PO-3324', supplier: 'moorwald', status: 'approval', by: 'tamara', charges: [], lines: [{ item: 'TP-1500', quantity: 24, price: 138, due: 8 }, { item: 'TP-2000', quantity: 16, price: 196.5, due: 8 }] },
  { id: 'PO-3325', supplier: 'radevik', status: 'approval', by: 'tamara', charges: [], note: { en: 'Radevik raises the metre from 9.80 to 10.60 on 1 February. Ordering now saves 480.00.', de: 'Radevik erhöht den Meter zum 1. Februar von 9,80 auf 10,60. Jetzt bestellt spart 480,00.' }, decide: { day: 14, why: 'price' }, lines: [{ item: 'TU-6060', quantity: 600, price: 9.8, due: 8 }] },
  { id: 'PO-3326', supplier: 'ebersroth', status: 'approval', by: 'tamara', charges: [{ kind: 'service', text: { en: 'Powder booth, annual service', de: 'Pulverkabine, Jahreswartung' }, amount: 5240 }], decide: { day: 13, why: 'contract' }, note: { en: 'The service contract asks for the booth to be checked by 29 January.', de: 'Der Wartungsvertrag verlangt die Prüfung der Kabine bis zum 29. Januar.' }, lines: [] },
]
/** Finished ones only: the next number follows them. */
export const transfers: readonly Transfer[] = [{ id: 'TR-0186', item: 'PT-1800', quantity: 9, due: -9, from: 'dispatch', to: 'E-02-1', done: true }]
