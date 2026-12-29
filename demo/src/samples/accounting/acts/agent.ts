// The declared actions of a view, bound to what its buttons do, for as long as the view is open. A
// refusal reaches the agent as the same sentence the visitor would read.
import { effectScope, watch } from 'vue'
import { useAgentAction } from '../../../../../ui/agent/registry'
import { bankActions, billActions, billListActions, entryActions, invoiceActions, payActions, vatActions } from '../actions'
import type { BillChange } from '../commands/bills'
import { useAccountOptions } from '../parts/accounts'
import { owedTo, partsOf, type Part } from '../rules/parts'
import type { Entry, Line, Person } from '../rules/types'
import { need } from '../state/books'
import { accountOf, clear } from '../state/derived'
import { filing } from '../state/filing'
import { useActs } from './acts'
import { useBankActs } from './bank'
import { useBillActs } from './bills'
import { useCustomerActs } from './customers'
import { askedBy, useEntryActs } from './entries'
import { useInvoiceActs } from './invoices'
import { useVatActs } from './vat'

type Given = Record<string, unknown>

/** Offered only while it has something to do, to the search as to an assistant. */
export function offerWhile(can: () => boolean, ...offer: Parameters<typeof useAgentAction>): void {
  watch(can, (now, _, stop) => {
    if (!now) return
    const scope = effectScope(true)
    scope.run(() => useAgentAction(...offer))
    stop(() => scope.stop())
  }, { immediate: true })
}

export function offerBankActs(): void {
  const acts = useBankActs()
  const { taxFor } = useAccountOptions()
  const { worded } = useActs()
  const lineOf = ({ line }: Given): Line => worded(() => need('lines', String(line)))
  useAgentAction(bankActions.reconcileLine, (given) => acts.reconcileLine(lineOf(given)))
  // As its button, which goes when there is nothing to confirm.
  offerWhile(() => clear.value.length > 0, bankActions.reconcileClearLines, () => acts.reconcileClearLines())
  useAgentAction(bankActions.unreconcileLine, (given) => acts.unreconcileLine(lineOf(given)))
  useAgentAction(bankActions.changeLineAccount, (given) => acts.changeLineAccount(lineOf(given), String(given['account']), taxFor(String(given['account']), lineOf(given).amount)))
  useAgentAction(bankActions.askAboutLine, (given) => acts.askAboutLine(lineOf(given), given['to'] as Person, String(given['question'] ?? '')))
  useAgentAction(bankActions.addRule, ({ contains, account }) => acts.addRule(String(contains ?? ''), String(account), taxFor(String(account), -1)))
  useAgentAction(bankActions.fetchLines, () => acts.fetchLines())
}

export function offerInvoiceActs(): void {
  const acts = useInvoiceActs()
  const { saveCustomer } = useCustomerActs()
  useAgentAction(invoiceActions.sendReminder, ({ invoices }) => acts.sendReminder(String(invoices ?? '').split(',').map((number) => number.trim()).filter(Boolean)))
  useAgentAction(invoiceActions.recordPayment, ({ invoice, amount }) => acts.payCash(String(invoice), amount === undefined ? undefined : Number(amount)))
  useAgentAction(invoiceActions.issueInvoice, ({ draft, mail }) => acts.issueInvoice(String(draft), mail === 'no' ? 'keep' : 'send'))
  useAgentAction(invoiceActions.sendInvoice, ({ invoice }) => acts.sendInvoice(String(invoice)))
  useAgentAction(invoiceActions.duplicateInvoice, ({ invoice }) => acts.duplicateInvoice(String(invoice)))
  useAgentAction(invoiceActions.discardDraft, ({ draft }) => acts.discardDraft(String(draft)))
  const text = (value: unknown): string => String(value ?? '')
  useAgentAction(invoiceActions.saveCustomer, async ({ name, street, zip, city, mail, days }) => { await saveCustomer({ name: text(name), street: text(street), zip: text(zip), city: text(city), mail: text(mail), days: Number(days ?? 14) }) })
  useAgentAction(invoiceActions.cancelInvoice, ({ invoice }) => acts.cancelInvoice(String(invoice)))
}

export function offerEntryActs(): void {
  const acts = useEntryActs()
  const { worded } = useActs()
  const entryOf = ({ entry }: Given): Entry => worded(() => need('entries', String(entry)))
  /** All of it on one account, as the form does it when nobody splits. */
  const onto = (entry: Entry, no: string): { kept: Entry['postings']; parts: Part[] } => {
    const { kept } = partsOf(entry.postings)
    return { kept, parts: [{ no, tax: accountOf(no)?.tax ?? 'none', amount: owedTo(kept) }] }
  }
  useAgentAction(entryActions.changeEntry, (given) => {
    const { kept, parts } = onto(entryOf(given), String(given['account']))
    return acts.changeEntry(entryOf(given), kept, parts)
  })
  useAgentAction(entryActions.reverseEntry, (given) => acts.reverseEntry(entryOf(given), given['account'] ? onto(entryOf(given), String(given['account'])) : undefined))
  useAgentAction(entryActions.answerQuestion, (given) => acts.say(entryOf(given), askedBy(String(given['entry'])) ?? 'ines', String(given['text'] ?? '')))
}

export function offerVatActs(): void {
  const { fileReturn, correctReturn } = useVatActs()
  /** The page shows why it did not go through; the agent has to be told. */
  const orFail = async (sent: Promise<boolean>): Promise<void> => { if (!(await sent)) throw new Error(filing.value?.job.error ?? '') }
  useAgentAction(vatActions.fileReturn, ({ month }) => orFail(fileReturn(String(month))))
  useAgentAction(vatActions.correctReturn, ({ month }) => orFail(correctReturn(String(month))))
  offerEntryActs()
}

/** `typed` is what the visitor has corrected in a document and not approved yet. */
export function offerBillActs(typed: Readonly<Record<string, BillChange>>): void {
  const acts = useBillActs()
  const { worded } = useActs()
  const idOf = ({ bill }: Given): string => worded(() => need('bills', String(bill))).id
  useAgentAction(billActions.approveBill, (given) => acts.approveBill(idOf(given), typed[idOf(given)]))
  useAgentAction(billActions.returnBill, (given) => acts.returnBill(idOf(given), String(given['question'] ?? '')))
  useAgentAction(billActions.takeBackBill, (given) => acts.takeBackBill(idOf(given)))
  useAgentAction(billActions.discardBill, (given) => acts.discardBill(idOf(given)))
  useAgentAction(billActions.isAnotherBill, (given) => acts.isAnotherBill(idOf(given)))
  useAgentAction(billActions.matchReceipt, ({ receipt }) => acts.matchReceipt(worded(() => need('receipts', String(receipt))).id))
}

export function offerPayActs(): void {
  const acts = useBillActs()
  const { worded } = useActs()
  const idOf = (bill: unknown): string => worded(() => need('bills', String(bill).trim())).id
  useAgentAction(payActions.setPayDate, ({ bill, day }) => acts.setPayDate(idOf(bill), String(day)))
  useAgentAction(payActions.orderPayments, ({ bills }) => acts.orderPayments(String(bills ?? '').split(',').filter((id) => id.trim() !== '').map(idOf)))
  useAgentAction(payActions.cancelOrder, ({ bill }) => acts.cancelOrders([idOf(bill)]))
}

export function offerBillListActs(): void {
  const { reopenBill } = useBillActs()
  const { worded } = useActs()
  useAgentAction(billListActions.reopenBill, ({ bill }) => reopenBill(worded(() => need('bills', String(bill))).id))
}
