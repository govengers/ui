// Corrections of entries: changed while the month is open, reversed once it is filed.
import { sum } from '../rules/money'
import { isOfItems } from '../rules/ledger'
import { partsOf } from '../rules/parts'
import { mirror } from '../rules/posting'
import type { Entry, Posting } from '../rules/types'
import { taxMonthOf } from '../rules/vat'
import { books, isSent, need, Refused, stamp, today, write, type Back } from '../state/books'
import { accountOf } from '../state/derived'
import { onStatement } from './bills'

function mustAddUp(postings: readonly Posting[]): void {
  const rest = sum(postings.map(({ amount }) => amount))
  if (postings.length < 2 || rest !== 0) throw new Refused('unbalanced', { rest })
  const unknown = postings.find(({ no }) => accountOf(no) === undefined)
  if (unknown) throw new Refused('noAccount', { account: unknown.no })
  const loose = postings.find(({ no, item }) => isOfItems(no) && item === undefined)
  if (loose) throw new Refused('ofItems', { account: loose.no })
  const empty = postings.find(({ amount }) => amount === 0)
  if (empty) throw new Refused('nothingOnIt', { account: empty.no })
}
/** What stands there already is no correction: nobody gets it as an answer. */
function mustChange(before: readonly Posting[], after: readonly Posting[]): void {
  // With the tax code: a sale to the EU and one without tax have the same amounts.
  const said = (postings: readonly Posting[]): string => [...postings.map(({ no, item = '', amount }) => `${no} ${item} ${amount}`), ...partsOf(postings).parts.map(({ no, tax, amount }) => `${no} ${tax} ${amount}`)].sort().join()
  if (said(before) === said(after)) throw new Refused('sameAsBefore')
}
/** The bank pays what was owed when the payment was ordered: before that changes, the order goes. */
function mustNotBeOrdered(before: readonly Posting[], after: readonly Posting[]): void {
  const owed = (postings: readonly Posting[], bill: string): number => sum(postings.filter(({ no, item }) => no === '1600' && item === bill).map(({ amount }) => amount))
  for (const { no, item } of before) if (no === '1600' && item !== undefined && books.orders[item] && !onStatement(item) && owed(before, item) !== owed(after, item)) throw new Refused('orderedFirst', { number: books.bills[item]?.no ?? '' })
}
/** What moved on the bank account did move: a correction changes what stands against it. */
const onBank = (postings: readonly Posting[]): number => sum(postings.filter(({ no }) => no === '1200').map(({ amount }) => amount))

/** Other postings for an entry of an open month. The old ones stay in its history. */
export function changeEntry(id: string, postings: readonly Posting[]): Back {
  const entry = need('entries', id)
  if (entry.total) throw new Refused('imported')
  mustAddUp(postings)
  mustChange(entry.postings, postings)
  if (onBank(postings) !== onBank(entry.postings)) throw new Refused('bankStays')
  mustNotBeOrdered(entry.postings, postings)
  return write((to) => to.put('entries', { ...entry, postings, by: 'nele', at: stamp(), before: [...(entry.before ?? []), { at: entry.at ?? entry.date, by: entry.by ?? 'jonas', postings: entry.postings }] }))
}

/** The entry that takes this one back, when there is one. */
export const reversalOf = (id: string): Entry | undefined => books.entries[`r-${id}`]

/** Once the month is filed: the mirrored entry and, with `right`, the one that should have been, both dated today. */
export function reverseEntry(id: string, right?: { text: string; postings: readonly Posting[] }): Back {
  const entry = need('entries', id)
  if (entry.total) throw new Refused('imported')
  if (!isSent(entry)) throw new Refused('changeInstead', { month: taxMonthOf(entry) })
  if (reversalOf(id)) throw new Refused('reversedAlready')
  if (right) {
    mustAddUp(right.postings)
    mustChange(entry.postings, right.postings)
  }
  if (onBank(right?.postings ?? []) !== onBank(entry.postings)) throw new Refused('bankStays')
  mustNotBeOrdered(entry.postings, right?.postings ?? [])
  const mine = { by: 'nele' as const, at: stamp() }
  return write((to) => {
    const taxMonth = taxMonthOf(entry)
    to.put('entries', { ...mirror(entry, today()), ...mine })
    if (right) to.put('entries', { id: `c-${id}`, date: today(), text: right.text, source: 'correction', of: id, taxMonth, postings: right.postings, ...mine })
  })
}
