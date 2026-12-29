// Every number that names a record leads to it, from every view, and always to the same place: SO- a sales
// order, MO- a production order, PO- a purchase order, A-03-2 a place in the racks, everything else an item.
import type { RouteLocationRaw } from 'vue-router'
import { warehouseOf } from './data/places'

const views: readonly [prefix: string, route: string][] = [['SO-', 'sales.detail'], ['MO-', 'production.detail'], ['PO-', 'purchasing.detail']]

/** A number in a sentence. Items are not among them: they are called by their name. */
export const recordNumber = /\b((?:SO|MO|PO)-\d+|[A-E]-\d\d-\d)\b/

/** A transfer has no page of its own: it is seen where it goes and where it came from. */
export const hasPage = (id: string): boolean => !id.startsWith('TR-')
export function recordRoute(id: string): RouteLocationRaw {
  const view = views.find(([prefix]) => id.startsWith(prefix))
  if (view !== undefined) return { name: view[1], params: { id } }
  return { name: 'stock', query: warehouseOf(id) === undefined ? { item: id } : { view: 'places', item: id } }
}
/** Where a part is missing: what helps against it. */
export const shortageRoute = (item: string): RouteLocationRaw => ({ name: 'shortages', query: { part: item } })
