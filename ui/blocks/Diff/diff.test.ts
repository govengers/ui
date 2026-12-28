import { expect, test } from 'bun:test'
import { blocksOf, changesOf, diffWords, matches, partsOf, rowsOf, type DiffBlock } from './diff'

const marked = (before: string, after: string): string => diffWords(before, after).map(({ kind, text }) => (kind === 'same' ? text : kind === 'removed' ? `[-${text}-]` : `[+${text}+]`)).join('')
const named = (row: { beforeLine?: number | undefined }) => `Line ${row.beforeLine ?? '?'}`

test('a number is one word, with its comma and its cents', () => {
  expect(marked('The rent is 18,400.00 EUR.', 'The rent is 19,136.00 EUR.')).toBe('The rent is [-18,400.00-][+19,136.00+] EUR.')
})

test('words that change together are one mark, also over the space between them', () => {
  expect(marked('runs until 31 March 2030', 'runs until 30 June 2032')).toBe('runs until [-31 March 2030-][+30 June 2032+]')
  expect(marked('a b c', 'a c')).toBe('a [-b -]c')
  expect(marked('', 'new')).toBe('[+new+]')
})

test('the longest common part is found between equal ends', () => {
  expect(matches([...'abcxyz'], [...'abqyz'])).toEqual([[0, 0], [1, 1], [4, 3], [5, 4]])
  expect(matches([], ['a'])).toEqual([])
})

test('a script without spaces is compared by its letters, an accent stays on its letter', () => {
  expect(marked('賃料は月額18,400円です。', '賃料は月額19,136円です。')).toBe('賃料は月額[-18,400-][+19,136+]円です。')
  expect(marked('契約は三月に終わる', '契約は六月に終わる')).toBe('契約は[-三-][+六+]月に終わる')
  expect(marked('Cafe\u0301 am Tor', 'Cafe\u0301 am Markt')).toBe('Cafe\u0301 am [-Tor-][+Markt+]')
})

test('two equal changes are two, and each keeps its name when lines come in above it', () => {
  const ids = (before: string, after: string) => changesOf(rowsOf(blocksOf(before, true), blocksOf(after, true)), named).map(({ id }) => id)
  const once = ids('a\nold one\nb\nold one', 'a\nnew one\nb\nnew one')
  expect(new Set(once).size).toBe(2)
  expect(ids('a\nold one\nb\nold one', 'x\na\nnew one\nb\nnew one').slice(1)).toEqual(once)
})

const names = (before: string, after: string): string[] => changesOf(rowsOf(blocksOf(before, true), blocksOf(after, true)), named).map(({ id }) => id)

test('a name never passes to an equal change in another place', () => {
  const limits = (retail: number, trade: number) => `Retail\nmax ${retail}\nTrade\nmax ${trade}`
  const [, trade] = names(limits(50, 50), limits(80, 80))
  expect(names(limits(50, 50), limits(50, 80))).toEqual([trade!])
  // The lines beside both are the same: what stands further away tells them apart.
  const deep = (retail: number, trade: number) => `Retail\n{\nmax ${retail}\n}\nTrade\n{\nmax ${trade}\n}`
  const both = names(deep(50, 50), deep(80, 80))
  expect(new Set(both).size).toBe(2)
  const left = names(deep(50, 50), deep(50, 80))
  expect(left).toHaveLength(1)
  expect(left[0]).not.toBe(both[0])
  // Nothing tells them apart within reach: with one gone, the other counts as new.
  const row = 'x\n'.repeat(300)
  const far = names(`${row}old\n${row}old\n${row}`, `${row}new\n${row}new\n${row}`)
  expect(new Set(far).size).toBe(2)
  expect(far).not.toContain(names(`${row}old\n${row}old\n${row}`, `${row}old\n${row}new\n${row}`)[0])
})

const lease = (rent: string, option: boolean): DiffBlock[] => [
  { id: '2', text: '2 Rent', title: '2 Rent', heading: true },
  { id: '2.1', text: `The rent is ${rent} EUR.` },
  { id: '2.2', text: 'It is due on the third.' },
  ...(option ? [{ id: '5', text: '5 Option', title: '5 Option', heading: true }, { id: '5.1', text: 'The tenant may extend the lease.' }] : []),
  { id: '6', text: '6 Repairs', title: '6 Repairs', heading: true },
]

test('parts are found by their id, and a change is what stands under one title', () => {
  const rows = rowsOf(lease('18,400.00', true), lease('19,136.00', false))
  expect(rows.map((row) => row.kind)).toEqual(['same', 'changed', 'same', 'removed', 'removed', 'same'])
  const changes = changesOf(rows, named)
  expect(changes.map(({ title, kind, places }) => [title, kind, places?.map((place) => place.map(({ text }) => text))])).toEqual([
    ['2 Rent', 'changed', [['18,400.00', '19,136.00']]],
    ['5 Option', 'removed', undefined],
  ])
})

test('the list says the words of a few places, and none of many or of long ones', () => {
  const places = (before: string, after: string) => changesOf(rowsOf([{ id: 'a', text: before }], [{ id: 'a', text: after }]), named)[0]!.places?.map((place) => place.map(({ text }) => text))
  expect(places('ends in 2030 with twelve months', 'ends in 2032 with six months')).toEqual([['2030', '2032'], ['twelve', 'six']])
  expect(places('ends in 2030', 'ends early in 2030')).toEqual([['early']])
  expect(places('a 1 b 1 c 1 d 1 e', 'a 2 b 2 c 2 d 2 e')).toBeUndefined()
  expect(places('see this', `see ${'a long text '.repeat(6)}`)).toBeUndefined()
})

test('a part says what its change comes to', () => {
  const rows = rowsOf([{ id: 'a', text: 'rent 18' }, { id: 'b', text: 'same' }], [{ id: 'a', text: 'rent 19', note: '+1 a month' }, { id: 'b', text: 'same', note: 'never said' }])
  expect(changesOf(rows, named).map(({ note }) => note)).toEqual(['+1 a month'])
})

test('without ids a rewritten line stands beside the old one, a new one by itself', () => {
  const rows = rowsOf(blocksOf('const a = 1\nreturn total(a)\n', true), blocksOf('import { b }\nconst a = 1\nreturn total(a, b)\n', true))
  expect(rows.map(({ kind, beforeLine, afterLine }) => [kind, beforeLine, afterLine])).toEqual([['added', undefined, 1], ['same', 1, 2], ['changed', 2, 3]])
})

test('nothing in common: the old one out, the new one in', () => {
  expect(rowsOf([{ text: 'cold store' }], [{ text: 'a much longer sentence' }]).map((row) => row.kind)).toEqual(['removed', 'added'])
})

test('what stayed is folded away between changes, but never a single row', () => {
  const text = (changed: string) => Array.from({ length: 20 }, (_, at) => (at === 10 ? changed : `line ${at}`)).join('\n')
  const rows = rowsOf(blocksOf(text('old one'), true), blocksOf(text('new one'), true))
  const parts = partsOf(rows, changesOf(rows, named), 3)
  expect(parts.map((part) => (part.kind === 'change' ? 'change' : [part.rows.length, part.folded.length, part.tail.length]))).toEqual([[0, 7, 3], 'change', [3, 6, 0]])
  expect(partsOf(rows, changesOf(rows, named), 9).map((part) => (part.kind === 'same' ? part.folded.length : 'change'))).toEqual([0, 'change', 0])
})

test('paragraphs and lines out of a plain text', () => {
  expect(blocksOf('a\nb\n\nc', false)).toEqual([{ text: 'a\nb' }, { text: 'c' }])
  expect(blocksOf('a\r\n\r\nb\n', true)).toEqual([{ text: 'a' }, { text: '' }, { text: 'b' }])
  expect(blocksOf('', true)).toEqual([])
})
