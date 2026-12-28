// What the views of Strazze can do, for the agent and for the search dialog: the names are those on the
// buttons (`data-action`). acts/agent.ts binds them while their view is open.
import type { AgentAction } from '../../../../ui/agent/types'

const line = 'The id of a bank line, t29'
const account = 'The number of an account, 4970'

export const bankActions = {
  placeLine: { name: 'placeLine', description: 'Places a bank line where its proposal says: the entry is posted, the invoice or bill is settled.', params: { line }, page: 'bank.lines', mutating: true },
  placeClearLines: { name: 'placeClearLines', description: 'Places every line whose document number, rule or balance leaves no doubt.', page: 'bank.lines', mutating: true },
  unplaceLine: { name: 'unplaceLine', description: 'Takes a placed line back, as long as its month is not filed.', params: { line }, page: 'bank.lines', mutating: true },
  changeLineAccount: { name: 'changeLineAccount', description: 'Books a placed line on another account.', params: { line, account }, page: 'bank.lines', mutating: true },
  askAboutLine: { name: 'askAboutLine', description: 'Asks a colleague about a line nobody can place. It waits for the answer.', params: { line, to: 'jonas (office) or ines (tax adviser)', question: 'One sentence' }, page: 'bank.lines', mutating: true },
  addRule: { name: 'addRule', description: 'From now on proposes an account for every line whose text contains a word.', params: { contains: 'A word of the text the bank sends', account }, page: 'bank.lines', mutating: true },
  fetchLines: { name: 'fetchLines', description: 'Asks the bank for new lines.', page: 'bank.lines', mutating: true },
} satisfies Record<string, AgentAction>

const invoice = 'The number of an invoice, RE-2026-0169'

export const invoiceActions = {
  sendReminder: { name: 'sendReminder', description: 'Sends the next reminder for overdue invoices; those of one customer share a letter.', params: { invoices: 'Numbers of overdue invoices, separated by commas' }, page: 'invoices.list', mutating: true },
  recordPayment: { name: 'recordPayment', description: 'Books what is open on an invoice as paid in cash.', params: { invoice }, page: 'invoices.list', mutating: true },
  cancelInvoice: { name: 'cancelInvoice', description: 'Cancels an unpaid invoice with a cancellation of its own number. Cannot be undone: ask first.', params: { invoice }, page: 'invoices.list', mutating: true },
} satisfies Record<string, AgentAction>

export const undo: AgentAction = { name: 'undo', description: 'Takes the last change back.', page: 'strazze', mutating: true }

export const actions: readonly AgentAction[] = [...Object.values(bankActions), ...Object.values(invoiceActions), undo]
