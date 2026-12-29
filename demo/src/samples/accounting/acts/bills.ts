// What can be done with bills and slips, each with the words of its toast. The names are the
// `data-action` of the buttons and what an agent calls.
import * as command from '../commands/bills'
import { returnBill } from '../commands/questions'
import { useWords } from '../parts/words'
import { sum } from '../rules/money'
import { books, need } from '../state/books'
import { paymentOf } from '../state/derived'
import { documentOf, grossOf, senderOf } from '../state/documents'
import { useActs } from './acts'

export function useBillActs() {
  const { t, change, outside } = useActs()
  const { money, date } = useWords()
  const say = (key: string, id: string): string => {
    const document = documentOf(id)
    return t(`accounting.bills.done.${key}`, document ? { party: senderOf(document), amount: money(grossOf(document)), number: books.bills[id]?.no ?? '' } : {})
  }

  return {
    approveBill: (id: string, fields: command.BillChange = {}) => {
      const { net, vat } = { ...books.bills[id], ...fields }
      return change(t('accounting.bills.done.approved', { party: senderOf(documentOf(id)!, fields.supplier), amount: money((net ?? 0) + (vat ?? 0)) }), () => command.approveBill(id, fields), 'throw')
    },
    matchReceipt: (id: string, fields: Parameters<typeof command.matchReceipt>[1] = {}) => change(say('matched', id), () => command.matchReceipt(id, fields), 'throw'),
    returnBill: (id: string, text: string) => change(say('returned', id), () => returnBill(id, text), 'throw'),
    takeBackBill: (id: string) => change(say('takenBack', id), () => command.takeBackBill(id)),
    discardBill: (id: string) => change(say('discarded', id), () => command.discardBill(id)),
    isAnotherBill: (id: string) => change(say('kept', id), () => command.isAnotherBill(id)),
    setPayDate: (id: string, day: string) => change(t('accounting.pay.done.moved', { party: senderOf(documentOf(id)!), date: date(day) }), () => command.setPayDate(id, day)),
    /** Asks the bank first, for what was on the screen when somebody said yes; its silence is a reason like any other. Taken back, the orders are cancelled, which it only allows until the money has left. */
    async orderPayments(ids: readonly string[], seen: command.Seen = new Map(ids.map((id) => [id, paymentOf(need('bills', id))]))): Promise<boolean> {
      const amount = sum(ids.map((id) => seen.get(id)!.amount))
      await outside('bankSilent')
      return change(t('accounting.pay.done.ordered', { n: ids.length, amount: money(amount) }, ids.length), () => {
        command.orderPayments(ids, seen)
        return () => { command.cancelOrders(ids) }
      }, 'throw')
    },
    cancelOrders: (ids: readonly string[]) => change(ids.length === 1 ? t('accounting.bills.done.orderCancelled', { party: senderOf(documentOf(ids[0]!)!), amount: money(books.orders[ids[0]!]?.amount ?? 0) }) : t('accounting.pay.done.cancelled', { n: ids.length }, ids.length), () => command.cancelOrders(ids)),
    reopenBill: (id: string) => change(say('reopened', id), () => command.reopenBill(id)),
  }
}
