import { describe, expect, test } from 'bun:test'
import { againOf, around, dayName, daysOf, inOrder, newSince, sentence, type ActivityEntry } from './activity'

const at = (year: number, month: number, day: number, hours = 12, minutes = 0): string => new Date(year, month - 1, day, hours, minutes).toISOString()
const t = (key: string): string => key

describe('activity', () => {
  test('by time, and what has the same time keeps its order', () => {
    const entries: ActivityEntry[] = [{ id: 'c', at: at(2027, 1, 12, 9) }, { id: 'a', at: at(2027, 1, 11, 9) }, { id: 'b', at: at(2027, 1, 11, 9) }]
    expect(inOrder(entries).map(({ id }) => id)).toEqual(['a', 'b', 'c'])
    expect(entries[0]!.id).toBe('c')
  })

  test('a day begins and ends by the clock of the reader', () => {
    const days = daysOf([{ id: 'a', at: at(2027, 1, 11, 23, 59) }, { id: 'b', at: at(2027, 1, 12, 0, 1) }, { id: 'c', at: at(2027, 1, 12, 18) }])
    expect(days.map(({ key, entries }) => [key, entries.length])).toEqual([['2027-01-11', 1], ['2027-01-12', 2]])
  })

  test('days have the name a person gives them; the year only when it is another one', () => {
    const now = new Date(2027, 0, 1, 8)
    expect(dayName(at(2027, 1, 1), now, 'en', t)).toBe('ui.today')
    expect(dayName(at(2026, 12, 31), now, 'en', t)).toBe('ui.yesterday')
    expect(dayName(at(2026, 12, 30), now, 'en', t)).toBe('Wednesday, December 30, 2026')
    expect(dayName(at(2027, 1, 4), new Date(2027, 1, 1), 'de', t)).toBe('Montag, 4. Januar')
  })

  test('the object stands where the sentence wants it, else at its end', () => {
    expect(around('moved {object} to Friday')).toEqual(['moved ', ' to Friday'])
    expect(around('hat {object} freigegeben')).toEqual(['hat ', ' freigegeben'])
    expect(around('opened')).toEqual(['opened ', ''])
  })

  test('an entry as one line', () => {
    const t = (key: string): string => key.replace('ui.changeGone', 'removed:')
    expect(sentence({ id: 'a', at: '', by: { name: 'Bo Li' }, what: 'moved {object} to Friday', object: { label: 'PO-7' } }, t)).toBe('Bo Li moved PO-7 to Friday')
    expect(sentence({ id: 'a', at: '', by: 'Bo Li', text: 'It fits.' }, t)).toBe('Bo Li: It fits.')
    expect(sentence({ id: 'a', at: '', what: 'Confirmation sent' }, t)).toBe('Confirmation sent')
    expect(sentence({ id: 'a', at: '', by: 'Bo Li', what: 'moved the delivery', changes: [{ from: 'Thursday', to: 'Friday' }] }, t)).toBe('Bo Li moved the delivery, Friday')
    expect(sentence({ id: 'a', at: '', by: 'Bo Li', what: 'changed the address', changes: [{ field: 'Contact', from: 'Mette' }] }, t)).toBe('Bo Li changed the address, Contact removed: Mette')
    expect(sentence({ id: 'a', at: '', what: 'Ran the checkout tests', result: '218 passed' }, t)).toBe('Ran the checkout tests, 218 passed')
  })

  test('a day without a time is that day everywhere, before what has a time', () => {
    const days = daysOf(inOrder([{ id: 'b', at: at(2027, 1, 12, 9) }, { id: 'a', at: '2027-01-12' }, { id: 'c', at: at(2027, 1, 13, 0, 1) }]))
    expect(days.map(({ key, entries }) => [key, entries.map(({ id }) => id)])).toEqual([['2027-01-12', ['a', 'b']], ['2027-01-13', ['c']]])
    expect(dayName('2027-01-12', new Date(2027, 1, 1), 'en', t)).toBe('Tuesday, January 12')
  })

  test('the line of the last visit ends the day before when a day begins with what is new', () => {
    const entries: ActivityEntry[] = [{ id: 'a', at: at(2027, 1, 11, 9) }, { id: 'b', at: at(2027, 1, 12, 9) }, { id: 'c', at: at(2027, 1, 12, 10) }]
    expect(daysOf(entries, 'b').map(({ visit }) => visit)).toEqual([1, undefined])
    expect(daysOf(entries, 'c').map(({ visit }) => visit)).toEqual([undefined, 1])
    expect(daysOf(entries, 'a').map(({ visit }) => visit)).toEqual([0, undefined])
    expect([newSince(entries, at(2027, 1, 11, 12)), newSince(entries, at(2027, 1, 10)), newSince(entries, undefined)]).toEqual([2, 3, 0])
  })

  test('a name is quiet while the same person goes on, and never where somebody speaks', () => {
    const [day] = daysOf([
      { id: 'a', at: at(2027, 1, 11, 9), by: 'Bo Li', what: 'opened it' }, { id: 'b', at: at(2027, 1, 11, 10), by: { name: 'Bo Li' }, what: 'moved it' },
      { id: 'c', at: at(2027, 1, 11, 11), by: 'Bo Li', text: 'It fits.' }, { id: 'd', at: at(2027, 1, 11, 12), what: 'Mail sent' }, { id: 'e', at: at(2027, 1, 11, 13), what: 'Mail read' },
    ])
    expect([...againOf(day!)]).toEqual(['b'])
  })
})
