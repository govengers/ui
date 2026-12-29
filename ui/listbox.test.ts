// listbox: the keys, the folded match and the marked words every list driven from a text field shares.
import { describe, expect, test } from 'bun:test'
import { fold, grouped, highlight, matchOptions, moveActive, typeAhead } from './listbox'

test('moveActive wraps and starts from none', () => {
  expect(moveActive(-1, 3, 'ArrowDown')).toBe(0)
  expect(moveActive(-1, 3, 'ArrowUp')).toBe(2)
  expect(moveActive(2, 3, 'ArrowDown')).toBe(0)
  expect(moveActive(0, 3, 'ArrowUp')).toBe(2)
  expect(moveActive(1, 3, 'End')).toBe(2)
  expect(moveActive(1, 0, 'ArrowDown')).toBe(-1)
  expect(moveActive(1, 3, 'a')).toBeUndefined()
})

test('moveActive skips disabled options in both directions and answers -1 when none is enabled', () => {
  const only = (...indexes: number[]) => (index: number): boolean => indexes.includes(index)
  expect(moveActive(-1, 4, 'ArrowDown', only(1, 3))).toBe(1)
  expect(moveActive(1, 4, 'ArrowDown', only(1, 3))).toBe(3)
  expect(moveActive(3, 4, 'ArrowDown', only(1, 3))).toBe(1)
  expect(moveActive(-1, 4, 'ArrowUp', only(0, 2))).toBe(2)
  expect(moveActive(0, 4, 'ArrowUp', only(0, 2))).toBe(2)
  expect(moveActive(3, 4, 'Home', only(1, 2))).toBe(1)
  expect(moveActive(0, 4, 'End', only(1, 2))).toBe(2)
  expect(moveActive(2, 4, 'ArrowDown', only(2))).toBe(2)
  expect(moveActive(0, 4, 'ArrowDown', () => false)).toBe(-1)
  expect(moveActive(0, 4, 'ArrowUp', () => false)).toBe(-1)
  expect(moveActive(0, 4, 'Home', () => false)).toBeUndefined()
})

test('moveActive goes on by a page where one is asked for, stops at the ends and passes disabled ones over', () => {
  expect(moveActive(0, 20, 'PageDown')).toBeUndefined()
  const all = (): boolean => true
  expect(moveActive(-1, 20, 'PageDown', all, 6)).toBe(6)
  expect(moveActive(6, 20, 'PageDown', all, 6)).toBe(12)
  expect(moveActive(17, 20, 'PageDown', all, 6)).toBe(19)
  expect(moveActive(8, 20, 'PageUp', all, 6)).toBe(2)
  expect(moveActive(2, 20, 'PageUp', all, 6)).toBe(0)
  expect(moveActive(0, 20, 'PageDown', (index) => index !== 6 && index !== 5, 6)).toBe(4)
  expect(moveActive(8, 20, 'PageUp', (index) => index !== 2, 6)).toBe(3)
  // Nothing within the page: on to what comes behind it.
  const ends = (index: number): boolean => index === 0 || index === 7
  expect(moveActive(0, 8, 'PageDown', ends, 6)).toBe(7)
  expect(moveActive(7, 8, 'PageUp', ends, 6)).toBe(0)
  expect(moveActive(7, 8, 'PageDown', ends, 6)).toBe(7)
  expect(moveActive(0, 0, 'PageDown', all, 6)).toBeUndefined()
  // The list has become shorter than the place it was left at.
  expect(moveActive(5, 3, 'PageDown', all, 6)).toBe(2)
  expect(moveActive(9, 3, 'PageUp', all, 1)).toBe(1)
  const nobody = (): boolean => false
  expect(moveActive(5, 3, 'PageDown', nobody, 6)).toBeUndefined()
  expect(moveActive(5, 3, 'PageUp', nobody, 6)).toBeUndefined()
  // A height that was measured is no whole number of rows.
  expect(moveActive(0, 9, 'PageDown', nobody, 2.5)).toBeUndefined()
  expect(moveActive(0, 9, 'PageDown', all, 0.4)).toBe(1)
})

test('moveActive begins at the top where the active one is no place', () => {
  // `enabled` ends it, should it ever count on and on again.
  let asked = 0
  const enabled = (): boolean => { if (++asked > 100) throw new Error('endless'); return false }
  for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp']) expect(moveActive(NaN, 3, key, enabled, 6)).toBe(moveActive(-1, 3, key, enabled, 6)!)
  // Nor is a length that is none.
  for (const key of ['ArrowDown', 'PageDown', 'End']) expect([key, moveActive(0, NaN, key, enabled, 6)]).toEqual([key, moveActive(0, 0, key, enabled, 6)])
  expect([moveActive(NaN, 3, 'ArrowDown'), moveActive(0.5, 3, 'PageDown', undefined, 2)]).toEqual([0, 2])
})

test.each([
  ['Müller', 'muller'],
  ['STRASSE', 'strasse'],
  ['Straße', 'strasse'],
  ['Éléonore', 'eleonore'],
  // Letters without a mark to take away, as somebody types them who has none of them.
  ['Łódź', 'lodz'],
  ['Aydın', 'aydin'],
  ['Søren Đỗ', 'soren do'],
  ['Æsir, Œuvre', 'aesir, oeuvre'],
  // A sigma at the end of a word is written in another way.
  ['ΙΩΑΝΝΗΣ', 'ιωαννησ'],
  ['Ιωάννης', 'ιωαννησ'],
  // A voiced sound mark tells one Japanese word from another, so it stays.
  ['が', 'が'.normalize('NFD')],
])('fold %s', (text, expected) => {
  expect(fold(text)).toBe(expected)
})

describe('matchOptions', () => {
  const people = [
    { label: 'Anna Mustermann', hint: 'Köln' },
    { label: 'Karl Anders', hint: 'Berlin' },
    { label: 'Änne Weiß' },
  ]
  const found = (text: string): string[] => matchOptions(people, text).map((option) => option.label)
  test('no text keeps every option in its order', () => {
    expect(found('  ')).toEqual(['Anna Mustermann', 'Karl Anders', 'Änne Weiß'])
  })
  test('labels that start with the text come first', () => {
    expect(matchOptions([{ label: 'West Berlin' }, { label: 'Berlin' }, { label: 'Bern' }], 'berl').map((option) => option.label)).toEqual(['Berlin', 'West Berlin'])
  })
  test('the label that is the text comes before those that go on', () => {
    expect(matchOptions([{ label: 'Bo Li Consulting' }, { label: 'Haus Bo Li' }, { label: 'Bo Li' }], 'bo li').map((option) => option.label)).toEqual(['Bo Li', 'Bo Li Consulting', 'Haus Bo Li'])
  })
  test('spaces more or less make no other name', () => {
    expect(matchOptions([{ label: 'Bo Li Consulting' }, { label: 'Bo  Li' }], ' bo   li').map((option) => option.label)).toEqual(['Bo  Li', 'Bo Li Consulting'])
  })
  test('every word occurs in the label or the hint, in any order, accents and case aside', () => {
    expect(found('koln anna')).toEqual(['Anna Mustermann'])
    expect(found('anna berlin')).toEqual([])
    expect(found('WEISS')).toEqual(['Änne Weiß'])
  })
  test('no fuzzy match', () => {
    expect(found('kral')).toEqual([])
  })
})

describe('highlight', () => {
  const marks = (label: string, query: string): string => highlight(label, query).map((run) => (run.match ? `[${run.text}]` : run.text)).join('')
  test.each([
    ['no query', 'Fix login', '', 'Fix login'],
    ['blank query', 'Fix login', '   ', 'Fix login'],
    ['every occurrence, any case', 'Fix the FIX', 'fix', '[Fix] the [FIX]'],
    ['each typed word', 'Fix login page', 'page fix', '[Fix] login [page]'],
    ['overlapping words merge', 'Invoice', 'voi oic', 'In[voic]e'],
    ['overlapping hits of one word', 'aaab', 'aa', '[aaa]b'],
    ['adjacent words merge', 'Login', 'log in', '[Login]'],
    ['regex characters are text', 'a.b (c) a+b', '. (c) +', 'a[.]b [(c)] a[+]b'],
    ['no hit', 'Fix login', 'zebra', 'Fix login'],
    ['empty label', '', 'fix', ''],
    ['accents and case aside, as it was matched', 'Müller, Köln', 'muller koln', '[Müller], [Köln]'],
    ['a letter that is two when compared', 'Weißbach', 'eiss', 'W[eiß]bach'],
    ['half of such a letter marks all of it', 'Weiß', 'eis', 'W[eiß]'],
    ['a letter without its bar or dot', 'Łódź, Aydın', 'lodz aydin', '[Łódź], [Aydın]'],
    ['half of a double letter marks all of it', 'Œuvre', 'e', '[Œ]uvr[e]'],
    ['a single letter beside other words stands alone', 'HM-204_rev-D.pdf in #drawings', 'rev d', 'HM-204_[rev]-[D].pdf in #drawings'],
    ['letters alone are marked anywhere', 'Drawings', 'd', '[D]rawings'],
    ['astral characters, overlapping hits', '😀😀 a', '😀', '[😀😀] a'],
    ['an accent that stands as a letter of its own stays with its letter', 'Cafe\u0301 Rot', 'cafe', '[Cafe\u0301] Rot'],
    ['a mark that is compared stays with its letter, too', '\u0626', '\u064A', '[\u0626]'],
    ['the same written as two', '\u064A\u0654', '\u064A', '[\u064A\u0654]'],
    ['Greek, as it was matched', 'ΙΩΑΝΝΗΣ Ο.', 'ιωαννης', '[ΙΩΑΝΝΗΣ] Ο.'],
  ])('%s', (_, label, query, expected) => {
    expect(marks(label, query)).toBe(expected)
  })
  test('runs alternate and keep every character', () => {
    expect(highlight('Fix the fix', 'fix')).toEqual([{ text: 'Fix', match: true }, { text: ' the ', match: false }, { text: 'fix', match: true }])
  })
})

test('grouped: a group stands where it first appears, places count through', () => {
  const options = [{ label: 'a', group: 'Recent' }, { label: 'b' }, { label: 'c', group: 'All' }, { label: 'd', group: 'Recent' }]
  expect(grouped(options).map(({ name, rows }) => [name, rows.map(({ option, index }) => `${index}${option.label}`)])).toEqual([
    [undefined, ['0b']], ['Recent', ['1a', '2d']], ['All', ['3c']],
  ])
  expect(grouped([])).toEqual([])
  // Options without any group are no type error either.
  expect(grouped([{ value: 'bo', label: 'Bo Li' }])[0]!.rows[0]!.option.label).toBe('Bo Li')
})

describe('typeAhead', () => {
  const labels = ['Backlog', 'To do', 'In progress', 'In review', 'Done', 'Émile']
  test('a letter goes to the next label with it, the same one goes on and around', () => {
    expect(typeAhead(labels, 'i', -1)).toBe(2)
    expect(typeAhead(labels, 'i', 2)).toBe(3)
    expect(typeAhead(labels, 'ii', 3)).toBe(2)
    expect(typeAhead(labels, 'e', 0)).toBe(5)
  })
  test('more letters stay on the label they still fit', () => {
    expect(typeAhead(labels, 'in', 2)).toBe(2)
    expect(typeAhead(labels, 'in r', 2)).toBe(3)
    expect(typeAhead(labels, 'x', 2)).toBe(-1)
    expect(typeAhead(labels, ' ', 2)).toBe(-1)
  })
  test('a letter that is two when compared is one press', () => {
    expect(typeAhead(['Saal', 'SSB'], 'ß', -1)).toBe(1)
    expect(typeAhead(['İpek', 'İrem'], 'İİ', 0)).toBe(1)
  })
  test('a disabled option is passed over', () => {
    expect(typeAhead(labels, 'i', -1, (index) => index !== 2)).toBe(3)
  })
})

test('a browser without Intl.Segmenter marks the words as well', () => {
  const own = Intl.Segmenter
  Reflect.deleteProperty(Intl, 'Segmenter')
  try {
    expect(highlight('Straße 12', 'strasse')).toEqual([{ text: 'Straße', match: true }, { text: ' 12', match: false }])
  } finally {
    Object.defineProperty(Intl, 'Segmenter', { value: own, configurable: true, writable: true })
  }
})
