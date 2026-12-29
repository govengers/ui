// What can be done with a line of the bank statement. Every command answers the function that takes
// exactly this back; a command that cannot be done throws `Refused` with the reason.
import { accountOf, clear, notesOn, openOf, orderedToday, owedOn, supplierOf } from '../state/derived'
import { books, freshId, mustBeCents, mustBeOpen, need, Refused, stamp, today, together, write, type Back } from '../state/books'
import { postLine, postReceipt } from '../rules/posting'
import { answers } from '../rules/opening'
import { addDays, sum } from '../rules/money'
import { isOfItems, isOfTax } from '../rules/ledger'
import { amountOf, byRule, contains as says } from '../rules/match'
import type { Line, Match, Person, Tax } from '../rules/types'

/** Reconciles the line: posts its entry, with the proposal or with another match. */
export function reconcileLine(id: string, match = need('lines', id).match): Back {
  const line = need('lines', id)
  if (line.reconciled) throw new Refused('reconciledAlready')
  if (match === undefined) throw new Refused('noMatch')
  fits(line, match)
  const chosen = match === line.match ? {} : { match, how: 'hand' as const }
  return write((to) => {
    to.patch('lines', id, { ...chosen, reconciled: true })
    if (match.kind === 'receipt') {
      const receipt = need('receipts', match.id)
      to.patch('receipts', receipt.id, { status: 'posted' })
      to.put('entries', { ...postReceipt(receipt), ...mine() })
    } else to.put('entries', { ...postLine(line, match), ...mine() })
  })
}

/** An account a line can go to by itself. */
export function mustBeFree(no: string): void {
  if (accountOf(no) === undefined) throw new Refused('noAccount', { account: no })
  if (isOfItems(no)) throw new Refused('ofItems', { account: no })
  if (isOfTax(no)) throw new Refused('ofTax', { account: no })
}

/** The match explains the whole amount, each part of it goes the way the money went, and what it settles is still open. */
function fits(line: Line, match: Match): void {
  const rest = line.amount - amountOf(match, line, books.receipts)
  if (match.kind === 'receipt') {
    if (books.receipts[match.id]?.status !== 'inbox') throw new Refused('slipUsed')
  } else if (match.kind === 'account') {
    mustBeFree(match.no)
  } else {
    if (match.items.length === 0 || new Set(match.items.map(({ id }) => id)).size < match.items.length) throw new Refused('noMatch')
    mustBeCents(...match.items.map(({ amount }) => amount))
    for (const { of, id, amount } of match.items) {
      if (Math.sign(amount) !== Math.sign(line.amount)) throw new Refused('noAmount')
      const open = of === 'invoice' ? openOf({ id }) : owedOn({ id })
      const number = of === 'invoice' ? id : (books.bills[id]?.no ?? id)
      if (open === 0) throw new Refused('paidMeanwhile', { number })
      if (Math.abs(amount) > Math.abs(open)) throw new Refused('moreThanOpen', { number, open })
    }
  }
  if (rest !== 0) throw new Refused('restOpen', { rest })
}

const mine = (): { by: Person; at: string } => ({ by: 'nele', at: stamp() })

/** Every proposal that rests on a document number, a rule or an equal balance. One step. */
export function reconcileClearLines(ids = clear.value.map((line) => line.id)): Back {
  if (ids.length === 0) throw new Refused('noneClear')
  return together(ids.map((id) => () => reconcileLine(id)))
}

/** The entry goes, the line waits again with the match it had. */
export function unreconcileLine(id: string): Back {
  const line = need('lines', id)
  const { match } = line
  if (!line.reconciled || match === undefined) throw new Refused('notReconciled')
  return write((to) => {
    to.drop('entries', match.kind === 'receipt' ? `e-${match.id}` : `e-${id}`)
    if (match.kind === 'receipt') to.patch('receipts', match.id, { status: 'inbox' })
    to.patch('lines', id, { reconciled: false })
  })
}

/** Whether a reconciled line stands on an account of its own, and not on an invoice or a bill. */
export const hasAccount = (line: Line): boolean => line.match?.kind === 'receipt' || (line.match?.kind === 'account' && line.match.split === undefined)

/** Another account for a line that is reconciled; date, amount and match stay. */
export function changeLineAccount(id: string, no: string, tax: Tax = 'none'): Back {
  const line = need('lines', id)
  const { match } = line
  if (!line.reconciled || match === undefined || !hasAccount(line)) throw new Refused('noOwnAccount')
  mustBeFree(no)
  mustBeOpen(line.date)
  return write((to) => {
    const entry = need('entries', match.kind === 'receipt' ? `e-${match.id}` : `e-${id}`)
    const before = [...(entry.before ?? []), { at: stamp(), by: 'nele' as const, postings: entry.postings }]
    if (match.kind === 'receipt') {
      const receipt = { ...need('receipts', match.id), account: no }
      to.put('receipts', receipt)
      to.put('entries', { ...postReceipt(receipt), ...mine(), before })
    } else if (match.kind === 'account') {
      const changed: Match = { kind: 'account', no, text: match.text, ...(tax === 'none' ? {} : { tax }) }
      to.patch('lines', id, { match: changed })
      to.put('entries', { ...postLine(line, changed), ...mine(), before })
    }
  })
}

/** The proposal is wrong; the line stays without one. */
export function setProposalAside(id: string): Back {
  if (need('lines', id).match === undefined) throw new Refused('noMatch')
  return write((to) => to.patch('lines', id, { match: undefined, how: 'aside' }))
}

/** Nobody has answered yet: the question goes and the line is back in the list. */
export function withdrawQuestion(id: string): Back {
  const last = notesOn('lines', id).at(-1)
  if (last?.from !== 'nele') throw new Refused('gone')
  return write((to) => to.drop('notes', last.id))
}

/** What a colleague knows about the line arrives: the words, and the proposal that follows from them. */
export function hearAboutLine(id: string): Back {
  const answer = answers[id]
  if (answer === undefined) throw new Refused('gone')
  return write((to) => {
    to.put('notes', { id: freshId('note'), on: { table: 'lines', id }, from: answer.from, at: stamp(), text: answer.text, key: id })
    to.patch('lines', id, { match: answer.match, how: 'answer' })
  })
}

/** The lines that wait without a proposal and would get one from a rule for this word. */
export const waitingWith = (word: string): Line[] => (word.trim() === '' ? [] : Object.values(books.lines).filter((line) => !line.reconciled && !line.match && line.how !== 'aside' && says(line, word.trim())))
/** From now on the bank's text decides, and it does at once for the lines that wait without a proposal. */
export function addRule(contains: string, account: string, tax: Tax = 'none'): Back {
  if (contains.trim() === '') throw new Refused('noText')
  mustBeFree(account)
  return write((to) => {
    const rule = { id: freshId('rule'), contains: contains.trim(), account, tax }
    to.put('rules', rule)
    for (const line of waitingWith(rule.contains)) to.patch('lines', line.id, { match: byRule(line, [rule]), how: 'rule' })
  })
}

/** The bank's new lines: payments of ours whose day has come, each with the bill it paid. */
export function fetchLines(): Back {
  return write((to) => {
    const { balance } = need('connections', 'bank')
    // The bank says what is on the account, too; here it is what was there and what has gone since.
    to.patch('connections', 'bank', { fetchedAt: stamp(), balance: balance - sum(orderedToday.value.map(({ order }) => order.amount)) })
    for (const { order, bill } of orderedToday.value) {
      const id = `t${Math.max(0, ...Object.keys(books.lines).map((key) => Number(key.slice(1)))) + 1}`
      const saved = order.saved === 0 ? {} : { rest: { why: 'discount' as const, of: bill.id, postings: order.waived } }
      to.put('lines', {
        id, date: today(), amount: -order.amount, party: supplierOf(bill.supplier)?.name ?? bill.supplier, text: `RG ${bill.no}`, how: 'number', reconciled: false, pays: bill.id,
        match: { kind: 'items', items: [{ of: 'bill', id: bill.id, amount: -sum([order.amount, order.saved]) }], ...saved },
      })
    }
  })
}

/** A bank lets us ask for 180 days, then it wants to be asked again. */
export const renewedUntil = (): string => addDays(today(), 180)
export function renewBank(): Back {
  return write((to) => to.patch('connections', 'bank', { until: renewedUntil() }))
}
