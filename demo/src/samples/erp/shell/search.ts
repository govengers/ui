// One search over everything that has a number or a name.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import { searchGroup, type PaletteGroup } from '../../../../../ui/blocks/CommandPalette/palette'
import { places } from '../data/places'
import { recordRoute } from '../records'
import { useWords } from '../words'
import { live } from '../world'

/** A customer or a supplier has no number: they lead to their orders, and to how they keep their dates. */
export const resultRoute = ({ group, id, label }: { group: string; id: string; label: string }): RouteLocationRaw =>
  group === 'customers' ? { name: 'sales.list', query: { search: label } } : group === 'suppliers' ? { name: 'purchasing', query: { tab: 'suppliers', item: id } } : recordRoute(id)

export function useSearchGroups(): ComputedRef<PaletteGroup[]> {
  const { t } = useI18n()
  const words = useWords()
  return computed(() => {
    const { day, quantity } = words.value
    /** A place nothing lies in has no row to be found by, and is looked for all the same: its number is on the rack. */
    const withEmpty = (group: PaletteGroup): PaletteGroup => ({
      ...group,
      async search(connection, text, signal) {
        const answer = await group.search(connection, text, signal)
        const { results, total = results.length } = Array.isArray(answer) ? { results: answer } : answer
        const asked = places.find((place) => place.id === text.trim().toUpperCase())
        return asked === undefined || results.some(({ id }) => id === asked.id) ? { results, total } : { results: [{ id: asked.id, label: asked.id, detail: t('erp.search.empty') }, ...results], total: total + 1 }
      },
    })
    // Who comes before what they ordered. The number names an order, what is behind it tells two of one house apart; a list
    // that shows the same records takes the rest of them.
    return [
      searchGroup({ key: 'items', label: t('erp.search.items'), icon: 'package', target: live.items, result: (item) => ({ id: item.id, label: item.name, hint: item.id, detail: quantity(item.inStock, item.unit) }), all: (search) => ({ name: 'stock', query: { search } }) }),
      searchGroup({ key: 'customers', label: t('erp.search.customers'), icon: 'building-complex', target: live.customers, result: (customer) => ({ id: customer.id, label: customer.name, hint: customer.city, also: [customer.contact] }) }),
      searchGroup({ key: 'suppliers', label: t('erp.search.suppliers'), icon: 'truck', target: live.suppliers, result: (supplier) => ({ id: supplier.id, label: supplier.name, hint: supplier.city, also: [supplier.contact] }) }),
      searchGroup({ key: 'sales', label: t('erp.search.sales'), icon: 'receipt-text', target: live.sales, limit: 8, result: (order) => ({ id: order.id, label: order.id, hint: `${order.customerName}, ${order.contents}`, detail: order.ships === null ? undefined : t(order.state === 'shipped' ? 'erp.search.shipped' : 'erp.search.ships', { day: day(order.ships) }) }) }),
      searchGroup({ key: 'production', label: t('erp.search.production'), icon: 'factory', target: live.production, result: (order) => ({ id: order.id, label: order.id, hint: `${order.quantity} ${order.name}`, detail: t('erp.search.ships', { day: day(order.ships) }), also: [order.customerName, order.order] }), all: (search) => ({ name: 'production.board', query: { view: 'list', search } }) }),
      searchGroup({ key: 'purchases', label: t('erp.search.purchases'), icon: 'shopping-cart', target: live.purchases, limit: 8, result: (order) => ({ id: order.id, label: order.id, hint: `${order.supplierName}, ${order.contents}`, detail: order.due === null ? undefined : t('erp.search.due', { day: day(order.due) }) }) }),
      withEmpty(searchGroup({ key: 'bins', label: t('erp.search.bins'), icon: 'warehouse', target: live.bins, result: (bin) => ({ id: bin.id, label: bin.id, hint: bin.name, detail: quantity(bin.quantity, bin.unit), also: [bin.item, bin.lot] }), all: (search) => ({ name: 'stock', query: { view: 'places', search } }) })),
    ]
  })
}
