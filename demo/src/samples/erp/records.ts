// Every number that names a record leads to it, from every view: SO- a sales order, MO- a production
// order, PO- a purchase order, A-03-2 a place in the racks, everything else an item: what is made here
// is looked up in the stock, a part where it runs out. A view that is not there is not linked to.
import type { RouteLocationRaw } from 'vue-router'
import { isMade } from './data/catalogue'
import { warehouseOf } from './data/places'

const views: readonly [prefix: string, route: string][] = [['SO-', 'sales.detail'], ['MO-', 'production.detail'], ['PO-', 'purchasing.detail']]

/** `has` is `router.hasRoute`. */
export function recordRoute(id: string, has: (route: string) => boolean): RouteLocationRaw | undefined {
  const view = views.find(([prefix]) => id.startsWith(prefix))
  if (view !== undefined) return has(view[1]) ? { name: view[1], params: { id } } : undefined
  if (warehouseOf(id) !== undefined) return has('stock') ? { name: 'stock', query: { view: 'places', item: id } } : undefined
  return isMade(id) && has('stock') ? { name: 'stock', query: { item: id } } : { name: 'shortages', query: { part: id } }
}
