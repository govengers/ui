import { describe, expect, test } from 'bun:test'
import { elsewhere, pieces } from 'virtual:catalog'
import { findElsewhere, findPieces, nearest } from './find'

const top = (wish: string, among = 3): string[] => findPieces(pieces, wish, among).map(({ thing }) => thing.name)

describe('the search finds a piece by what people call it', () => {
  test.each([
    ['side panel', 'Sheet'], ['kanban', 'Board'], ['modal', 'Dialog'], ['kebab', 'Menu'], ['kpi', 'StatusTile'], ['date range', 'RangePicker'], ['sso', 'LoginForm'], ['dropdown', 'Select'],
    ['toggle', 'Switch'], ['autocomplete', 'Combobox'], ['wizard', 'Stepper'], ['snackbar', 'Toast'], ['data grid', 'Table'], ['chatbot', 'AgentDock'], ['cmd k', 'CommandPalette'], ['but', 'Button'],
  ])('%s', (wish, name) => expect(top(wish)).toContain(name))

  test('a name comes before a word for something else, and says no word', () => {
    const [best] = findPieces(pieces, 'table')
    expect(best?.thing.name).toBe('Table')
    expect(best?.by).toBeUndefined()
  })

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
    expect(top('  ')).toEqual([])
  })
})

test('what is not in the collection is answered with what stands in for it', () => {
  // Either a piece has the word by now, or the list says what to take instead. Never silence.
  for (const wish of ['breadcrumb', 'accordion', 'calendar', 'slider', 'tree', 'carousel', 'infinite scroll', 'color picker']) {
    expect([wish, findPieces(pieces, wish).length + findElsewhere(elsewhere, wish).length]).not.toEqual([wish, 0])
  }
  for (const { pieces: named } of elsewhere) for (const name of named) expect(pieces.map((piece) => piece.name)).toContain(name)
  expect(findElsewhere(elsewhere, 'carous')[0]?.thing.use).toBeTruthy()
  expect(findElsewhere(elsewhere, 'st')).toEqual([])
})

test('a mistyped or old name leads to the nearest', () => {
  expect(nearest('Buton', pieces, 3).map(({ name }) => name)).toContain('Button')
  expect(nearest('Dialogue', pieces, 3).map(({ name }) => name)).toContain('Dialog')
  expect(nearest('x', pieces, 3)).toEqual([])
})
