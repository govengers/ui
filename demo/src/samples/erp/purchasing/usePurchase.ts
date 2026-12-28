// What can be done with a purchase order, for the menu of its row, the foot of an open one and its page.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { useCommands } from '../commands'
import type { PurchaseRow } from '../world/rows'

/** The first one is what one mostly wants. What is settled in another view leads there. */
export function usePurchase(): ComputedRef<(order: PurchaseRow) => MenuItem[]> {
  const { t } = useI18n()
  const send = useCommands()
  return computed(() => ({ id, status, supplierName, overdue }) => [
    ...(status === 'approval' ? [{ label: t('erp.act.openApproval'), icon: 'receipt-text' as const, to: `/purchasing?tab=approve&item=${id}` }] : []),
    ...(status === 'arrived' || status === 'ordered' ? [{ label: t('erp.act.openDelivery'), icon: 'truck' as const, to: `/receiving/${id}` }] : []),
    ...(status === 'ordered' ? [{ label: t(overdue > 0 ? 'erp.buy.askWhen' : 'erp.buy.askEarlier'), icon: 'clock' as const, action: 'askEarlierDate', run: () => void send('askEarlierDate', { id, facts: { supplierName } }) }] : []),
  ])
}
