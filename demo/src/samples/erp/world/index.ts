// The server of this sample: its tables, what a list may filter and sort by, its reads and its calls.
// Views import `live` and `calls` from here, as they would from the generated api.ts of a project.
import { language } from '../data/catalogue'
import { ops, type Tables } from '../data/model'
import { seedTables } from '../data/seed'
import type { LiveTarget } from '@/api/runtime'
import { worldOf } from '../../../fake/world'
import { calls as commands, type Context, type Shown } from './calls'
import { board, making, moves } from './hall'
import { showNotice } from './notices'
import { approvals, buying, deliveries, purchase } from './incoming'
import { chain, wouldShip } from './orderReads'
import { stock, stockCard } from './stockReads'
import { offers, overview, shortageDetail, shortageRows, toOrder } from './reads'
import { showBin, showHistory, showItem, showProduction, showPurchase, showSales, showSupplier, stages } from './rows'

const { read, upload, define } = worldOf<Tables, Shown>()

/** Somebody else works too: Dörte finishes a test table now and then. It is a push, so nothing of it moves. */
function assembling(context: Context): void {
  context.after(150_000, () => {
    const order = context.tables.production.find((each) => each.id === 'MO-2203')
    if (order?.running?.op !== 'assemble' || order.made.assemble >= order.quantity - 1) return
    context.update('production', order.id, { made: { ...order.made, assemble: order.made.assemble + 1 } })
    assembling(context)
  })
}

export const erp = define({
  name: 'erp',
  user: { table: 'people', id: 'marit' },
  keep: ['items', 'suppliers', 'customers', 'people'],
  seed: ({ now }) => seedTables(now),
  start(context) {
    language.value = context.tables.people.find(({ id }) => id === context.user)?.language ?? 'en'
    assembling(context)
  },
  tables: {
    sales: {
      fields: {
        customer: 'string', customerName: { type: 'string', search: true }, reference: { type: 'string', search: true }, contents: { type: 'string', search: true }, goods: { type: 'string', search: true, filter: false, sort: false }, items: 'stringArray', state: { type: 'enum', enum: ['late', 'inProduction', 'planned', 'ready', 'draft', 'shipped', 'cancelled'] },
        status: { type: 'enum', enum: ['draft', 'confirmed', 'shipped', 'cancelled'] }, promised: 'time', wanted: 'time', earliest: 'time', ships: 'time', closedAt: 'time', daysLate: 'int', total: 'float', id: { type: 'string', search: true },
      },
      sort: ['promised'], facets: ['customerName', 'items', 'state'], show: showSales,
    },
    production: {
      fields: {
        id: { type: 'string', search: true }, product: 'string', name: { type: 'string', search: true }, order: { type: 'string', search: true }, customerName: { type: 'string', search: true }, quantity: 'int',
        state: { type: 'enum', enum: ['running', 'paused', 'waits', 'released', 'planned', 'finished'] }, stage: { type: 'enum', enum: stages }, parts: { type: 'enum', enum: ['waits', 'there'] }, op: { type: 'enum', enum: ops }, starts: 'time', ships: 'time', promised: 'time', waitsFor: 'stringArray', hours: 'float',
      },
      // The board reads all of them, page after page.
      cursor: true,
      sort: ['starts'], facets: ['stage', 'parts', 'product', 'op'], show: showProduction,
    },
    purchases: {
      fields: {
        id: { type: 'string', search: true }, supplier: 'string', supplierName: { type: 'string', search: true }, contents: { type: 'string', search: true }, goods: { type: 'string', search: true, filter: false, sort: false }, items: 'stringArray',
        status: { type: 'enum', enum: ['approval', 'ordered', 'arrived', 'received', 'returned'] }, overdue: 'int', due: 'time', approveBy: 'time', total: 'float',
      },
      sort: ['due'], facets: ['supplierName', 'status', 'items'], show: showPurchase,
    },
    items: {
      fields: { id: { type: 'string', search: true }, name: { type: 'string', search: true }, unit: 'string', inStock: 'float', reserved: 'float', free: 'float', onOrder: 'float', inspection: 'float', lastsUntil: 'time', value: 'float', made: 'bool' },
      sort: ['name'], show: showItem,
    },
    bins: { fields: { id: { type: 'string', search: true }, warehouse: { type: 'enum', enum: ['hall2', 'dockside'] }, item: { type: 'string', search: true }, name: { type: 'string', search: true }, lot: { type: 'string', search: true }, quantity: 'float', state: { type: 'enum', enum: ['free', 'inspection'] }, since: 'time' }, sort: ['id'], show: showBin },
    suppliers: { fields: { name: { type: 'string', search: true }, city: { type: 'string', search: true }, contact: { type: 'string', search: true }, onTime: 'int', open: 'int', openTotal: 'float', freeFreight: 'float' }, sort: ['name'], show: showSupplier },
    customers: { fields: { name: { type: 'string', search: true }, contact: { type: 'string', search: true }, city: 'string' }, sort: ['name'] },
    /** Who did what: filter with `{ field: 'records', op: 'has', value: 'SO-4121' }`. */
    history: { fields: { at: 'time', by: 'string', kind: 'string', records: 'stringArray' }, sort: ['-at'], show: showHistory },
    photos: { fields: { order: 'string', name: 'string', createdAt: 'time' }, sort: ['createdAt'] },
    notices: { fields: { title: { type: 'string', search: true }, createdAt: 'time', readAt: 'time' }, sort: ['-createdAt'], show: showNotice },
  },
  reads: {
    overview: read((context) => overview(context)),
    shortages: read((context) => shortageRows(context)),
    shortage: read((context, parameters: { item: string; fixes?: string }) => shortageDetail(context, parameters)),
    toOrder: read((context) => toOrder(context)),
    offers: read((context, parameters: { lines?: string; wanted?: string }) => offers(context, parameters)),
    /** Why an order ships on its day, line by line; and when it would with other quantities. */
    chain: read((context, parameters: { id: string }) => chain(context, parameters)),
    wouldShip: read((context, parameters: { id: string; lines: string }) => wouldShip(context, parameters)),
    stock: read((context) => stock(context)),
    stockCard: read((context, parameters: { item: string }) => stockCard(context, parameters)),
    board: read((context) => board(context)),
    deliveries: read((context) => deliveries(context)),
    /** What stands behind each tab of purchasing, what waits for a yes, and one purchase order with what it does to the stock. */
    buying: read((context) => buying(context)),
    approvals: read((context) => approvals(context)),
    purchase: read((context, parameters: { id: string }) => purchase(context, parameters)),
    /** One production order for whoever stands at the machine: null when there is none of that number. */
    making: read((context, parameters: { id: string }) => making(context, parameters)),
    /** The days one of its operations could go to. */
    moves: read((context, parameters: { id: string; op: string }) => moves(context, parameters)),
    noticeCount: read((context) => {
      const notices = context.rows('notices')
      return { unread: notices.filter(({ readAt }) => readAt === null).length, needsYou: notices.filter(({ open }) => open).length }
    }),
    me: read((context) => context.get('people', context.user)),
  },
  calls: commands,
  uploads: {
    /** What is wrong with a delivery, as whoever counts it sees it. */
    damage: upload({
      contentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'], maximum: 12_000_000,
      run: (context, { order }: { order: string; name?: string }, file) => context.insert('photos', { id: context.id(), order, ...file, createdAt: context.now() }),
    }),
  },
})

export const { live, calls, uploads, downloads } = erp

type QueryOf<Target> = Target extends LiveTarget<infer Query, infer _> ? Query : never
/** The filter document of a list: `toFilterDocument(...) as FilterOf<'sales'>`. */
export type FilterOf<Name extends keyof Shown> = NonNullable<QueryOf<(typeof live)[Name]>['filter']>
