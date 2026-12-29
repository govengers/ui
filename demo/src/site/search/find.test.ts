import { describe, expect, test } from 'bun:test'
import { elsewhere, pieces } from 'virtual:catalog'
import { areas, foundations } from '../frame/areas'
import { findElsewhere, findPartly, findPieces, insteadOf, nearest, nearestPlace } from './find'

const top = (wish: string, among = 3): string[] => findPieces(pieces, wish, among).map(({ thing }) => thing.name)

describe('the search finds a piece by what people call it', () => {
  test.each([
    ['side panel', 'Sheet'], ['kanban', 'Board'], ['modal', 'Dialog'], ['kebab', 'Menu'], ['kpi', 'StatusTile'], ['date range', 'RangePicker'], ['sso', 'LoginForm'], ['dropdown', 'Select'],
    ['toggle', 'Switch'], ['autocomplete', 'Combobox'], ['wizard', 'Stepper'], ['snackbar', 'Toast'], ['data grid', 'Table'], ['chatbot', 'AgentDock'], ['cmd k', 'CommandPalette'], ['but', 'Button'],
    ['row expansion', 'Table'], ['grouping', 'Table'], ['cell editing', 'Table'], ['pinned column', 'Table'], ['column resize', 'Table'], ['sorting', 'Table'],
    ['collapse', 'Disclosure'], ['command menu', 'CommandPalette'], ['theme switcher', 'theme'],
  ])('%s', (wish, name) => expect(top(wish)).toContain(name))

  test('a name comes before a word for something else, and says no word', () => {
    const [best] = findPieces(pieces, 'table')
    expect(best?.thing.name).toBe('Table')
    expect(best?.by).toBeUndefined()
  })

  test.each([['modal', 'Dialog'], ['date', 'DateField'], ['dates', 'DateField'], ['toggle', 'Switch'], ['snackbar', 'Toast'], ['kanban', 'Board'], ['kpi', 'StatusTile']])('the first answer to %s can be seen: Enter opens it', (wish, name) => expect(top(wish)[0]).toBe(name))

  test('the word it was found by is said', () => {
    expect(findPieces(pieces, 'side panel').find(({ thing }) => thing.name === 'Sheet')?.by).toBe('side panel')
  })

  test('a plural, a space and capitals make no difference', () => {
    expect(top('Buttons')[0]).toBe('Button')
    expect(top('command palette')[0]).toBe('CommandPalette')
    expect(top('drop down')).toContain('Select')
  })

  test('a field comes before the code behind it, and the code is still found', () => {
    expect(top('date')[0]).toBe('DateField')
    expect(top('dates')).toContain('dates')
    expect(top('undo')).toContain('undo')
  })

  test('nothing is claimed for nonsense or an empty text', () => {
    expect(top('zzxqv')).toEqual([])
    expect(top('erp')).toEqual([])
    expect(top('date', pieces.length)).not.toContain('UpdateHint')
    expect(top('  ')).toEqual([])
  })
})

test('words that fit nothing together are answered one by one, what fits most of them first', () => {
  expect(findPieces(pieces, 'invoice list')).toEqual([])
  expect(findPartly(pieces, 'invoice list', 5).map(({ name }) => name)).toContain('ListPage')
  expect(findPartly(pieces, 'zzxqv', 5)).toEqual([])
  expect(findPartly(pieces, 'zzxqv qwrtz', 5)).toEqual([])
})

test('what is not in the collection is answered with what stands in for it', () => {
  // Either a piece has the word by now, or the list says what to take instead. Never silence.
  for (const wish of ['breadcrumb', 'accordion', 'calendar', 'slider', 'tree', 'carousel', 'infinite scroll', 'color picker']) {
    expect([wish, findPieces(pieces, wish).length + findElsewhere(elsewhere, wish).length]).not.toEqual([wish, 0])
  }
  for (const { pieces: named } of elsewhere) for (const name of named) expect(pieces.map((piece) => piece.name)).toContain(name)
  expect(findElsewhere(elsewhere, 'carous')[0]?.thing.use).toBeTruthy()
  expect(findElsewhere(elsewhere, 'st')).toEqual([])
  // What is here is not answered with what is not.
  for (const wish of ['table', 'calendar']) expect(insteadOf(elsewhere, pieces, wish)).toEqual([])
})

test('every row of what is not here leads to a page: the piece to take, the tokens, or the gallery', () => {
  const rows = elsewhere.flatMap(({ words }) => words.flatMap((word: string) => insteadOf(elsewhere, pieces, word)))
  expect(rows.length).toBeGreaterThan(5)
  for (const { id, hint } of rows) {
    expect([id, ['/foundations', '/components'].includes(id) || pieces.some(({ to }) => to === id)]).toEqual([id, true])
    expect(hint).not.toContain('none')
  }
  expect(insteadOf(elsewhere, pieces, 'carousel').map(({ label }) => label)).toEqual(['Card', 'Pagination'])
  expect(insteadOf(elsewhere, pieces, 'pricing table')).toEqual([{ id: '/components', label: 'All components', hint: 'No pricing table: the collection has no marketing pages' }])
})

test('an address of the site with a slip in it leads to that page, a word that is none of them nowhere', () => {
  const places = [...areas, foundations]
  for (const [word, to] of [['componets', '/components'], ['agnts', '/agents'], ['app', '/apps'], ['pattern', '/patterns'], ['Foundation', '/foundations']] as const) expect([word, nearestPlace(word, places)?.to]).toEqual([word, to])
  for (const word of ['Dialogue', 'blog', 'x', 'Tabs']) expect([word, nearestPlace(word, places)]).toEqual([word, undefined])
})

test('a mistyped or old name leads to the nearest', () => {
  expect(nearest('Buton', pieces, 3).map(({ name }) => name)).toContain('Button')
  expect(nearest('Dialogue', pieces, 3).map(({ name }) => name)).toContain('Dialog')
  expect(nearest('x', pieces, 3)).toEqual([])
  // A word somewhere in a sentence is no answer to an address.
  expect(nearest('welcome', pieces, 3)).toEqual([])
  // What others call it comes before what is spelled alike.
  const dates = nearest('DatePicker', pieces, 3).map(({ name }) => name)
  expect(dates).toContain('DateField')
  expect(dates).not.toContain('ValuePicker')
})
