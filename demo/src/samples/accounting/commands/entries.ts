// Corrections of entries: changed while the month is open, reversed once it is filed. And the
// questions on them.
import { monthOf, sum } from '../rules/money'
import { mirror } from '../rules/posting'
import type { Entry, Note, Person, Posting } from '../rules/types'
import { books, freshId, isFiled, need, Refused, stamp, today, write, type Back } from '../state/books'
import { accountOf } from '../state/derived'

function mustAddUp(postings: readonly Posting[]): void {
  const rest = sum(postings.map(({ amount }) => amount))
  if (postings.length < 2 || rest !== 0) throw new Refused('unbalanced', { rest })
  const unknown = postings.find(({ no }) => accountOf(no) === undefined)
  if (unknown) throw new Refused('noAccount', { account: unknown.no })
}
/** What moved on the bank account did move: a correction changes what stands against it. */
const onBank = (postings: readonly Posting[]): number => sum(postings.filter(({ no }) => no === '1200').map(({ amount }) => amount))

/** Other postings for an entry of an open month. The old ones stay in its history. */
export function changeEntry(id: string, postings: readonly Posting[]): Back {
  const entry = need('entries', id)
  if (entry.total) throw new Refused('imported')
  mustAddUp(postings)
  if (onBank(postings) !== onBank(entry.postings)) throw new Refused('bankStays')
  return write((to) => to.put('entries', { ...entry, postings, by: 'nele', at: stamp(), before: [...(entry.before ?? []), { at: entry.at ?? entry.date, by: entry.by ?? 'jonas', postings: entry.postings }] }))
}

/** The entry that takes this one back, when there is one. */
export const reversalOf = (id: string): Entry | undefined => books.entries[`r-${id}`]

/** Once the month is filed: the mirrored entry and, with `right`, the one that should have been, both dated today. */
export function reverseEntry(id: string, right?: { text: string; postings: readonly Posting[] }): Back {
  const entry = need('entries', id)
  if (entry.total) throw new Refused('imported')
  if (!isFiled(monthOf(entry.date))) throw new Refused('changeInstead', { month: monthOf(entry.date) })
  if (reversalOf(id)) throw new Refused('reversedAlready')
  if (right) mustAddUp(right.postings)
  if (onBank(right?.postings ?? []) !== onBank(entry.postings)) throw new Refused('bankStays')
  const mine = { by: 'nele' as const, at: stamp() }
  return write((to) => {
    const taxMonth = entry.taxMonth ?? monthOf(entry.date)
    to.put('entries', { ...mirror(entry, today()), ...mine })
    if (right) to.put('entries', { id: `c-${id}`, date: today(), text: right.text, source: 'correction', of: id, taxMonth, postings: right.postings, ...mine })
  })
}

/** A question on an entry, or the visitor's answer to one. */
export function say(on: Note['on'], text: string, to?: Person): Back {
  if (text.trim() === '') throw new Refused('noText')
  need(on.table, on.id)
  return write((writer) => writer.put('notes', { id: freshId('note'), on, from: 'nele', ...(to ? { to } : {}), at: stamp(), text: text.trim() }))
}
