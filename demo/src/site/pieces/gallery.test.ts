import { describe, expect, test } from 'bun:test'
import { columnsIn, packed, ranked, type Placed } from './gallery'
import { hearTurned, propsIn, sayTurned, stageAddress, stateOf, untouched } from './stage-frame'

const tile = (name: string, more: Partial<{ wide: boolean; tier: 'primitive' | 'page'; preview: boolean }> = {}) => ({ name, wide: false, tier: 'primitive' as 'primitive' | 'page', preview: true, ...more })
type Tile = ReturnType<typeof tile>
const names = (placed: readonly Placed<Tile>[]): string => placed.map(({ item }) => item.name).join(' ')
/** The rows as the grid makes them, a tile as its name and its halves of a column. */
function rowsOf(placed: readonly Placed<Tile>[], columns: number): string[] {
  const rows: { tiles: string[]; used: number }[] = []
  for (const { item, span } of placed) {
    const row = rows.at(-1)
    if (row && row.used + span <= columns * 2) { row.tiles.push(`${item.name}${span}`); row.used += span }
    else rows.push({ tiles: [`${item.name}${span}`], used: span })
  }
  return rows.map(({ tiles, used }) => `${tiles.join(' ')}${used < columns * 2 ? ' ...' : ''}`)
}
const wides = (...all: string[]): Tile[] => all.map(name => tile(name, { wide: true }))

describe('the order of the tiles', () => {
  test('a wide one that does not fit waits, and a narrow one closes the row', () => {
    const items = [tile('a'), tile('b'), tile('Wide', { wide: true }), tile('c')]
    expect(names(packed(items, 3))).toBe('a Wide b c')
    expect(names(packed(items, 4))).toBe('a b Wide c')
    expect(names(packed(items, 1))).toBe('a b Wide c')
  })
  test('three columns: wide ones without a narrow one beside them share a row, and none of them stands alone', () => {
    expect(rowsOf(packed([...wides('A', 'B'), tile('a'), tile('b'), ...wides('C', 'D', 'E', 'F', 'G', 'H')], 3), 3)).toEqual(['A4 a2', 'B4 b2', 'C3 D3', 'E3 F3', 'G3 H3'])
    // Two of the wide ones could stand beside a narrow one each; then the third and the last wide one would be alone.
    expect(rowsOf(packed([...wides('A', 'B', 'C'), tile('a'), tile('b'), tile('c'), ...wides('D')], 3), 3)).toEqual(['A3 B3', 'C3 D3', 'a2 b2 c2'])
    expect(rowsOf(packed([tile('P', { tier: 'page', wide: true }), ...wides('A')], 3), 3)).toEqual(['P3 A3'])
  })
  test('three columns: a row that ends short is the last one, but the best answer of a search stays first', () => {
    expect(rowsOf(packed([tile('a'), ...wides('A'), tile('b'), tile('c')], 3), 3)).toEqual(['a2 A4', 'b2 c2 ...'])
    expect(rowsOf(packed(wides('A', 'B', 'C'), 3), 3)).toEqual(['A3 B3', 'C4 ...'])
    expect(rowsOf(ranked([tile('a'), tile('P', { tier: 'page' }), tile('b'), tile('Q', { tier: 'page' })], 3), 3)).toEqual(['a2 b2 ...', 'P3 Q3'])
  })
  test('what has no picture stands behind what has one', () => {
    expect(names(packed([tile('words', { preview: false }), tile('a'), tile('more', { preview: false }), tile('b')], 2))).toBe('a b words more')
  })
  test('the best answer of a search stays first, also when it has no picture', () => {
    expect(names(ranked([tile('focus', { preview: false }), tile('Wide', { wide: true }), tile('a'), tile('more', { preview: false }), tile('b')], 2))).toBe('focus Wide a b more')
    expect(names(ranked([tile('Wide', { wide: true }), tile('words', { preview: false }), tile('a')], 3))).toBe('Wide a words')
    expect(ranked([], 3)).toEqual([])
  })
  test('nothing is lost and nothing is wider than the row', () => {
    const items = Array.from({ length: 40 }, (_, index) => tile(String(index), { wide: index % 3 === 0, tier: index % 7 === 0 ? 'page' : 'primitive' }))
    for (const columns of [1, 2, 3, 4]) {
      const out = packed(items, columns)
      expect(new Set(out.map(({ item }) => item)).size).toBe(items.length)
      expect(Math.max(...out.map(({ span }) => span))).toBeLessThanOrEqual(columns * 2)
    }
  })
  test('as many columns as fit, one at least', () => {
    expect([200, 558, 564, 976, 2000].map(width => columnsIn(width, 270, 24, 4))).toEqual([1, 1, 2, 3, 4])
  })
})

describe('the address of a stage', () => {
  const state = { piece: 'ui/Button', example: 2, look: 'ledger', theme: 'dark', density: 'compact', dir: 'rtl', lang: 'de', motion: 'slow', props: { variant: 'ghost', block: true }, run: 0, open: true } as const
  test('says all of it and is read back the same', () => {
    const url = new URL(stageAddress('/ui/', state), 'https://site.example')
    expect(url.pathname).toBe('/ui/ui/Button')
    expect(url.searchParams.get('bare')).toBe('1')
    expect(stateOf('ui/Button', url.search, 'ledger')).toEqual(state)
  })
  test('what was turned on a page is one word of its address, and comes back the same', () => {
    const turned = { ...untouched(), width: '390', look: 'ledger', dark: true, compact: false, slow: true } as const
    expect(sayTurned(turned)).toBe('390,ledger,dark,comfortable,slow')
    expect(hearTurned(sayTurned(turned), ['neutral', 'ledger'])).toEqual(turned)
    expect(sayTurned(untouched())).toBe('')
    expect(hearTurned('pink,1200', ['neutral'])).toEqual(untouched())
  })
  test('props out of an address are values: no markup, no listener, no object', () => {
    expect(propsIn('{"block":true,"label":"Pay","innerHTML":"<img>","onClick":"x","style":{"color":"red"}}')).toEqual({ block: true, label: 'Pay' })
    expect([propsIn('{"a'), propsIn(null), propsIn('null'), propsIn('[1]')]).toEqual([{}, {}, {}, { 0: 1 }])
  })
  test('a prop that only begins like a listener stays', () => {
    expect(propsIn(JSON.stringify({ oneStop: true, only: 'a', onclick: 'x', ONERROR: 'x', once: true }))).toEqual({ oneStop: true, only: 'a' })
  })
  test('is short for the usual, and a cut one shows the example as it is', () => {
    expect(stageAddress('/', { piece: 'ui/Button', example: 0, theme: 'auto', density: 'comfortable', dir: 'ltr', motion: 'system', props: {}, open: false })).toBe('/ui/Button?bare=1&example=0')
    expect(stateOf('ui/Button', '?example=x&theme=pink&props={"a', 'neutral')).toMatchObject({ example: 0, theme: 'auto', props: {}, open: false })
  })
})
