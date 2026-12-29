// What the views of Strazze can do, for the agent and for the search dialog: the names are those on the
// buttons (`data-action`). acts/agent.ts binds them while their view is open.
import type { AgentAction } from '../../../../ui/agent/types'

const line = 'The id of a bank line, t29'
const account = 'The number of an account, 4970'

export const bankActions = {
  reconcileLine: { name: 'reconcileLine', description: 'Reconciles a bank line as it is proposed: the entry is posted, the invoice or bill is settled.', params: { line }, page: 'bank.lines', mutating: true },
  reconcileClearLines: { name: 'reconcileClearLines', description: 'Reconciles every line whose document number, rule or balance leaves no doubt.', page: 'bank.lines', mutating: true },
  unreconcileLine: { name: 'unreconcileLine', description: 'Takes a reconciled line back, as long as its month is not filed.', params: { line }, page: 'bank.lines', mutating: true },
  changeLineAccount: { name: 'changeLineAccount', description: 'Books a reconciled line on another account.', params: { line, account }, page: 'bank.lines', mutating: true },
  askAboutLine: { name: 'askAboutLine', description: 'Asks a colleague about a line nobody can reconcile. It waits for the answer.', params: { line, to: 'jonas (office) or ines (tax adviser)', question: 'One sentence' }, page: 'bank.lines', mutating: true },
  addRule: { name: 'addRule', description: 'From now on proposes an account for every line whose text contains a word.', params: { contains: 'A word of the text the bank sends', account }, page: 'bank.lines', mutating: true },
  fetchLines: { name: 'fetchLines', description: 'Asks the bank for new lines.', page: 'bank.lines', mutating: true },
} satisfies Record<string, AgentAction>

const invoice = 'The number of an invoice, RE-2026-0169'

export const invoiceActions = {
  sendReminder: { name: 'sendReminder', description: 'Sends the next reminder for overdue invoices; those of one customer share a letter.', params: { invoices: 'Numbers of overdue invoices, separated by commas' }, page: 'invoices.list', mutating: true },
  recordPayment: { name: 'recordPayment', description: 'Books a cash payment for an invoice: all that is open, or an amount.', params: { invoice, amount: 'In cents; without it everything that is open' }, page: 'invoices.list', mutating: true },
  issueInvoice: { name: 'issueInvoice', description: 'Gives a draft its number, books it and mails it to the customer. Cannot be undone: ask first.', params: { draft: 'The id of a draft, draft-1', mail: 'no: it is issued and not sent' }, page: 'invoices.detail', mutating: true },
  sendInvoice: { name: 'sendInvoice', description: 'Mails an invoice that was issued without being sent.', params: { invoice }, page: 'invoices.list', mutating: true },
  duplicateInvoice: { name: 'duplicateInvoice', description: 'Begins a draft with the customer and the lines of an invoice, dated today.', params: { invoice }, page: 'invoices.list', mutating: true },
  discardDraft: { name: 'discardDraft', description: 'Throws a draft away. Can be undone.', params: { draft: 'The id of a draft, draft-1' }, page: 'invoices.detail', mutating: true },
  saveCustomer: { name: 'saveCustomer', description: 'Writes down a new customer: name and address, the mail for invoices, the days to pay.', params: { name: 'Name on the invoice', street: 'Street and number', zip: 'Postcode', city: 'Town', mail: 'Where invoices go', days: 'Days to pay, 14 without it' }, page: 'invoices.detail', mutating: true },
  cancelInvoice: { name: 'cancelInvoice', description: 'Cancels an unpaid invoice with a cancellation of its own number. Cannot be undone: ask first.', params: { invoice }, page: 'invoices.list', mutating: true },
} satisfies Record<string, AgentAction>

const entry = 'The id of an entry, e-b11 for that of bill b11'

/** Offered wherever an entry can be opened. */
export const entryActions = {
  changeEntry: { name: 'changeEntry', description: 'Puts an entry of an open month on another account, whole. The tax follows the account.', params: { entry, account }, page: 'strazze', mutating: true },
  reverseEntry: { name: 'reverseEntry', description: 'Takes back an entry of a filed month with a mirrored one of today and, with an account, writes the right one beside it.', params: { entry, account: 'The account it should have been on; empty to only take it back' }, page: 'strazze', mutating: true },
  answerQuestion: { name: 'answerQuestion', description: 'Answers a question of the tax adviser or the office about an entry.', params: { entry, text: 'One or two sentences' }, page: 'strazze', mutating: true },
} satisfies Record<string, AgentAction>

export const vatActions = {
  fileReturn: { name: 'fileReturn', description: 'Files the VAT return of a month and closes it. Cannot be undone: ask first, and name the amount.', params: { month: 'yyyy-mm' }, page: 'vat.return', mutating: true },
  correctReturn: { name: 'correctReturn', description: 'Files the return of a month again after an entry of it was reversed. Ask first.', params: { month: 'yyyy-mm' }, page: 'vat.return', mutating: true },
} satisfies Record<string, AgentAction>

const bill = 'The id of a bill, b14'

export const billActions = {
  approveBill: { name: 'approveBill', description: 'Approves a bill as it was read, with what the visitor has corrected so far: it is posted and waits to be paid.', params: { bill }, page: 'bills.check', mutating: true },
  returnBill: { name: 'returnBill', description: 'Gives a bill back to Jonas with a question.', params: { bill, question: 'One sentence' }, page: 'bills.check', mutating: true },
  takeBackBill: { name: 'takeBackBill', description: 'Takes a bill back from Jonas, to check it oneself.', params: { bill }, page: 'bills.check', mutating: true },
  discardBill: { name: 'discardBill', description: 'Takes a document out of the list: a second copy, or something that is no bill.', params: { bill }, page: 'bills.check', mutating: true },
  isAnotherBill: { name: 'isAnotherBill', description: 'Says that a bill that looks like a second copy is one of its own.', params: { bill }, page: 'bills.check', mutating: true },
  matchReceipt: { name: 'matchReceipt', description: 'Matches a receipt to the bank line that paid it.', params: { receipt: 'The id of a receipt, r5' }, page: 'bills.check', mutating: true },
} satisfies Record<string, AgentAction>

export const payActions = {
  setPayDate: { name: 'setPayDate', description: 'Sets the day on which an approved bill is paid. Banks pay on working days.', params: { bill, day: 'yyyy-mm-dd, today or later' }, page: 'bills.pay', mutating: true },
  orderPayments: { name: 'orderPayments', description: 'Tells the bank to pay approved bills on their days. Money leaves: ask first.', params: { bills: 'Ids of approved bills, separated by commas' }, page: 'bills.pay', mutating: true },
  cancelOrder: { name: 'cancelOrder', description: 'Cancels an ordered payment, as long as it has not left the account.', params: { bill }, page: 'bills.pay', mutating: true },
} satisfies Record<string, AgentAction>

export const billListActions = {
  reopenBill: { name: 'reopenBill', description: 'Takes an approval back: the entry goes and the bill waits to be checked again. Not once it is ordered.', params: { bill }, page: 'bills.all', mutating: true },
} satisfies Record<string, AgentAction>

export const undo: AgentAction = { name: 'undo', description: 'Takes the last change back.', page: 'strazze', mutating: true }

export const actions: readonly AgentAction[] = [...Object.values(bankActions), ...Object.values(invoiceActions), ...Object.values(billActions), ...Object.values(payActions), ...Object.values(billListActions), ...Object.values(entryActions), ...Object.values(vatActions), undo]
