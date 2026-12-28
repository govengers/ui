import { describe, expect, test } from 'bun:test'
import { composeFilter, cursorWindow, errorKey, givenSize, needsMore, parseSort, patchOf, sortTerms, stateOf } from './searchTable'

describe('sort', () => {
  test('terms and back', () => {
    expect(sortTerms(null)).toBeUndefined()
    expect(sortTerms({ key: 'name', direction: 'asc' })).toEqual(['name'])
    expect(sortTerms({ key: 'revenue', direction: 'desc' })).toEqual(['-revenue'])
    expect(parseSort('-revenue')).toEqual({ key: 'revenue', direction: 'desc' })
    expect(parseSort('name')).toEqual({ key: 'name', direction: 'asc' })
    expect(parseSort(['name'])).toBeNull()
    expect(parseSort('-')).toBeNull()
  })
})

describe('composeFilter', () => {
  const where = { field: 'status', op: 'eq', value: 'active' }
  test('no filter and no search is no filter', () => {
    expect(composeFilter(undefined, '')).toBeUndefined()
    expect(composeFilter({}, '  ')).toBeUndefined()
  })
  test('search alone, trimmed', () => {
    expect(composeFilter(undefined, ' acme ')).toEqual({ search: 'acme' })
  })
  test('search beside the page filter, which stays untouched', () => {
    const filter = { where }
    expect(composeFilter(filter, 'acme')).toEqual({ where, search: 'acme' })
    expect(filter).toEqual({ where })
  })
  test('a non-empty search replaces the filter\'s own, an empty one keeps it', () => {
    expect(composeFilter({ where, search: 'old' }, 'new')).toEqual({ where, search: 'new' })
    expect(composeFilter({ where, search: 'old' }, '')).toEqual({ where, search: 'old' })
  })
})

describe('the address', () => {
  const usual = { sort: { key: 'name', direction: 'asc' as const }, size: 25 }
  test('says how the list stands, and what it lacks is as the list begins', () => {
    expect(stateOf({ sort: '-revenue', page: '3', search: 'kontor', size: '50', item: 'x' }, usual)).toEqual({ sort: { key: 'revenue', direction: 'desc' }, page: 3, search: 'kontor', size: 50 })
    for (const page of ['abc', '0', '-1', '1.5', '1e3', undefined]) expect(stateOf({ page, size: page }, usual)).toEqual({ ...usual, page: 1, search: '' })
  })
  test('has only what is not as the list begins', () => {
    expect(patchOf({ sort: { key: 'revenue', direction: 'desc' }, page: 2, search: ' kontor ', size: 50 }, usual)).toEqual({ sort: '-revenue', page: '2', search: 'kontor', size: '50' })
    expect(patchOf({ ...usual, page: 1, search: '  ' }, usual)).toEqual({ sort: undefined, page: undefined, search: undefined, size: undefined })
  })
})

describe('cursor window', () => {
  const items = [1, 2, 3, 4, 5]
  test('pages through the loaded rows', () => {
    expect(cursorWindow(items, 0, 2, false)).toEqual({ rows: [1, 2], hasPrevious: false, hasNext: true })
    expect(cursorWindow(items, 2, 2, false)).toEqual({ rows: [5], hasPrevious: true, hasNext: false })
    expect(cursorWindow(items, 2, 2, true).hasNext).toBe(true)
    expect(cursorWindow(items.slice(0, 4), 1, 2, false).hasNext).toBe(false)
  })
  test('needs the next tile when the next window is not fully loaded', () => {
    expect(needsMore(4, 0, 2)).toBe(false)
    expect(needsMore(4, 1, 2)).toBe(true)
    expect(needsMore(5, 1, 2)).toBe(true)
  })
})

describe('rows to a page as the server gives them', () => {
  const given = (size: number, total: number, pages: number, page: number, shown: number) => givenSize({ size, total, pages, page, shown })
  test('fewer than were asked for: read off a full page, or off what stands before the last', () => {
    expect([given(25, 20, 2, 1, 10), given(25, 25, 3, 3, 5), given(15, 20, 2, 2, 10)]).toEqual([10, 10, 10])
  })
  test('what was asked for: a full page, a short last one, a list that has nothing, one that lost a row a moment ago', () => {
    expect([given(25, 132, 6, 1, 25), given(25, 132, 6, 6, 7), given(25, 0, 1, 1, 0), given(25, 12, 1, 1, 12), given(25, 100, 4, 2, 24)]).toEqual([25, 25, 25, 25, 25])
  })
  test('where the server stops counting the total is no sum of pages: the number of pages still says it', () => {
    expect([given(25, 1001, 41, 41, 25), given(25, 1001, 41, 43, 9), given(100, 1001, 41, 41, 25), given(100, 1001, 41, 41, 10), given(500, 1001, 4, 4, 300)]).toEqual([25, 25, 25, 25, 300])
  })
  test('nothing to read it off', () => {
    expect(given(100, 60, 3, 4, 0)).toBeUndefined()
  })
})

describe('errorKey', () => {
  const coded = (code: string) => Object.assign(new Error('refused'), { code })
  test('branches on code, not status', () => {
    expect(errorKey(coded('not_found'))).toBe('ui.notFound')
    expect(errorKey(coded('forbidden'))).toBe('ui.forbidden')
    expect(errorKey(coded('invalid_filter'))).toBeUndefined()
    expect(errorKey(new Error('socket closed'))).toBeUndefined()
  })
})
