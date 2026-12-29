// The guided story (specification, part 7): from ten open bank lines to a filed return for November.
// A step names what to press by the row and the action, so it holds at every width; what it says is
// asked when it begins, with the figures of the books as they stand then.
import { formatNumber } from '../../../../ui/format'
import type { Story, StoryStep } from '../sample'
import { storyTexts } from './messages/story'
import { sum } from './rules/money'
import { billGross } from './rules/posting'
import { vatDueOf } from './rules/vat'
import { lowest } from './rules/cash'
import { books, isFiled } from './state/books'
import { cashWith, counted, tickedOf } from './state/cash'
import { bank, clear, customerOf, figuresOf, openOf, paymentOf, toPay, toReconcile } from './state/derived'
import { begun } from './views/bank/ask'

const month = '2026-11'
type Key = keyof typeof storyTexts.en
type Named = Record<string, string | number>

const lang = (): 'en' | 'de' => (document.documentElement.lang === 'de' ? 'de' : 'en')
const money = (cents: number): string => formatNumber(cents / 100, lang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace('-', '\u2212')
const weekday = (day: string): string => new Intl.DateTimeFormat(lang(), { weekday: 'long' }).format(new Date(`${day}T12:00`))
const date = (day: string): string => day.split('-').reverse().join('.')
const due = (): string => money(figuresOf(month)['83'] ?? 0)
/** The bill of November that waits to be checked, as long as nobody throws it away. */
const bill = () => books.bills['b11']
const billNamed = (): Named => { const it = bill(); return it ? { gross: money(billGross(it)), vat: money(it.vat) } : {} }

const say = (key: Key, named: () => Named = () => ({})) => (): string => {
  const values = named()
  return storyTexts[lang()][key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''))
}
/** So narrow that the list and what is open need not stand side by side in every look. */
const small = (): boolean => matchMedia('(max-width: 75rem)').matches
const unknown = (): Named => ({ amount: money(books.lines['t29']!.amount), party: books.lines['t29']!.party })
const at = (selector: string): StoryStep['target'] => ({ selector })
/** On the page of November, and not of a month somebody has gone to: the sentences are about its figures. */
const onReturn = (selector: string): StoryStep['target'] => at(`[data-page="vat.return"][data-month="${month}"] ${selector}`)
const row = (id: string, control = '[data-action="reconcileLine"]'): StoryStep['target'] => at(`[data-page="bank.lines"] [data-row="${id}"] ${control}`)
/** Confirm at the foot of the open line. */
const opened = at('[data-page="bank.lines"] .ui-pane-foot [data-action="reconcileLine"]')

/** What was invoiced and is waived with this line. */
const discount = (id: string): Named => {
  const { match } = books.lines[id]!
  const [first] = match?.kind === 'items' ? match.items : []
  const waived = match?.kind === 'items' ? sum((match.rest?.postings ?? []).map(({ amount }) => amount)) : 0
  return { paid: money(books.lines[id]!.amount), gross: money(first?.amount ?? 0), less: money(waived), percent: customerOf(books.invoices[first?.id ?? '']?.customer ?? '')?.discount?.percent ?? 0 }
}
/** What stays open on the invoice this line pays a part of. */
const restAfter = (id: string): number => {
  const { match, reconciled } = books.lines[id]!
  const [first] = match?.kind === 'items' ? match.items : []
  return first === undefined ? 0 : openOf(first) - (reconciled ? 0 : first.amount)
}

/** What follows from it: the day the tax goes out, and how low the account gets with the bills that are ticked, reckoned as the page beside it does. */
const end = (): Named => {
  const ticked = tickedOf(toPay.value.map(({ row }) => row.id))
  const low = lowest(cashWith(toPay.value.filter(({ row }) => ticked.includes(row.id)).map(({ row }) => { const { on, amount } = paymentOf(row); return { date: on, of: row.id, amount: -amount } })), counted.value ? 'withInvoices' : 'committed')!
  return { due: due(), date: date(vatDueOf(month)), low: money(counted.value ? low.withInvoices : low.committed), day: date(low.date) }
}

export const story: Story = {
  goal: storyTexts.en.goal,
  steps: [
    { path: '/', target: at('[data-page="bank.lines"] .equation'), look: true, say: say('open', () => ({ day: weekday(vatDueOf(month)), n: toReconcile.value.length, statement: money(bank.value.statement) })) },
    { target: row('t17'), say: say('discount', () => discount('t17')) },
    { target: at('[data-page="bank.lines"] [data-action="reconcileClearLines"]'), say: say('clear', () => ({ n: clear.value.length })) },
    // At a desk the first line that is left is open already; from then on the next one opens by itself.
    { when: small, target: row('t26', '[data-opens="reconcileLine"]'), say: say('look', () => ({ n: toReconcile.value.length })) },
    { path: '/?line=t26', target: opened, say: say('slip') },
    { path: '/?line=t29', target: at('[data-page="bank.lines"] [data-opens="askAboutLine"]'), say: say('ask', unknown) },
    { target: at('[data-page="bank.lines"] [data-action="askAboutLine"]'), say: () => say(begun['t29']?.to === 'ines' ? 'sendInes' : 'send')() },
    { path: '/?line=t32', target: opened, say: say('swapped', () => ({ written: '0129', meant: '0192' })) },
    { path: '/?line=t34', target: opened, say: say('power') },
    // It comes back to the first list, also to somebody who went to look where it waits.
    // Whoever asked Ines knows as much as before: the way to Jonas stands in the same place.
    { path: '/?line=t29', target: at('[data-page="bank.lines"] .ui-pane-foot :is([data-action="reconcileLine"], [data-opens="askAboutLine"])'), say: () => (books.lines['t29']!.match ? say('answered', () => ({ rest: money(restAfter('t29')) })) : say('notKnown'))() },
    { path: '/', target: at('[data-page="bank.lines"] .next a[href*="/vat"]'), say: say('agree', () => ({ statement: money(bank.value.statement) })) },
    { target: onReturn('[data-check="bills"] a'), say: say('return', () => ({ due: due() })) },
    // The button approves whatever is open: only while that is the bill the sentence is about.
    { target: at('[data-page="bills.check"]:has([data-row="b11"][data-current]) [data-action="approveBill"]'), say: () => say(bill() ? 'bill' : 'billGone', billNamed)() },
    { path: `/vat/${month}`, target: onReturn('.lead'), look: true, say: () => say(bill()?.stage === 'approved' ? 'back' : 'backOpen', () => ({ ...billNamed(), due: due() }))() },
    { target: onReturn('[data-check="mine"] input'), value: 'yes', say: say('sure') },
    { target: onReturn('[data-opens="fileReturn"]'), say: say('file') },
    { target: at('dialog[open] [data-action="fileReturn"]'), say: say('yes') },
    // The tax office takes its time: that is no step nobody can find.
    { target: onReturn(':is(.receipt, [data-failed])'), wait: true, say: say('sending') },
    { target: onReturn(':is(.receipt, [data-failed])'), look: true, say: () => say(isFiled(month) ? 'receipt' : 'failed')() },
    { path: '/bills/pay', target: at(`[data-page="bills.pay"] .direct [data-key="vat:${month}"]`), look: true, say: () => say(isFiled(month) ? 'taken' : 'takenOpen', end)() },
    { path: '/bills/pay', target: at('[data-page="bills.pay"] .lowest'), look: true, say: () => say(counted.value ? 'end' : 'endSure', end)() },
  ],
}
