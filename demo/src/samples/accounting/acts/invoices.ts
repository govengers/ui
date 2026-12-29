// What can be done with invoices, each with the words of its toast.
import { useRouter } from 'vue-router'
import { isTemporary } from '../../../../../ui/submit'
import { toast } from '../../../../../ui/Toast/toast'
import * as command from '../commands/invoices'
import { useWords } from '../parts/words'
import { sum } from '../rules/money'
import { invoiceLink } from '../routes'
import { books, freshId, need } from '../state/books'
import { customerOf, openOf } from '../state/derived'
import { useActs } from './acts'

export function useInvoiceActs() {
  const { t, change, final, letter, run, sentence } = useActs()
  const { money } = useWords()
  const router = useRouter()
  const say = (key: string, named: Record<string, string> = {}): string => t(`accounting.invoices.done.${key}`, named)
  const customer = (id: string): string => customerOf(books.invoices[id]?.customer ?? '')?.name ?? ''

  /** A draft with today's date and the lines of this one; answers its id. */
  function duplicateInvoice(id: string): string {
    const made = freshId('draft')
    run(() => command.createDraft(made, need('invoices', id)))
    return made
  }
  /** The same for a button that has nowhere to put a refusal, and there to the draft. */
  async function openDuplicate(id: string): Promise<void> {
    try {
      await router.push(invoiceLink(duplicateInvoice(id)))
    } catch (failure) {
      toast({ message: say('notDuplicated', { number: id }), detail: sentence(failure), variant: 'danger', ...(isTemporary(failure) ? { action: { label: t('ui.retry'), run: () => void openDuplicate(id) } } : {}) })
    }
  }

  return {
    /** One letter per customer, `texts` by customer; the toast names the one, or counts them. */
    sendReminder(ids: readonly string[], texts: Readonly<Record<string, string>> = {}) {
      const customers = [...new Set(ids.map(customer))]
      const text = (key: string): string => (customers.length === 1 ? say(key, { customer: customers[0]! }) : t(`accounting.invoices.done.${key}Many`, { n: customers.length }))
      return letter(text('reminded'), text('notReminded'), () => command.sendReminder(ids, texts), 'throw')
    },
    /** Paid at the counter: all that is open, or `amount` of it, and what the rest is. */
    payCash(id: string, amount = openOf({ id }), rest: 'open' | 'discount' = 'open') {
      return change(say('cash', { number: id, amount: money(amount) }), () => command.recordPayment(id, amount, rest), 'throw')
    },
    /** Nobody can take this back, so the page asks before. Throws the reason when it is refused. */
    cancelInvoice(id: string): void {
      final(() => command.cancelInvoice(id))
      toast({ message: say('cancelled', { number: id }) })
    },
    /** The same: asked before. What the draft is called now is its number, which this answers. */
    issueInvoice(id: string, way: 'send' | 'another' | 'keep' = 'send', { mail, number = command.nextNumber() }: { mail?: string; number?: string } = {}): string {
      const name = customer(id)
      final(() => command.issueInvoice(id, { send: way !== 'keep', mail, number }))
      toast({ message: say(way === 'keep' ? 'issued' : 'issuedSent', { number, customer: name }), ...(way === 'another' ? { action: { label: t('accounting.show'), run: () => void router.push(invoiceLink(number)) } } : {}) })
      return number
    },
    sendInvoice: (id: string) => letter(say('sent', { number: id, customer: customer(id) }), say('notSent', { number: id, customer: customer(id) }), () => command.sendInvoice(id)),
    /** Undo leads back to the page it was written on. */
    discardDraft(id: string) {
      const name = customer(id)
      return change(name ? say('discarded', { customer: name }) : say('discardedBlank'), () => {
        const back = command.discardDraft(id)
        return () => { back(); void router.push(invoiceLink(id)) }
      })
    },
    duplicateInvoice, openDuplicate,
    /** What these come to, open. */
    owed: (ids: readonly string[]): number => sum(ids.map((id) => openOf({ id }))),
  }
}
