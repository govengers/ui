// The commands: the figures of the guided story, every refusal with its reason, and that taking
// everything back leaves the books as they were found.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { createClock, installClock } from '../../fake/clock'
import * as bank from './commands/bank'
import * as bills from './commands/bills'
import * as entries from './commands/entries'
import * as invoices from './commands/invoices'
import * as questions from './commands/questions'
import * as vat from './commands/vat'
import { lowest } from './rules/cash'
import { lineSum, sum } from './rules/money'
import { emptyRows, startRows } from './rules/opening'
import { discountFrom, invoiceTotals, postBill } from './rules/posting'
import { resultOf } from './rules/result'
import { splitOfR3 } from './seed'
import { inGerman } from './seed.de'
import { books, Refused, reset, together, write, type Back } from './state/books'
import { cashWith, direct } from './state/cash'
import * as is from './state/derived'
import { lookAt, waitingDocuments } from './state/documents'
import { historyOf } from './state/history'
import { speak } from './state/language'
import { proposalOf, reasonOf } from './state/reason'

let restore = (): void => {}
const clock = createClock(() => new Date('2026-12-08T09:06').getTime())
beforeEach(() => {
  clock.reset()
  clock.pause()
  restore = installClock(clock)
  reset(startRows())
})
afterEach(() => {
  restore()
  reset(startRows())
})

const snapshot = (): unknown => JSON.parse(JSON.stringify(books, (_, value: unknown) => (typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))) : value)))
const reason = (run: () => unknown): [string, Record<string, string | number>] => {
  try {
    run()
  } catch (failure) {
    if (failure instanceof Refused) return [failure.reason, failure.named]
    throw failure
  }
  throw new Error('it was not refused')
}
const seedLine = (id: string): number => startRows().lines.find((line) => line.id === id)!.amount
const figures = (): number[] => [is.bank.value.ledger, is.bank.value.open, is.toReconcile.value.length]

/** The story, step by step; every step answers how to take it back. */
function story(): Back[] {
  const done: Back[] = []
  done.push(bank.reconcileLine('t17'))
  expect(figures()).toEqual([2180136, -408706, 9])
  done.push(bank.reconcileClearLines())
  expect(figures()).toEqual([1397227, 374203, 4])
  done.push(bank.reconcileLine('t26'))
  expect([...figures(), is.documentsToCheck.value]).toEqual([1388587, 382843, 3, 4])
  done.push(bank.reconcileLine('t32'), bank.reconcileLine('t34'))
  expect(figures()).toEqual([1721430, 50000, 1])
  done.push(questions.askAboutLine('t29', 'jonas', 'Who is Marten Ahlers?'))
  expect([is.toReconcile.value.length, is.waiting.value.map((line) => line.id)]).toEqual([0, ['t29']])
  bank.hearAboutLine('t29')
  expect([is.toReconcile.value.length, is.waiting.value.length, proposalOf(books.lines['t29']!).key]).toEqual([1, 0, 'invoicePart'])
  done.push(bank.reconcileLine('t29'))
  expect(figures()).toEqual([1771430, 0, 0])
  expect(is.figuresOf('2026-11')['83']).toBe(262031)
  done.push(bills.approveBill('b11'))
  expect(is.figuresOf('2026-11')).toMatchObject({ 66: 167874, 83: 227033 })
  done.push(vat.fileReturn('2026-11'))
  return done
}

test('the guided story shows the figures it promises, and undoing it restores the start', () => {
  const start = snapshot()
  expect(figures()).toEqual([1946896, -175466, 10])
  const done = story()
  expect(is.bank.value).toMatchObject({ statement: 1771430, agrees: true })
  expect([is.openInvoices.value.length, sum(is.openInvoices.value.map(({ open }) => open)), is.balance('1400')]).toEqual([10, 1439555, 1439555])
  expect(resultOf(is.result.value, '2026-11')).toBe(149142)
  const days = cashWith(is.toPay.value.map(({ row }) => ({ date: is.paymentOf(row).on, of: row.id, amount: -is.paymentOf(row).amount })))
  expect([lowest(days, 'committed')?.date, lowest(days, 'committed')?.committed, lowest(days, 'withInvoices')?.withInvoices]).toEqual(['2027-01-04', -784058, 216787])
  for (const back of done.reverse()) back()
  expect(snapshot()).toEqual(start)
})

test('the counts of the navigation at the start', () => {
  expect([is.toReconcile.value.length, is.overdue.value.length, is.documentsToCheck.value]).toEqual([10, 5, 5])
  expect(is.clear.value.map((line) => line.id)).toEqual(['t17', 't27', 't28', 't30', 't31', 't33'])
  expect(is.aging.value).toEqual([{ key: 'arrived', count: 4, amount: 781230 }, { key: 'notDue', count: 5, amount: 1137695 }, { key: 'days30', count: 3, amount: 251488 }, { key: 'more', count: 2, amount: 100372 }])
  const numbers = (wanted: is.InvoiceState): string[] => is.invoiceRows.value.filter(({ state }) => state === wanted).map(({ row }) => row.no.slice(-3))
  expect([numbers('draft').length, numbers('paid'), is.invoiceRows.value.length]).toEqual([1, ['176', '178', '180', '182', '177', '186', '179', '184'], 23])
  expect([is.toPay.value.length, sum(is.toPay.value.map(({ open }) => open)), is.billRows.value.length]).toEqual([4, 489931, 16])
  expect(is.missingIn('2026-11')).toEqual({ lines: 5, bills: 1 })
})

test('a proposal says why, with figures from the books', () => {
  const why = (id: string) => reasonOf(books.lines[id]!)
  expect(why('t17')).toEqual({ key: 'discount', named: { less: 4760, percent: 2, date: '2026-11-26' } })
  expect(why('t26')).toEqual({ key: 'receiptAgain', named: { amount: 8640, date: '2026-11-10', account: '4530' } })
  expect(why('t27')).toEqual({ key: 'severalNamed', named: { first: 132680, second: 53550 } })
  expect(why('t28')).toEqual({ key: 'rule', named: { contains: 'ENTGELTABSCHLUSS', account: '4970', times: 10 } })
  expect(why('t29')).toEqual({ key: 'unknownPayer', named: { amount: 50000 } })
  expect(why('t30')).toEqual({ key: 'billNumber', named: { number: 'M-12/26' } })
  expect(why('t32')).toEqual({ key: 'swapped', named: { number: 'RE-2026-0192', written: '0129' } })
  expect(why('t34')).toEqual({ key: 'billAmount', named: { number: '7731-11' } })
  expect(proposalOf(books.lines['t17']!)).toEqual({ key: 'invoiceDiscount', named: { number: 'RE-2026-0187', percent: 2 } })
})

test('a line is reconciled once, whole, and only on what is still open', () => {
  bank.reconcileLine('t17')
  expect(reason(() => bank.reconcileLine('t17'))).toEqual(['reconciledAlready', {}])
  expect(reason(() => bank.reconcileLine('t29'))).toEqual(['noMatch', {}])
  const part = (amount: number) => ({ kind: 'items' as const, items: [{ of: 'invoice' as const, id: 'RE-2026-0185', amount }] })
  expect(reason(() => bank.reconcileLine('t29', part(40000)))).toEqual(['restOpen', { rest: 10000 }])
  expect(reason(() => bank.reconcileLine('t29', part(119001)))).toEqual(['moreThanOpen', { number: 'RE-2026-0185', open: 119000 }])
  const two = (first: number, second: number, id = 'RE-2026-0190') => ({ kind: 'items' as const, items: [{ of: 'invoice' as const, id: 'RE-2026-0185', amount: first }, { of: 'invoice' as const, id, amount: second }] })
  expect(reason(() => bank.reconcileLine('t29', two(60000, -10000)))).toEqual(['noAmount', {}])
  expect(reason(() => bank.reconcileLine('t29', two(30000, 20000, 'RE-2026-0185')))).toEqual(['noMatch', {}])
  invoices.recordPayment('RE-2026-0192', 357000)
  expect([is.settles(books.lines['t32']!), reason(() => bank.reconcileLine('t32'))]).toEqual([false, ['paidMeanwhile', { number: 'RE-2026-0192' }]])
})

test('what customers owe and what we owe moves only with an invoice or a bill', () => {
  const start = snapshot()
  const refused = (no: string) => ['ofItems', { account: no }] as [string, Record<string, string | number>]
  expect(reason(() => bank.reconcileLine('t29', { kind: 'account', no: '1400', text: 'Marten Ahlers' }))).toEqual(refused('1400'))
  expect(reason(() => bank.addRule('Speisekarten', '1400'))).toEqual(refused('1400'))
  expect(reason(() => bills.approveBill('b11', { account: '1600' }))).toEqual(refused('1600'))
  expect(reason(() => bills.matchReceipt('r5', { account: '1600' }))).toEqual(refused('1600'))
  bank.reconcileLine('t29', { kind: 'account', no: '8400', text: 'Marten Ahlers', tax: 'U19' })()
  expect(reason(() => entries.changeEntry('e-r4', [{ no: '1400', amount: 100 }, { no: '1730', amount: -100 }]))).toEqual(refused('1400'))
  expect(snapshot()).toEqual(start)
})

test('nobody books on the accounts the VAT of an entry writes on', () => {
  const start = snapshot()
  for (const account of ['1571', '1574', '1576', '1577', '1771', '1774', '1776', '1787']) {
    expect(reason(() => bills.approveBill('b11', { account }))).toEqual(['ofTax', { account }])
    expect(reason(() => bank.reconcileLine('t29', { kind: 'account', no: account, text: 'Marten Ahlers' }))).toEqual(['ofTax', { account }])
  }
  expect(snapshot()).toEqual(start)
})

test('an amount that is no whole number of cents reaches no book, whoever sent it', () => {
  const start = snapshot()
  for (const amount of [Number('500,00'), 100.5, Infinity]) {
    expect(reason(() => invoices.recordPayment('RE-2026-0185', amount))[0]).toBe('noAmount')
    expect(reason(() => bills.approveBill('b11', { net: amount, vat: 0 }))[0]).toBe('noAmount')
  }
  expect(snapshot()).toEqual(start)
})

test('a line that settles a balance is certain only as long as it is that balance', () => {
  // Every one of them, also those that were reconciled in November: each reason is true.
  for (const { id, how } of Object.values(books.lines)) if (how === 'balance') expect([id, is.balanceBehind(books.lines[id]!)?.fits]).toEqual([id, true])
  expect(reasonOf(books.lines['t06']!)).toEqual({ key: 'vatReturn', named: { month: '2026-10' } })
  entries.changeEntry('payroll-11', books.entries['payroll-11']!.postings.map((posting) => (posting.no === '1740' ? { ...posting, amount: posting.amount - 1 } : posting.no === '4120' ? { ...posting, amount: posting.amount + 1 } : posting)))
  expect(is.clear.value.map(({ id }) => id)).toEqual(['t17', 't27', 't28', 't30', 't33'])
  expect(reasonOf(books.lines['t31']!)).toEqual({ key: 'balanceMoved', named: { account: '1740', date: '2026-11-30', amount: 761245 } })
})

test('the balance is the word of the bank: what is lost or there twice shows', () => {
  expect(is.bank.value).toMatchObject({ statement: 1771430, apart: 0 })
  write((to) => to.drop('lines', 't28'))
  expect(is.bank.value).toMatchObject({ statement: 1771430, agrees: false })
  expect(is.bank.value.apart).toBe(seedLine('t28'))
})

test('several lines are one step: refused together, taken back together', () => {
  const start = snapshot()
  invoices.recordPayment('RE-2026-0183', 132680)()
  const cash = invoices.recordPayment('RE-2026-0183', 132680)
  expect(is.clear.value.map((line) => line.id)).not.toContain('t27')
  const before = snapshot()
  expect(reason(() => bank.reconcileClearLines(['t28', 't27']))[0]).toBe('paidMeanwhile')
  expect(snapshot()).toEqual(before)
  cash()
  expect(snapshot()).toEqual(start)
})

// It stopped half way: what was taken back stayed so, and the next try found another state.
test('taking back is all or nothing, too, and what was refused can be asked for again', () => {
  // The bill of November first, the one of December after it: taken back from the end.
  const back = together([() => bills.approveBill('b11'), () => bills.approveBill('b14')])
  const before = snapshot()
  const { state } = books.periods['2026-11']!
  write((to) => to.patch('periods', '2026-11', { state: 'filed' }))
  expect(reason(back)[0]).toBe('filed')
  write((to) => to.patch('periods', '2026-11', { state }))
  expect(snapshot()).toEqual(before)
  back()
  expect([books.bills['b11']!.stage, books.bills['b14']!.stage]).toEqual(['check', 'check'])
})

test('asking takes the line out of the list; taking the question back takes the answer along', () => {
  const start = snapshot()
  expect(reason(() => questions.askAboutLine('t29', 'jonas', '  '))[0]).toBe('noText')
  const back = questions.askAboutLine('t29', 'jonas', 'Who is this?')
  bank.hearAboutLine('t29')
  back()
  expect(snapshot()).toEqual(start)
})

test('a line on an account of its own: another account, a rule, back to the list', () => {
  const start = snapshot()
  const reconciled = bank.reconcileLine('t29', { kind: 'account', no: '8400', text: 'Marten Ahlers', tax: 'U19' })
  expect(books.entries['e-t29']!.postings).toEqual([{ no: '1200', amount: 50000 }, { no: '8400', amount: -42017, taxed: { tax: 'U19', amount: -7983 } }, { no: '1776', amount: -7983 }])
  const changed = bank.changeLineAccount('t29', '8300', 'U7')
  expect(books.entries['e-t29']!.postings).toEqual([{ no: '1200', amount: 50000 }, { no: '8300', amount: -46729, taxed: { tax: 'U7', amount: -3271 } }, { no: '1771', amount: -3271 }])
  expect(books.entries['e-t29']!.before).toHaveLength(1)
  expect(reason(() => bank.changeLineAccount('t05', '8300'))[0]).toBe('noOwnAccount')
  changed()
  const away = bank.unreconcileLine('t29')
  expect(is.toReconcile.value).toHaveLength(10)
  away()
  reconciled()
  const aside = bank.setProposalAside('t28')
  expect(proposalOf(books.lines['t28']!).key).toBe('aside')
  aside()
  expect(snapshot()).toEqual(start)
})

test('a rule proposes at once for the lines that wait', () => {
  const back = bank.addRule('Speisekarten', '8400', 'U19')
  expect([books.lines['t29']!.how, books.lines['t29']!.match]).toEqual(['rule', { kind: 'account', no: '8400', text: 'Marten Ahlers', tax: 'U19' }])
  back()
  expect(books.lines['t29']!.match).toBeUndefined()
})

test('a filed month refuses every write below the pages, and its return can be corrected', () => {
  expect(reason(() => vat.fileReturn('2026-11'))).toEqual(['linesOpen', { count: 5, month: '2026-11' }])
  expect(reason(() => vat.fileReturn('2026-12'))[0]).toBe('stillRunning')
  story()
  expect(books.periods['2026-11']).toMatchObject({ state: 'filed', ticket: 'demo-2026-11-0001', figures: { 83: 227033 } })
  const filed = ['filed', { month: '2026-11' }] as [string, Record<string, string | number>]
  expect(reason(() => bank.unreconcileLine('t17'))).toEqual(filed)
  expect(reason(() => bank.changeLineAccount('t28', '4930'))).toEqual(filed)
  expect(reason(() => entries.changeEntry('e-r3', splitOfR3.concat({ no: '1730', amount: -8925 })))).toEqual(filed)
  expect(reason(() => vat.correctReturn('2026-11'))[0]).toBe('nothingChanged')
  // The stamps: reversed today, the right entry beside it, and November is worth a corrected return.
  const reversed = entries.reverseEntry('e-r3', { text: 'Stamps and archive boxes', postings: [...splitOfR3, { no: '1730', amount: -8925 }] })
  expect(is.figuresOf('2026-11')).toMatchObject({ 66: 167156, 83: 227751 })
  expect(is.figuresOf('2026-12')['66']).toBe(28500)
  expect(is.balance('1730')).toBe(0)
  expect(reason(() => entries.reverseEntry('e-r3'))[0]).toBe('reversedAlready')
  vat.correctReturn('2026-11')
  expect(books.periods['2026-11']).toMatchObject({ earlier: [{ ticket: 'demo-2026-11-0001', figures: { 83: 227033 } }], ticket: 'demo-2026-11-0002', figures: { 83: 227751 } })
  expect(reason(() => entries.reverseEntry('e-t17'))[0]).toBe('bankStays')
  // The right entry went out with the corrected return: from then on it is as final as what it replaced, though it is of today.
  expect(reason(reversed)).toEqual(filed)
  expect(reason(() => entries.changeEntry('c-e-r3', [{ no: '4930', amount: 8925 }, { no: '1730', amount: -8925 }]))).toEqual(filed)
  entries.reverseEntry('c-e-r3', { text: 'Stamps', postings: [{ no: '4910', amount: 8925, taxed: { tax: 'none', amount: 0 } }, { no: '1730', amount: -8925 }] })
  expect([vat.changedSince('2026-11'), is.figuresOf('2026-11')['66'], is.balance('1730')]).toEqual([['66', '83'], 166449, 0])
})

test('a part without tax is no base of the return, whatever account it is on', () => {
  const before = is.figuresOf('2026-11')
  expect([before['46'], before['47'], before['67']]).toEqual([14900, 2831, 2831])
  // 145.00 of the software with tax on both sides, 4.00 on the same account without any.
  entries.changeEntry('e-b04', [
    { no: '4806', amount: 14500, taxed: { tax: 'RC', amount: 0 } }, { no: '4806', amount: 400, taxed: { tax: 'none', amount: 0 } },
    { no: '1577', amount: 2755 }, { no: '1787', amount: -2755 }, { no: '1730', amount: -14900 },
  ])
  const after = is.figuresOf('2026-11')
  expect([after['46'], after['47'], after['67'], after['83']! - after['ledger']!]).toEqual([14500, 2755, 2755, before['83']! - before['ledger']!])
  // Paper from the EU, and somebody takes the tax off: the return has neither side of it.
  entries.changeEntry('e-b03', [{ no: '3425', amount: 318000, taxed: { tax: 'none', amount: 0 } }, { no: '1600', amount: -318000, item: 'b03' }])
  expect([is.figuresOf('2026-11')['89'], is.figuresOf('2026-11')['89t'], is.figuresOf('2026-11')['61']]).toEqual([0, 0, 0])
  expect(reason(() => entries.changeEntry('e-r3', [{ no: '4930', amount: 8925 }, { no: '4910', amount: 0 }, { no: '1730', amount: -8925 }]))).toEqual(['nothingOnIt', { account: '4910' }])
})

// Saved without a change it had a version more, and Ines had an answer to a question nobody had answered.
test('a correction that changes nothing is refused, in an open month and after it', () => {
  const [stamps, bill] = [books.entries['e-r3']!, books.entries['e-b06']!]
  expect(reason(() => entries.changeEntry('e-r3', [...stamps.postings].reverse()))[0]).toBe('sameAsBefore')
  story()
  expect(reason(() => entries.reverseEntry('e-b06', { text: 'The same again', postings: bill.postings }))[0]).toBe('sameAsBefore')
  expect(books.entries['r-e-b06']).toBeUndefined()
})

test('what the bank was told to pay is owed until the order is cancelled, and a bill taken back is not a paid one', () => {
  story()
  bills.orderPayments(['b08'])
  expect(reason(() => entries.reverseEntry('e-b08'))).toEqual(['orderedFirst', { number: 'KM 8821' }])
  // Another account changes nothing for the supplier.
  entries.reverseEntry('e-b08', { text: 'Courier', postings: [{ no: '4730', amount: 25561, taxed: { tax: 'none', amount: 0 } }, { no: '1600', amount: -25561, item: 'b08' }] })
  expect(is.billState(books.bills['b08']!)).toBe('ordered')
  bills.cancelOrder('b08')
  entries.reverseEntry('e-b10')
  expect([is.billState(books.bills['b10']!), is.toPay.value.some(({ row }) => row.id === 'b10')]).toEqual(['reversed', false])
})

test('before that, an entry is changed in place and keeps what it was', () => {
  const start = snapshot()
  expect(reason(() => entries.changeEntry('e-r3', splitOfR3))).toEqual(['unbalanced', { rest: 8925 }])
  expect(reason(() => entries.reverseEntry('e-r3'))[0]).toBe('changeInstead')
  expect(reason(() => entries.changeEntry('m-2026-10', []))[0]).toBe('imported')
  const back = [bank.reconcileLine('t26'), entries.changeEntry('e-r3', [...splitOfR3, { no: '1730', amount: -8925 }]), questions.ask({ table: 'entries', id: 'e-r3' }, 'The boxes were 44.25.')]
  expect(books.entries['e-r3']!.before).toHaveLength(1)
  expect(is.openQuestions.value).toHaveLength(0)
  for (const undo of back.reverse()) undo()
  expect([is.openQuestions.value.length, snapshot()]).toEqual([1, start])
})

test('an invoice from the draft to the cancellation', () => {
  const start = snapshot()
  const done = [invoices.issueInvoice('draft-1')]
  expect(books.entries['e-RE-2026-0196']!.postings).toEqual([{ no: '1400', amount: 457160, item: 'RE-2026-0196' }, { no: '8300', amount: -276000 }, { no: '1771', amount: -19320 }, { no: '8400', amount: -136000 }, { no: '1776', amount: -25840 }])
  expect([books.invoices['RE-2026-0196']!.sent, books.invoices['RE-2026-0196']!.to?.zip]).toEqual(['2026-12-08', '24103'])
  expect(reason(() => invoices.sendInvoice('RE-2026-0196'))).toEqual(['sentAlready', { number: 'RE-2026-0196' }])
  done.push(invoices.cancelInvoice('RE-2026-0196'))
  expect([is.invoiceState(books.invoices['RE-2026-0196']!), is.invoiceState(books.invoices['RE-2026-0197']!), is.openOf({ id: 'RE-2026-0196' })]).toEqual(['cancelled', 'cancellation', 0])
  expect(reason(() => invoices.editDraft('RE-2026-0195', {}))[0]).toBe('issued')
  done.push(invoices.sendReminder(['RE-2026-0169', 'RE-2026-0185']))
  expect(reason(() => invoices.sendReminder(['RE-2026-0181', 'RE-2026-0169']))).toEqual(['remindedToday', { number: 'RE-2026-0169' }])
  expect(books.invoices['RE-2026-0181']!.reminders).toBeUndefined()
  expect(reason(() => invoices.sendReminder(['RE-2026-0194']))[0]).toBe('notOverdue')
  for (const back of done.reverse()) back()
  expect(snapshot()).toEqual(start)
})

test('what has been paid and is not confirmed yet is not cancelled either', () => {
  expect(reason(() => invoices.cancelInvoice('RE-2026-0192'))).toEqual(['moneyCame', { number: 'RE-2026-0192' }])
})

test('one that was issued without sending it goes out later', () => {
  const start = snapshot()
  expect(reason(() => invoices.sendInvoice('draft-1'))[0]).toBe('notIssued')
  const done = [invoices.issueInvoice('draft-1', { send: false })]
  expect(books.invoices['RE-2026-0196']!.sent).toBeUndefined()
  done.push(invoices.sendInvoice('RE-2026-0196'))
  expect(books.invoices['RE-2026-0196']!.sent).toBe('2026-12-08')
  for (const back of done.reverse()) back()
  expect(snapshot()).toEqual(start)
})

test('a letter is due after a week, and not again within a fortnight', () => {
  const due = (): string[] => is.toRemind.value.map(({ row }) => row.no.slice(-3))
  expect(due()).toEqual(['169', '174', '181', '185'])
  invoices.sendReminder(['RE-2026-0169'])
  // The other one of the same customer waits as well.
  expect(due()).toEqual(['174', '181'])
})

test('a draft follows its customer and its date, and says what it still needs', () => {
  invoices.createDraft('draft-9')
  const problems = (): string[] => invoices.draftProblems(books.invoices['draft-9']!).map(({ field }) => field)
  expect(problems()).toEqual(['customer', 'lines'])
  invoices.editDraft('draft-9', { lines: [{ text: '', qty: 0, unit: 'pcs', price: 0, tax: 'U19' }] })
  expect(problems()).toEqual(['customer', 'lines.0.text', 'lines.0.quantity', 'lines.0.price'])
  expect(reason(() => invoices.issueInvoice('draft-9'))[0]).toBe('noCustomer')
  invoices.editDraft('draft-9', { customer: 'sundpapir' })
  expect([books.invoices['draft-9']!.due, books.invoices['draft-9']!.lines[0]!.tax]).toEqual(['2027-01-07', 'IGL'])
  invoices.editDraft('draft-9', { due: '2026-12-24' })
  invoices.editDraft('draft-9', { date: '2026-12-07', customer: 'grothe' })
  expect([books.invoices['draft-9']!.due, books.invoices['draft-9']!.lines[0]!.tax]).toEqual(['2026-12-24', 'U19'])
  // The day that was agreed, chosen again: from now on it follows the date once more.
  invoices.editDraft('draft-9', { due: '2026-12-21' })
  invoices.editDraft('draft-9', { date: '2026-12-08', delivered: '2026-12-04' })
  expect(books.invoices['draft-9']).toMatchObject({ due: '2026-12-22', delivered: '2026-12-04' })
  expect(invoices.changed(books.invoices['draft-9']!, { delivered: '2026-12-08', note: ' ' })).not.toContainAnyKeys(['delivered', 'note', 'dueByHand'])
  story()
  invoices.editDraft('draft-9', { date: '2026-11-30', lines: [{ text: 'Envelopes', qty: 200, unit: 'pcs', price: 42, tax: 'U19' }] })
  expect(reason(() => invoices.issueInvoice('draft-9'))).toEqual(['filedDate', { month: '2026-11' }])
})

test('a bill: checked, corrected, sent back, copied, discarded', () => {
  const start = snapshot()
  expect(reason(() => bills.approveBill('b15'))).toEqual(['copy', { number: 'L-20417' }])
  expect(reason(() => bills.approveBill('b14', { vat: 9000 }))).toEqual(['totalWrong', { should: 60976 }])
  expect(reason(() => bills.approveBill('b14', { supplier: 'nobody' }))[0]).toBe('noSupplier')
  const done = [bills.discardBill('b15'), bills.approveBill('b14', { net: 46320, vat: 8801 }), questions.returnBill('b16', 'There is no due date. Please ask them.'), bills.matchReceipt('r5')]
  expect(books.bills['b14']!.read).toEqual({ net: 51240, vat: 9736 })
  expect([books.lines['t26']!.reconciled, is.documentsToCheck.value]).toEqual([true, 1])
  bills.receiveBill('b99')()
  for (const back of done.reverse()) back()
  expect(snapshot()).toEqual(start)
})

test('an approval can be taken back until money is on its way, and what Jonas had comes back', () => {
  const start = snapshot()
  const done = [bills.reopenBill('b12')]
  expect([is.billState(books.bills['b12']!), books.entries['e-b12'], is.toPay.value.length]).toEqual(['check', undefined, 3])
  done.push(bills.approveBill('b12'), bills.orderPayments(['b12']))
  expect(reason(() => bills.reopenBill('b12'))).toEqual(['orderedAlready', { number: '1101' }])
  // The rent stands on the statement already, reconciled or not.
  expect(reason(() => bills.reopenBill('b13'))).toEqual(['leftAlready', { number: 'M-12/26' }])
  expect(reason(() => bills.reopenBill('b07'))).toEqual(['paidMeanwhile', { number: 'L-20388' }])
  done.push(bills.cancelOrders(['b12']), questions.returnBill('b16', 'When do they want the money?'), bills.takeBackBill('b16'), bills.isAnotherBill('b15'))
  expect([books.bills['b16']!.stage, is.notesOn('bills', 'b16'), books.bills['b15']!.duplicateOf]).toEqual(['check', [], undefined])
  for (const back of done.reverse()) back()
  expect(snapshot()).toEqual(start)
})

test('what a document needs a look for is read from the books', () => {
  const look = (id: string) => lookAt(books.bills[id]!)
  expect([look('b11'), look('b12')]).toEqual([undefined, undefined])
  expect(look('b14')).toEqual({ key: 'price', named: { unit: 'tin', before: 3860, now: 4270, rise: 410, qty: 12, percent: 11, more: 4920, number: 'L-20388', date: '2026-11-18' } })
  expect([look('b15'), look('b16')]).toEqual([{ key: 'copy', named: { number: 'L-20417' } }, { key: 'noDue', named: { days: 14 } }])
  expect(waitingDocuments.value.map(({ id }) => id)).toEqual(['b11', 'r5', 'b14', 'b15', 'b16'])
  bills.receiveBill('b98')
  bills.receiveBill('b99')
  expect(look('b99')).toEqual({ key: 'copy', named: { number: '7731-12' } })
})

test('a bill of a month that was filed is posted today, and no bank pays on a weekend', () => {
  story()
  bills.approveBill('b16', { date: '2026-11-30' })
  expect([books.bills['b16']!.date, books.entries['e-b16']!.date, is.figuresOf('2026-11')['83']]).toEqual(['2026-11-30', '2026-12-08', 227033])
  expect(reason(() => bills.setPayDate('b16', '2026-12-19'))).toEqual(['noBankingDay', { date: '2026-12-19' }])
  expect(reason(() => bills.setPayDate('b16', '2026-12-07'))).toEqual(['past', {}])
  expect([is.bankingDay('2026-12-13'), is.bankingDay('2026-12-27'), is.bankingDay('2027-01-01')]).toEqual(['2026-12-11', '2026-12-24', '2026-12-31'])
})

test('the VAT of a month nobody has filed counts in the forecast with what the books say so far', () => {
  const vatOf = (): unknown => direct.value.find(({ of }) => of === 'vat:2026-11')
  expect(vatOf()).toEqual({ date: '2026-12-10', of: 'vat:2026-11', amount: -264170 })
  bills.approveBill('b11')
  expect(vatOf()).toEqual({ date: '2026-12-10', of: 'vat:2026-11', amount: -(264170 - 34998) })
  reset(emptyRows())
  expect(vatOf()).toBeUndefined()
})

test('payments: the discount as long as it holds, ordered, back from the bank as clear lines', () => {
  const start = snapshot()
  const done = [bills.discardBill('b15'), bills.approveBill('b14')]
  expect(is.paymentOf(books.bills['b14']!)).toEqual({ on: '2026-12-11', amount: 59756, saved: 1220 })
  // One that would end after the due date does not hold the payment back.
  expect(is.paymentOf({ ...books.bills['b14']!, due: '2026-12-10' })).toEqual({ on: '2026-12-10', amount: 59756, saved: 1220 })
  done.push(bills.setPayDate('b14', '2026-12-08'), bills.orderPayments(['b08', 'b14', 'b12']))
  expect(is.toPay.value.map(({ row }) => row.id)).toEqual(['b03', 'b10'])
  expect(is.bank.value.statement).toBe(1771430)
  done.push(bank.fetchLines())
  // The payment to the bookbinder goes out on Friday: it is not on the statement today.
  expect(is.clear.value.slice(6).map(({ party, amount, date }) => [party, amount, date])).toEqual([['Kurierdienst Möwe', -25561, '2026-12-08'], ['Farbwerk Lorenz GmbH', -59756, '2026-12-08']])
  expect(reason(() => bills.cancelOrder('b14'))).toEqual(['leftAlready', { number: 'L-20417' }])
  done.push(bills.cancelOrder('b12'), bank.reconcileClearLines())
  expect([is.billState(books.bills['b14']!), is.balance('3736'), is.bank.value.statement]).toEqual(['paid', -1025, 1771430 - 59756 - 25561])
  for (const back of done.reverse()) back()
  expect(snapshot()).toEqual(start)
})

test('a payment the bank has sent is not sent again, whatever becomes of its proposal', () => {
  bills.orderPayments(['b08'])
  const [open, statement] = [is.owedOn({ id: 'b08' }), is.bank.value.statement]
  bank.fetchLines()
  const line = Object.values(books.lines).find(({ pays }) => pays === 'b08')!
  bank.setProposalAside(line.id)
  bank.fetchLines()
  expect([Object.values(books.lines).filter(({ pays }) => pays === 'b08').length, is.bank.value.statement, is.bank.value.apart]).toEqual([1, statement - open, 0])
  expect(reason(() => bills.cancelOrder('b08'))[0]).toBe('leftAlready')
})

test('a discount on a purchase whose tax the buyer owes takes both sides of that tax back', () => {
  for (const [tax, account] of [['IGE', '3425'], ['RC', '4806']] as const) {
    const id = `b-${tax}`
    write((to) => to.put('bills', { ...books.bills['b11']!, id, no: id, tax, account, net: 100000, vat: 0, stage: 'approved', discount: { percent: 2, until: '2026-12-31' } }))
    write((to) => to.put('entries', postBill({ ...books.bills[id]!, date: '2026-12-01' })))
    const line = { ...books.lines['t34']!, id: `t-${tax}`, date: '2026-12-08', amount: -98000, match: { kind: 'items' as const, items: [{ of: 'bill' as const, id, amount: -100000 }], rest: { why: 'discount' as const, of: id, postings: discountFrom(books.bills[id]!, 2000) } } }
    write((to) => to.put('lines', line))
    bank.reconcileLine(line.id)
  }
  const { 83: due, ledger } = is.figuresOf('2026-12')
  expect([is.figuresOf('2026-12')['89t'], is.figuresOf('2026-12')['61'], is.figuresOf('2026-12')['47'], is.figuresOf('2026-12')['67'], due]).toEqual([18620, 18620, 18620, 18620, ledger!])
})

test('what a bank kept is a fee in the history, and of several documents the one it was taken from says so', () => {
  const fee = (of: string) => ({ why: 'fee' as const, of, postings: [{ no: '4970', amount: 500 }] })
  bank.reconcileLine('t29', { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 30000 }, { of: 'invoice', id: 'RE-2026-0190', amount: 20500 }], rest: fee('RE-2026-0190') })
  const settled = (id: string) => historyOf(books.invoices[id]!).flatMap((each) => ('amount' in each ? [[each.what, each.amount]] : []))
  expect([settled('RE-2026-0185'), settled('RE-2026-0190')]).toEqual([[['paid', 30000]], [['paid', 20000], ['fee', 500]]])
})

test('the books speak the language of the page, also what is taken back in the other one, and the words of the visitor stay', () => {
  const texts = (): string[] => [books.invoices['RE-2026-0187']!.lines[1]!.text, books.bills['b11']!.text, books.entries['e-r3']!.text]
  const back = bills.approveBill('b11')
  invoices.saveDraft({ ...books.invoices['draft-1']!, lines: [{ ...books.invoices['draft-1']!.lines[0]!, text: 'Mein eigener Text' }] })
  speak('de')
  expect(texts()).toEqual(['Handzettel A6', 'Feinkarton, 12 Pakete', 'Briefmarken und Archivkartons'])
  expect(books.entries['e-b11']!.text).toBe('Feinkarton, 12 Pakete')
  back()
  expect([books.bills['b11']!.text, books.invoices['draft-1']!.lines[0]!.text]).toEqual(['Feinkarton, 12 Pakete', 'Mein eigener Text'])
  speak('en')
  expect(texts()).toEqual(['Flyers A6', 'Cotton board, 12 packs', 'Stamps and archive boxes'])
})

test('what the visitor writes stays, also where the sample has the same words in the other language', () => {
  speak('de')
  try {
    invoices.saveDraft({ ...books.invoices['draft-1']!, lines: [{ ...books.invoices['draft-1']!.lines[0]!, text: 'Flyers A6' }] })
    expect(books.invoices['draft-1']!.lines[0]!.text).toBe('Flyers A6')
    invoices.saveDraft({ ...books.invoices['draft-1']!, lines: [] })()
    expect(books.invoices['draft-1']!.lines[0]!.text).toBe('Flyers A6')
    bills.receiveBill('new')
    expect(books.bills['new']!.text).toBe('Strom, Dezember')
    // There and back again: the words that were in the other language already are the visitor's.
    speak('en')
    speak('de')
    expect([books.invoices['draft-1']!.lines[0]!.text, books.invoices['RE-2026-0187']!.lines[1]!.text]).toEqual(['Flyers A6', 'Handzettel A6'])
  } finally {
    speak('en')
  }
  expect([books.invoices['draft-1']!.lines[0]!.text, books.invoices['RE-2026-0187']!.lines[1]!.text]).toEqual(['Flyers A6', 'Flyers A6'])
})

test('every text of the seed has its German', () => {
  const said = [...Object.values(books.invoices).flatMap(({ lines }) => lines), ...Object.values(books.bills), ...Object.values(books.receipts)].map(({ text }) => text)
  expect(said.filter((text) => !(text in inGerman))).toEqual([])
  expect(new Set(Object.values(inGerman)).size).toBe(Object.keys(inGerman).length)
})

test('an invoice comes to the same in the editor, on its paper and in the books, and its cancellation takes all of it back', () => {
  const [board, offcuts] = [{ text: 'Mounting board, cut', qty: 1.15, unit: 'pcs', price: 1290, tax: 'U19' }, { text: 'Offcuts', qty: 1, unit: 'pcs', price: 50, tax: 'U19' }] as const
  invoices.saveDraft({ ...invoices.newDraft('draft-cent'), customer: 'queller', lines: [board] })
  expect([lineSum(board), invoiceTotals({ lines: [board] })]).toMatchObject([1484, { net: 1484, vat: 282, gross: 1766 }])
  const before = is.balance('1400')
  invoices.issueInvoice('draft-cent')
  expect(is.balance('1400') - before).toBe(1766)
  // 1.15 times 12.90 and 19 % of 0.50 both end in half a cent: the way back has to round like the way there.
  for (const lines of [[board], [offcuts], [board, offcuts]]) {
    const back = lines.map((line) => ({ ...line, qty: -line.qty }))
    expect([invoiceTotals({ lines: back }).net, invoiceTotals({ lines: back }).vat]).toEqual([-invoiceTotals({ lines }).net, -invoiceTotals({ lines }).vat])
  }
  const issued = is.openInvoices.value.find(({ open }) => open === 1766)!.row.id
  invoices.cancelInvoice(issued)
  expect([is.balance('1400') - before, is.openOf({ id: issued })]).toEqual([0, 0])
})
