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

test.each([
  ['Müller', 'muller'],
  ['STRASSE', 'strasse'],
  ['Straße', 'strasse'],
  ['Éléonore', 'eleonore'],
  ['Łódź', 'łodz'],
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
    ['astral characters, overlapping hits', '😀😀 a', '😀', '[😀😀] a'],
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
  test('a disabled option is passed over', () => {
    expect(typeAhead(labels, 'i', -1, (index) => index !== 2)).toBe(3)
  })
})
