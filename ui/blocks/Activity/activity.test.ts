import { describe, expect, test } from 'bun:test'
import { around, dayName, daysOf, inOrder, sentence, type ActivityEntry } from './activity'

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
    expect(sentence({ id: 'a', at: '', by: { name: 'Bo Li' }, what: 'moved {object} to Friday', object: { label: 'PO-7' } })).toBe('Bo Li moved PO-7 to Friday')
    expect(sentence({ id: 'a', at: '', by: 'Bo Li', text: 'It fits.' })).toBe('Bo Li: It fits.')
    expect(sentence({ id: 'a', at: '', what: 'Confirmation sent' })).toBe('Confirmation sent')
  })
})
