// Every number that names a record leads to it, from every view: SO- a sales order, MO- a production
// order, PO- a purchase order, everything else a part. A sales order without a page of its own opens
// beside its list. A view that is not there is not linked to.
import type { RouteLocationRaw } from 'vue-router'

const views: readonly [prefix: string, route: string][] = [['SO-', 'sales.detail'], ['MO-', 'production.detail'], ['PO-', 'purchasing.detail']]

/** `has` is `router.hasRoute`. */
export function recordRoute(id: string, has: (route: string) => boolean): RouteLocationRaw | undefined {
  const view = views.find(([prefix]) => id.startsWith(prefix))
  if (view === undefined) return { name: 'shortages', query: { part: id } }
  if (has(view[1])) return { name: view[1], params: { id } }
  return view[0] === 'SO-' && has('sales.list') ? { name: 'sales.list', query: { item: id } } : undefined
}
