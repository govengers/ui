// What can be done with an entry: put it right, reverse it, ask and answer. Each with the words of its toast.
import * as command from '../commands/entries'
import { ask } from '../commands/questions'
import { useEntries } from '../parts/entries'
import { useWords } from '../parts/words'
import { postParts, type Part } from '../rules/parts'
import type { Entry, Person, Posting } from '../rules/types'
import { together } from '../state/books'
import { notesOn } from '../state/derived'
import { useActs } from './acts'

/** Who waits for the visitor's answer about this entry. */
export const askedBy = (id: string): Person | undefined => {
  const last = notesOn('entries', id).at(-1)
  return last?.to === 'nele' ? last.from : undefined
}

export function useEntryActs() {
  const { t, change } = useActs()
  const { title } = useEntries()
  const { account, money, person, locale } = useWords()

  /** What the change says to whoever asked: the parts it was split into, or the account it is on now. */
  function answerOf(parts: readonly Part[]): string {
    if (parts.length === 1) return t('accounting.entry.form.answerOne', { account: account(parts[0]!.no) })
    const list = parts.map((part) => t('accounting.entry.form.answerPart', { amount: money(part.amount), account: account(part.no) }))
    return t('accounting.entry.form.answer', { parts: new Intl.ListFormat(locale.value).format(list) })
  }

  return {
    answerOf,
    /** Other accounts for an entry of an open month. An open question about it is answered by that. */
    changeEntry(entry: Entry, kept: readonly Posting[], parts: readonly Part[], onFailure: 'toast' | 'throw' = 'throw') {
      const asks = askedBy(entry.id)
      const on = { table: 'entries' as const, id: entry.id }
      return change(t('accounting.entry.done.changed', { what: title(entry) }), () => together([
        () => command.changeEntry(entry.id, postParts(kept, parts)),
        ...(asks ? [() => ask(on, answerOf(parts), asks)] : []),
      ]), onFailure)
    },
    /** The mirrored entry of today and, with parts, the one that should have been. */
    reverseEntry(entry: Entry, right?: { kept: readonly Posting[]; parts: readonly Part[] }, onFailure: 'toast' | 'throw' = 'throw') {
      const asks = askedBy(entry.id)
      return change(t('accounting.entry.done.reversed', { what: title(entry) }), () => together([
        () => command.reverseEntry(entry.id, right && { text: entry.text, postings: postParts(right.kept, right.parts) }),
        ...(right && asks ? [() => ask({ table: 'entries', id: entry.id }, answerOf(right.parts), asks)] : []),
      ]), onFailure)
    },
    say: (entry: Entry, to: Person, text: string, onFailure: 'toast' | 'throw' = 'throw') =>
      change(t('accounting.entry.done.said', { person: person(to) }), () => ask({ table: 'entries', id: entry.id }, text, to), onFailure),
  }
}
