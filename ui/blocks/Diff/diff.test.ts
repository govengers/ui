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

test('a sentence that came in takes its own full stop along', () => {
  expect(marked('The fee is paid.', 'The fee is paid. The rest is due.')).toBe('The fee is paid.[+ The rest is due.+]')
  expect(marked('One. Three.', 'One. Two. Three.')).toBe('One. [+Two. +]Three.')
  expect(marked('He is ill.', 'He is ill 😀.')).toBe('He is ill[+ 😀+].')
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

test('a name never passes to an equal change in another place', () => {
  const names = (before: string, after: string): string[] => changesOf(rowsOf(blocksOf(before, true), blocksOf(after, true)), named).map(({ id }) => id)
  const limits = (retail: number, trade: number) => `Retail\n{\nmax ${retail}\n}\nTrade\n{\nmax ${trade}\n}`
  const [retail] = names(limits(50, 50), limits(80, 50))
  const [trade] = names(limits(50, 50), limits(50, 80))
  expect(trade).not.toBe(retail!)
  expect(names(limits(50, 50), limits(80, 80))).toEqual([retail!, trade!])
  // Two that came in: after which line, and the second of two equal ones at one place.
  expect(new Set([...names('a\nb', 'a\nnew\nb'), ...names('a\nb', 'a\nb\nnew')]).size).toBe(2)
  const twice = changesOf(rowsOf([], [{ text: 'new', title: 'A' }, { text: 'new', title: 'B' }]), named).map(({ id }) => id)
  expect(new Set(twice).size).toBe(2)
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

test('the list says the words of a few places, none of many, and of long ones how they begin', () => {
  const places = (before: string, after: string) => changesOf(rowsOf([{ id: 'a', text: before }], [{ id: 'a', text: after }]), named)[0]!.places?.map((place) => place.map(({ text }) => text))
  expect(places('ends in 2030 with twelve months', 'ends in 2032 with six months')).toEqual([['2030', '2032'], ['twelve', 'six']])
  expect(places('ends in 2030', 'ends early in 2030')).toEqual([['early']])
  expect(places('a 1 b 1 c 1 d 1 e', 'a 2 b 2 c 2 d 2 e')).toBeUndefined()
  expect(places('see this', `see ${'a long text '.repeat(6)}`)).toEqual([['this', 'a long text a long text a long text a…']])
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

test('what came in and then moved behind another clause is another change, also with an id', () => {
  const part = (id: string): DiffBlock => ({ id, text: id })
  const named = (after: DiffBlock[]): string[] => changesOf(rowsOf([part('retail'), part('trade')], after), (row) => row.after?.text ?? '').map(({ id }) => id)
  const [first] = named([part('retail'), part('cap'), part('trade')])
  const [second] = named([part('retail'), part('trade'), part('cap')])
  expect(first).not.toBe(second!)
})

test('a long file with an edit at each end is two edits, not a new file', () => {
  const lines = Array.from({ length: 5001 }, (_, at) => (at % 4 === 3 ? '}' : `rule ${at}`))
  const after = Object.assign([...lines], { 0: 'rule first', 2500: 'rule in the middle', 5000: 'rule last' })
  const pairs = matches(lines, after)
  expect(pairs).toHaveLength(4998)
  expect(pairs.every(([x, y]) => x === y)).toBe(true)
  // Nothing that is there once: it counts as rewritten, and at once.
  expect(matches(Array.from({ length: 4000 }, () => 'a'), Array.from({ length: 4000 }, (_, at) => `b${at}`))).toEqual([])
})
