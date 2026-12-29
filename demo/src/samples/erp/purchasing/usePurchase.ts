// What can be done with a purchase order, for the menu of its row, the foot of an open one and its page.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { dayOf, today } from '../../../../../ui/dates'
import { useCommands } from '../commands'
import { shortageRoute } from '../records'
import { useWords } from '../words'
import type { PurchaseRow } from '../world/rows'

/** The first one is what one mostly wants. What is settled in another view leads there. */
export function usePurchase(): ComputedRef<(order: PurchaseRow) => MenuItem[]> {
  const { t } = useI18n()
  const words = useWords()
  const send = useCommands()
  /** Those that are being asked about: a second press asks nobody a second time. */
  const asking = new Set<string>()
  async function ask(id: string, supplierName: string): Promise<void> {
    if (asking.has(id)) return
    asking.add(id)
    await send('askEarlierDate', { id, facts: { supplierName } })
    asking.delete(id)
  }
  return computed(() => ({ id, status, supplierName, overdue, due, items, askedAt, offer }): MenuItem[] => {
    if (status === 'approval') return [{ label: t('erp.act.openApproval'), icon: 'receipt-text', to: `/purchasing?tab=approve&item=${id}` }]
    if (status !== 'arrived' && status !== 'ordered') return []
    // A service comes with nobody's truck.
    if (items.length === 0) return [{ label: t('erp.buy.finishService'), icon: 'check', action: 'finishService', run: () => void send('finishService', { id }) }]
    const delivery: MenuItem = { label: t('erp.act.openDelivery'), icon: 'truck', to: `/receiving/${id}` }
    // The supplier has said what he can do: that is looked at, beside the other ways out.
    if (offer !== null) return [{ label: t('erp.buy.seeOffer', { freight: words.value.money(offer.freight) }), icon: 'truck', to: shortageRoute(offer.item) }, delivery]
    // Nobody asks for an earlier date for what is here or comes today, nor a second time before there was an answer.
    if (status === 'arrived' || askedAt !== null || (overdue === 0 && due !== null && dayOf(new Date(due)) === today())) return [delivery]
    return [{ label: t(overdue > 0 ? 'erp.buy.askWhen' : 'erp.buy.askEarlier'), icon: 'clock', action: 'askEarlierDate', run: () => void ask(id, supplierName) }, delivery]
  })
}
