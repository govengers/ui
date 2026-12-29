// What the paper of an invoice holds beside its lines, and on how many pages: for the page itself and for
// whoever shows it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { percentOf } from '../rules/money'
import { discountUntil, invoiceTotals } from '../rules/posting'
import type { Invoice } from '../rules/types'
import { company } from '../seed'
import { customerOf } from '../state/derived'
import { pagesOf } from './paper'
import { useWords } from './words'

export function useInvoicePages(invoice: () => Invoice) {
  const { t } = useI18n()
  const { money, date } = useWords()
  /** As it was on the day it was issued; a draft follows the customer. */
  const customer = computed(() => invoice().to ?? customerOf(invoice().customer))
  const totals = computed(() => invoiceTotals(invoice()))
  /** What stands under the sums: what somebody wrote, then what the customer has to know. */
  const notes = computed((): string[] => {
    const { cancels, date: day, due, note } = invoice()
    const own = note?.trimEnd() ? [note.trimEnd()] : []
    if (!customer.value) return own
    const { discount, vatId } = customer.value
    const say = (key: string, named: Record<string, string | number> = {}): string => t(`accounting.invoices.paper.${key}`, named)
    return [
      ...own,
      ...(vatId ? [say('abroad')] : []),
      ...(cancels ? [say('takesBack', { number: cancels })] : [
        ...(discount && totals.value.gross > 0 ? [say('discount', { percent: discount.percent, date: date(discountUntil({ date: day, due }, discount)), amount: money(totals.value.gross - percentOf(totals.value.gross, discount.percent)) })] : []),
        say('pay', { date: date(due), bank: company.iban }),
      ]),
    ]
  })
  const pages = computed(() => pagesOf(invoice().lines, totals.value.byTax.length, notes.value))
  return { customer, totals, pages }
}
