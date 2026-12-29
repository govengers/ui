// What can be done with a purchase order, for the menu of its row, the foot of an open one and its page.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { dayOf, today } from '../../../../../ui/dates'
import { useCommands } from '../commands'
import type { PurchaseRow } from '../world/rows'

/** The first one is what one mostly wants. What is settled in another view leads there. */
export function usePurchase(): ComputedRef<(order: PurchaseRow) => MenuItem[]> {
  const { t } = useI18n()
  const send = useCommands()
  return computed(() => ({ id, status, supplierName, overdue, due, items, askedAt }): MenuItem[] => {
    if (status === 'approval') return [{ label: t('erp.act.openApproval'), icon: 'receipt-text', to: `/purchasing?tab=approve&item=${id}` }]
    // A service comes with nobody's truck.
    if ((status !== 'arrived' && status !== 'ordered') || items.length === 0) return []
    const delivery: MenuItem = { label: t('erp.act.openDelivery'), icon: 'truck', to: `/receiving/${id}` }
    // Nobody asks for an earlier date for what is here or comes today, nor a second time before there was an answer.
    if (status === 'arrived' || askedAt !== null || (overdue === 0 && due !== null && dayOf(new Date(due)) === today())) return [delivery]
    return [{ label: t(overdue > 0 ? 'erp.buy.askWhen' : 'erp.buy.askEarlier'), icon: 'clock', action: 'askEarlierDate', run: () => void send('askEarlierDate', { id, facts: { supplierName } }) }, delivery]
  })
}
