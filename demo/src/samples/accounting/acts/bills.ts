// What can be done with bills and slips, each with the words of its toast. The names are the
// `data-action` of the buttons and what an agent calls.
import * as command from '../commands/bills'
import { useWords } from '../parts/words'
import { books } from '../state/books'
import { documentOf, grossOf, senderOf } from '../state/documents'
import { useActs } from './acts'

export function useBillActs() {
  const { t, change } = useActs()
  const { money } = useWords()
  const say = (key: string, id: string): string => {
    const document = documentOf(id)
    return t(`accounting.bills.done.${key}`, document ? { party: senderOf(document), amount: money(grossOf(document)), number: books.bills[id]?.no ?? '' } : {})
  }

  return {
    approveBill: (id: string, fields: command.BillChange = {}) => {
      const { net, vat } = { ...books.bills[id], ...fields }
      return change(t('accounting.bills.done.approved', { party: senderOf(documentOf(id)!), amount: money((net ?? 0) + (vat ?? 0)) }), () => command.approveBill(id, fields), 'throw')
    },
    placeReceipt: (id: string, fields: Parameters<typeof command.placeReceipt>[1] = {}) => change(say('placed', id), () => command.placeReceipt(id, fields), 'throw'),
    returnBill: (id: string, text: string) => change(say('returned', id), () => command.returnBill(id, text), 'throw'),
    takeBackBill: (id: string) => change(say('takenBack', id), () => command.takeBackBill(id)),
    discardBill: (id: string) => change(say('discarded', id), () => command.discardBill(id)),
    isAnotherBill: (id: string) => change(say('kept', id), () => command.isAnotherBill(id)),
    reopenBill: (id: string) => change(say('reopened', id), () => command.reopenBill(id)),
  }
}
