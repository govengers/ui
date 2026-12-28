// What can be done with invoices, each with the words of its toast.
import { toast } from '../../../../../ui/Toast/toast'
import * as command from '../commands/invoices'
import { useWords } from '../parts/words'
import { books } from '../state/books'
import { customerOf, openOf } from '../state/derived'
import { useActs } from './acts'

export function useInvoiceActs() {
  const { t, change, final } = useActs()
  const { money } = useWords()
  const say = (key: string, named: Record<string, string>): string => t(`accounting.invoices.done.${key}`, named)

  return {
    /** One letter per customer; the toast names the one, or counts them. */
    sendReminder(ids: readonly string[], onFailure: 'toast' | 'throw' = 'throw') {
      const customers = [...new Set(ids.map((id) => books.invoices[id]?.customer ?? ''))]
      const text = customers.length === 1 ? say('reminded', { customer: customerOf(customers[0]!)?.name ?? '' }) : t('accounting.invoices.done.remindedMany', { n: customers.length })
      return change(text, () => command.sendReminder(ids), onFailure)
    },
    /** Everything that is still open, paid at the counter. */
    payCash(id: string) {
      const open = openOf({ id })
      return change(say('cash', { number: id, amount: money(open) }), () => command.recordPayment(id, open))
    },
    /** Nobody can take this back, so the page asks before. Throws the reason when it is refused. */
    async cancelInvoice(id: string): Promise<void> {
      final(() => command.cancelInvoice(id))
      toast({ message: say('cancelled', { number: id }) })
    },
  }
}
