// What can be done with an invoice besides reading it, the same in the menu of its row, beside the list and
// on its own page. What asks first stands in InvoiceDialogs, which the view draws as `ref="dialogs"`.
import { computed, useTemplateRef, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { PageAction } from '../../../../../../ui/PageHeader/PageActions.vue'
import { useInvoiceActs } from '../../acts/invoices'
import { invoiceTotals } from '../../rules/posting'
import type { Invoice } from '../../rules/types'
import { invoiceLink } from '../../routes'
import { books } from '../../state/books'
import { arrivedFor, invoiceState, openOf } from '../../state/derived'
import { areaIcons } from '../../marks'
import { placeOf } from '../../parts/places'
import type InvoiceDialogs from './InvoiceDialogs.vue'

export function useInvoiceDoings(of: () => Invoice | undefined = () => undefined) {
  const { t } = useI18n()
  const router = useRouter()
  const { duplicateInvoice, sendInvoice } = useInvoiceActs()
  const dialogs = useTemplateRef<InstanceType<typeof InvoiceDialogs>>('dialogs')
  const say = (key: string): string => t(`accounting.invoices.${key}`)
  const remind = (ids: readonly (string | number)[]): void => dialogs.value?.remind(ids.map((id) => books.invoices[id]!))

  /** The one that is due now first, and as the main one. */
  function doingsOf(invoice: Invoice): PageAction[] {
    const state = invoiceState(invoice)
    const { id, no, sent, cancels } = invoice
    if (no === '') return []
    const owes = state === 'open' || state === 'overdue'
    /** Its money is on the account: what is left to do is to say so, and not to ask for it or take it again. */
    const came = owes ? arrivedFor(invoice) : undefined
    return [
      ...(sent === undefined ? [{ label: say('send'), icon: 'send' as const, action: 'sendInvoice', primary: true, run: () => void sendInvoice(id) }] : []),
      ...(came ? [{ label: say('confirmInBank'), icon: areaIcons.bank, primary: sent !== undefined, to: placeOf.lines(came.line.id) }] : []),
      ...(state === 'overdue' && !came ? [{ label: say('remindOne'), icon: 'send' as const, action: 'sendReminder', primary: sent !== undefined, run: () => remind([id]) }] : []),
      ...(owes && !came ? [{ label: say('paidCash'), icon: 'wallet' as const, action: 'recordPayment', run: () => dialogs.value?.pay(invoice) }] : []),
      ...(cancels ? [] : [{ label: say('duplicate'), icon: 'copy' as const, action: 'duplicateInvoice', run: () => void router.push(invoiceLink(duplicateInvoice(id))) }]),
      ...(owes && !came && openOf(invoice) === invoiceTotals(invoice).gross ? [{ label: say('cancel'), icon: 'ban' as const, danger: true, action: 'cancelInvoice', run: () => dialogs.value?.cancel(invoice) }] : []),
    ]
  }
  const actions: ComputedRef<PageAction[]> = computed(() => { const invoice = of(); return invoice ? doingsOf(invoice) : [] })
  return { doingsOf, actions, remind }
}
