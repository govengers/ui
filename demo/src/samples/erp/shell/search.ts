// One search over everything that has a number or a name.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import { searchGroup, type PaletteGroup } from '../../../../../ui/blocks/CommandPalette/palette'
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
    const { day, money, quantity } = words.value
    return [
      searchGroup({ key: 'items', label: t('erp.search.items'), target: live.items, result: (item) => ({ id: item.id, label: item.name, hint: `${item.id}, ${quantity(item.inStock, item.unit)}` }) }),
      searchGroup({ key: 'sales', label: t('erp.search.sales'), target: live.sales, result: (order) => ({ id: order.id, label: `${order.id}, ${order.customerName}`, hint: [order.ships === null ? '' : day(order.ships), money(order.total)].filter(Boolean).join(', ') }) }),
      searchGroup({ key: 'production', label: t('erp.search.production'), target: live.production, result: (order) => ({ id: order.id, label: `${order.id}, ${order.quantity} ${order.name}`, hint: order.customerName ?? undefined }) }),
      searchGroup({ key: 'purchases', label: t('erp.search.purchases'), target: live.purchases, result: (order) => ({ id: order.id, label: `${order.id}, ${order.supplierName}`, hint: money(order.total) }) }),
      searchGroup({ key: 'bins', label: t('erp.search.bins'), target: live.bins, result: (bin) => ({ id: bin.id, label: `${bin.id}, ${bin.name}`, hint: quantity(bin.quantity, bin.unit) }) }),
      searchGroup({ key: 'customers', label: t('erp.search.customers'), target: live.customers, result: (customer) => ({ id: customer.id, label: customer.name, hint: customer.city, also: [customer.contact] }) }),
      searchGroup({ key: 'suppliers', label: t('erp.search.suppliers'), target: live.suppliers, result: (supplier) => ({ id: supplier.id, label: supplier.name, hint: supplier.city, also: [supplier.contact] }) }),
    ]
  })
}
