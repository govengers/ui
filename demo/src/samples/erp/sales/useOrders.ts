// What can be done with a sales order, for the row menu of the list and the foot of an open order.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import { useCommands } from '../commands'
import type { SalesRow } from '../world/rows'

export interface OrderActions {
  ship: (order: SalesRow) => Promise<boolean>
  cancel: (order: SalesRow) => Promise<boolean>
  /** In the order they come up, the dangerous one last; only what the state of the order allows. */
  menu: ComputedRef<(order: SalesRow) => PageAction[]>
}

/** `promise` opens the dialog for new dates. */
export function useOrders(promise: (orders: SalesRow[]) => void): OrderActions {
  const { t } = useI18n()
  const send = useCommands()
  const router = useRouter()
  const ship = ({ id }: SalesRow): Promise<boolean> => send('shipSalesOrder', { id })
  const cancel = ({ id, status }: SalesRow): Promise<boolean> => send('cancelSalesOrder', { id, ...(status === 'draft' ? { says: 'discardDraft' } : {}) })
  return {
    ship, cancel,
    menu: computed(() => (order) => [
      ...(order.state === 'ready' ? [{ label: t('erp.order.ship'), icon: 'truck' as const, action: 'shipSalesOrder', primary: true, run: () => void ship(order) }] : []),
      ...(order.state === 'late' ? [{ label: t('erp.order.promise'), icon: 'calendar' as const, primary: true, run: () => promise([order]) }] : []),
      ...(order.status === 'draft' ? [] : [{ label: t('erp.why.again'), icon: 'copy' as const, folded: order.status === 'confirmed', run: () => void router.push({ name: 'sales.detail', params: { id: 'new' }, query: { like: order.id } }) }]),
      ...(order.status === 'confirmed' ? [{ label: t('erp.order.cancel'), icon: 'ban' as const, danger: true, action: 'cancelSalesOrder', run: () => void cancel(order) }] : []),
      ...(order.status === 'draft' ? [{ label: t('erp.order.discard'), icon: 'trash' as const, danger: true, action: 'cancelSalesOrder', run: () => void cancel(order) }] : []),
    ]),
  }
}
