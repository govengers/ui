// What can be done with a sales order, for the row menu of the list and the foot of an open order.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { useCommands } from '../commands'
import type { SalesRow } from '../world/rows'

export interface OrderActions {
  ship: (order: SalesRow) => Promise<boolean>
  cancel: (order: SalesRow) => Promise<boolean>
  /** In the order they come up, the dangerous one last; only what the state of the order allows. */
  menu: ComputedRef<(order: SalesRow) => MenuItem[]>
}

/** `promise` opens the dialog for new dates. */
export function useOrders(promise: (orders: SalesRow[]) => void): OrderActions {
  const { t } = useI18n()
  const send = useCommands()
  const ship = ({ id }: SalesRow): Promise<boolean> => send('shipSalesOrder', { id })
  const cancel = ({ id }: SalesRow): Promise<boolean> => send('cancelSalesOrder', { id })
  return {
    ship, cancel,
    menu: computed(() => (order) => [
      ...(order.state === 'ready' ? [{ label: t('erp.order.ship'), icon: 'truck' as const, action: 'shipSalesOrder', run: () => void ship(order) }] : []),
      ...(order.state === 'late' ? [{ label: t('erp.order.promise'), icon: 'calendar' as const, run: () => promise([order]) }] : []),
      ...(order.status === 'confirmed' ? [{ label: t('erp.order.cancel'), icon: 'ban' as const, danger: true, action: 'cancelSalesOrder', run: () => void cancel(order) }] : []),
      ...(order.status === 'draft' ? [{ label: t('erp.order.discard'), icon: 'trash' as const, danger: true, action: 'cancelSalesOrder', run: () => void cancel(order) }] : []),
    ]),
  }
}
