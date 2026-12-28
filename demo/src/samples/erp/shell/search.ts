// One search over everything that has a number or a name. A kind of record is offered as soon as
// there is a view to show it in.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { searchGroup, type PaletteGroup } from '../../../../../ui/blocks/CommandPalette/palette'
import { live } from '../world'
import { useWords } from '../words'

export function useSearchGroups(): ComputedRef<PaletteGroup[]> {
  const { t } = useI18n()
  const router = useRouter()
  const words = useWords()
  return computed(() => {
    const { day, money, quantity } = words.value
    const all: [route: string, group: PaletteGroup][] = [
      ['shortages', searchGroup({ key: 'parts', label: t('erp.search.parts'), target: live.items, where: { and: [{ field: 'made', op: 'eq', value: false }] }, result: (item) => ({ id: item.id, label: item.name, hint: `${item.id}, ${quantity(item.inStock, item.unit)}` }) })],
      ['sales.detail', searchGroup({ key: 'sales', label: t('erp.search.sales'), target: live.sales, result: (order) => ({ id: order.id, label: `${order.id}, ${order.customerName}`, hint: [order.ships === null ? '' : day(order.ships), money(order.total)].filter(Boolean).join(', ') }) })],
      ['production.detail', searchGroup({ key: 'production', label: t('erp.search.production'), target: live.production, result: (order) => ({ id: order.id, label: `${order.id}, ${order.quantity} ${order.name}`, hint: order.customerName ?? undefined }) })],
      ['purchasing.detail', searchGroup({ key: 'purchases', label: t('erp.search.purchases'), target: live.purchases, result: (order) => ({ id: order.id, label: `${order.id}, ${order.supplierName}`, hint: money(order.total) }) })],
    ]
    return all.filter(([route]) => router.hasRoute(route)).map(([, group]) => group)
  })
}
