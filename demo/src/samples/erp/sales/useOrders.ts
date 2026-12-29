// What can be done with a sales order, for the row menu of the list and the foot of an open order.
import { computed, reactive, type ComputedRef } from 'vue'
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

/** The orders something is being done with: a second press, from whichever menu, does nothing until that is answered. */
const underway = reactive(new Set<string>())
async function once(id: string, work: () => Promise<boolean>): Promise<boolean> {
  if (underway.has(id)) return false
  underway.add(id)
  try {
    return await work()
  } finally {
    underway.delete(id)
  }
}
/** One of its deliveries is packed and has not left. */
export const packed = ({ trucks }: SalesRow): boolean => trucks.some(({ ready }) => ready)

/** `promise` opens the dialog for new dates. */
export function useOrders(promise: (orders: SalesRow[]) => void): OrderActions {
  const { t } = useI18n()
  const send = useCommands()
  const router = useRouter()
  const ship = ({ id }: SalesRow): Promise<boolean> => once(id, () => send('shipSalesOrder', { id }))
  const cancel = ({ id, status }: SalesRow): Promise<boolean> => once(id, () => send('cancelSalesOrder', { id, ...(status === 'draft' ? { says: 'discardDraft' } : {}) }))
  return {
    ship, cancel,
    menu: computed(() => (order) => [
      ...(packed(order) ? [{ label: t(order.trucks.some(({ ready, gone }) => !ready && !gone) ? 'erp.order.shipPart' : 'erp.order.ship'), icon: 'truck' as const, action: 'shipSalesOrder', primary: true, loading: underway.has(order.id), run: () => void ship(order) }] : []),
      ...(order.state === 'late' ? [{ label: t('erp.order.promise'), icon: 'calendar' as const, primary: true, run: () => promise([order]) }] : []),
      ...(order.status === 'draft' ? [] : [{ label: t('erp.why.again'), icon: 'copy' as const, folded: order.status === 'confirmed', run: () => void router.push({ name: 'sales.detail', params: { id: 'new' }, query: { like: order.id } }) }]),
      ...(order.status === 'confirmed' ? [{ label: t('erp.order.cancel'), icon: 'ban' as const, danger: true, action: 'cancelSalesOrder', run: () => void cancel(order) }] : []),
      ...(order.status === 'draft' ? [{ label: t('erp.order.discard'), icon: 'trash' as const, danger: true, action: 'cancelSalesOrder', run: () => void cancel(order) }] : []),
    ]),
  }
}
