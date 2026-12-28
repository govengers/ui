// A question on a record, whoever knows, and what they say. The visitor can take a question back with
// everything that was said since; what a colleague answers is theirs and is not taken back alone.
import { answers } from '../rules/opening'
import type { Bill, Note, Person } from '../rules/types'
import { books, freshId, need, Refused, stamp, write, type Back, type Writer } from '../state/books'
import { notesOn } from '../state/derived'
import { lookAt } from '../state/documents'
import { hearAboutLine } from './bank'

/** Puts a word of the visitor on a record; `change` is what else happens to it. Taken back, the record is as it was. */
export function ask({ table, id }: Note['on'], text: string, to?: Person, change?: (writer: Writer) => void): Back {
  if (text.trim() === '') throw new Refused('noText')
  const row = need(table, id)
  const known = new Set(notesOn(table, id).map((note) => note.id))
  write((writer) => {
    change?.(writer)
    writer.put('notes', { id: freshId('note'), on: { table, id }, from: 'nele', ...(to ? { to } : {}), at: stamp(), text: text.trim() })
  })
  return () => void write((writer) => {
    for (const later of notesOn(table, id)) if (!known.has(later.id)) writer.drop('notes', later.id)
    if (books[table][id] !== row) writer.put(table, row as never)
  })
}

/** The line waits for the answer. */
export function askAboutLine(id: string, to: Person, text: string): Back {
  if (need('lines', id).placed) throw new Refused('placedAlready')
  return ask({ table: 'lines', id }, text, to)
}

/** Back to Jonas with a sentence. */
export function returnBill(id: string, text: string, to: Person = 'jonas'): Back {
  if (need('bills', id).stage === 'approved') throw new Refused('approvedAlready', { number: need('bills', id).no })
  return ask({ table: 'bills', id }, text, to, (writer) => writer.patch('bills', id, { stage: 'returned' }))
}

/** What somebody says who was asked: a key below `accounting.said`. */
function replyTo({ on: { table, id }, to }: Note): string {
  if (table === 'entries') return 'entryRight'
  if (table === 'lines') return books.lines[id]?.match ? 'asProposed' : to === 'ines' ? 'askJonas' : 'notKnown'
  const look = books.bills[id] && lookAt(books.bills[id])
  return look === undefined ? 'billRight' : { copy: 'sameBill', price: 'priceRose', noDue: 'dueKnown' }[look.key]
}

/** The answer arrives, and with it what follows from it: a line gets its match, a bill waits to be checked again. */
export function hear(question: Note): Back {
  const { on, to: from } = question
  if (from === undefined) throw new Refused('gone')
  if (on.table === 'lines' && answers[on.id]?.from === from) return hearAboutLine(on.id)
  const key = replyTo(question)
  return write((writer) => {
    writer.put('notes', { id: freshId('note'), on, from, at: stamp(), text: '', key })
    if (on.table !== 'bills') return
    const { reading, ...bill } = need('bills', on.id)
    const { noDue: _, ...known } = reading ?? {}
    writer.put('bills', { ...bill, stage: 'check', ...(reading ? { reading: key === 'dueKnown' ? (known as Bill['reading'] & object) : reading } : {}) })
  })
}
