import { describe, expect, test } from 'bun:test'
import { chipText, documentWithout, type FacetClause, type FacetDefinition, facetValues, fromQuery, noValue, patchOf, toFilterDocument, toggleValue, toQuery, type Translate, withClause, withQuery } from './facets'

const status: FacetDefinition = { key: 'status', label: 'Status', short: true, values: [{ value: 'active', label: 'active' }, { value: 'onHold', label: 'on hold' }, { value: 'churned', label: 'churned' }] }
const tags: FacetDefinition = { key: 'tags', label: 'Tags', array: true }
const owner: FacetDefinition = { key: 'owner', label: 'Owner', labelOf: id => ({ 'usr-1': 'Ada', 'usr-2': 'Bob' })[id] ?? id }
const facets = [status, tags, owner]

const t: Translate = (key, named) => ({ 'ui.is': 'is', 'ui.isNot': 'is not', 'ui.andMore': `${String(named['n'])} more` })[key] ?? key

describe('toFilterDocument', () => {
  test('nothing ticked is the empty document', () => {
    expect(toFilterDocument([])).toEqual({})
    expect(toFilterDocument([{ key: 'status', values: [] }])).toEqual({})
  })

  test('in and notIn per facet, hasAny and not hasAny on a list field, all under one and', () => {
    const clauses: FacetClause[] = [
      { key: 'status', values: ['active', 'onHold'] },
      { key: 'country', values: ['DE'], negate: true },
      { key: 'tags', values: ['smb'] },
      { key: 'tags', values: ['trial'], negate: true },
    ]
    expect(toFilterDocument(clauses, { facets })).toEqual({ where: { and: [
      { field: 'status', op: 'in', value: ['active', 'onHold'] },
      { field: 'country', op: 'notIn', value: ['DE'] },
      { field: 'tags', op: 'hasAny', value: ['smb'] },
      { not: { field: 'tags', op: 'hasAny', value: ['trial'] } },
    ] } })
  })

  test('the base is ANDed in front, its and flattened; search wins over base.search', () => {
    const base = { where: { and: [{ field: 'country', op: 'eq', value: 'DE' }] }, search: 'old' }
    expect(toFilterDocument([{ key: 'status', values: ['active'] }], { base, search: ' gmbh ' })).toEqual({
      where: { and: [{ field: 'country', op: 'eq', value: 'DE' }, { field: 'status', op: 'in', value: ['active'] }] },
      search: 'gmbh',
    })
    expect(toFilterDocument([], { base: { where: { field: 'x', op: 'eq', value: 1 }, search: 'old' }, search: '  ' }))
      .toEqual({ where: { and: [{ field: 'x', op: 'eq', value: 1 }] }, search: 'old' })
  })

  test('documentWithout drops only that facet', () => {
    const clauses: FacetClause[] = [{ key: 'status', values: ['active'] }, { key: 'owner', values: ['usr-1'] }]
    expect(documentWithout(clauses, 'status')).toEqual({ where: { and: [{ field: 'owner', op: 'in', value: ['usr-1'] }] } })
    expect(documentWithout([{ key: 'status', values: ['active'] }], 'status', { search: 'a' })).toEqual({ search: 'a' })
  })
})

describe('chipText', () => {
  test('up to three values in full, beyond two plus a count', () => {
    expect(chipText(status, { key: 'status', values: ['active'] }, t, 'en')).toBe('Status is active')
    expect(chipText(status, { key: 'status', values: ['active', 'onHold', 'churned'] }, t, 'en')).toBe('Status is active, on hold, or churned')
    expect(chipText(owner, { key: 'owner', values: ['usr-1', 'usr-2', 'usr-3', 'usr-4'], negate: true }, t, 'en')).toBe('Owner is not Ada, Bob, or 2 more')
  })
})

describe('toggleValue', () => {
  test('adds a facet, adds and removes a value, drops an emptied facet, keeps the order', () => {
    let clauses = toggleValue([], 'status', 'active')
    clauses = toggleValue(clauses, 'owner', 'usr-1')
    clauses = toggleValue(clauses, 'status', 'onHold')
    expect(clauses).toEqual([{ key: 'status', values: ['active', 'onHold'] }, { key: 'owner', values: ['usr-1'] }])
    clauses = toggleValue(toggleValue(clauses, 'status', 'active'), 'status', 'onHold')
    expect(clauses).toEqual([{ key: 'owner', values: ['usr-1'] }])
  })

  test('keeps negate', () => {
    expect(toggleValue([{ key: 'tags', values: ['a'], negate: true }], 'tags', 'b')).toEqual([{ key: 'tags', values: ['a', 'b'], negate: true }])
  })
})

describe('facetValues', () => {
  test('an enumeration keeps its order; missing counts are 0; unknown counts stay undefined', () => {
    const values = facetValues(status, [{ value: 'churned', count: 5 }, { value: 'active', count: 9 }], new Set(), ['onHold'])
    expect(values.map(value => [value.value, value.count, value.selected])).toEqual([['active', 9, false], ['onHold', 0, true], ['churned', 5, false]])
    expect(facetValues(status, undefined, new Set(), [])[0]?.count).toBeUndefined()
  })

  test('read values are sorted by label and include seen and ticked ones, nulls dropped', () => {
    const values = facetValues(owner, [{ value: 'usr-2', count: 3 }, { value: null, count: 1 }], new Set(['usr-1']), ['usr-9'])
    expect(values.map(value => [value.label, value.count])).toEqual([['Ada', 0], ['Bob', 3], ['usr-9', 0]])
  })
})

describe('URL query', () => {
  test('round-trips clauses, escapes commas, ignores foreign keys', () => {
    const clauses: FacetClause[] = [{ key: 'status', values: ['active', 'onHold'] }, { key: 'tags', values: ['a,b', '50%'], negate: true }]
    const query = toQuery(clauses)
    expect(query).toEqual({ status: 'active,onHold', 'tags.not': 'a%2Cb,50%25' })
    expect(fromQuery({ ...query, tab: 'all', owner: '' }, facets)).toEqual(clauses)
    expect(fromQuery({ status: ['active', 'x'] }, facets)).toEqual([{ key: 'status', values: ['active'] }])
  })

  test('withQuery replaces the facet keys and keeps the rest', () => {
    expect(withQuery({ tab: 'all', status: 'churned', 'tags.not': 'a' }, [{ key: 'owner', values: ['usr-1'] }], facets)).toEqual({ tab: 'all', owner: 'usr-1' })
  })
})

describe('a time and an amount', () => {
  const created: FacetDefinition = { key: 'createdAt', label: 'Created', type: 'date' }
  const revenue: FacetDefinition = { key: 'revenue', label: 'Revenue', type: 'number', format: (value) => `€${value}` }
  const words: Translate = (key, named) => ({ 'ui.thisMonth': 'This month', 'ui.atLeast': `at least ${String(named['n'])}`, 'ui.atMost': `at most ${String(named['n'])}`, 'ui.timeToTime': `${String(named['from'])} to ${String(named['to'])}` })[key] ?? key
  const days: FacetClause = { key: 'createdAt', values: [], days: { from: '2026-12-01', to: '2026-12-31', calendar: 'thisMonth' } }

  test('an amount holds both of its ends, a day is taken whole', () => {
    expect(toFilterDocument([{ key: 'revenue', values: [], numbers: { from: 1000, to: 5000 } }])).toEqual({ where: { and: [{ field: 'revenue', op: 'gte', value: 1000 }, { field: 'revenue', op: 'lte', value: 5000 }] } })
    expect(toFilterDocument([days])).toEqual({ where: { and: [
      { field: 'createdAt', op: 'gte', value: new Date(2026, 11, 1).toISOString() },
      { field: 'createdAt', op: 'lt', value: new Date(2027, 0, 1).toISOString() },
    ] } })
  })

  test('one without an end asks for nothing, and 0 is an end', () => {
    expect(toFilterDocument([{ key: 'revenue', values: [], numbers: {} }, { key: 'createdAt', values: [], days: { from: '', to: '' } }])).toEqual({})
    expect(withClause([days], { ...days, days: undefined })).toEqual([])
    expect(toFilterDocument([{ key: 'revenue', values: [], numbers: { from: 0 } }]).where).toEqual({ and: [{ field: 'revenue', op: 'gte', value: 0 }] })
  })

  test('the chip says it without "is"', () => {
    expect(chipText(created, days, words, 'en')).toBe('Created this month')
    expect(chipText(revenue, { key: 'revenue', values: [], numbers: { from: 1000 } }, words, 'en')).toBe('Revenue at least €1000')
    expect(chipText(revenue, { key: 'revenue', values: [], numbers: { to: 0 } }, words, 'en')).toBe('Revenue at most €0')
  })

  test('the address keeps the name of a time and the ends of an amount, and drops what is neither', () => {
    const clauses: FacetClause[] = [{ key: 'revenue', values: [], numbers: { from: -20, to: 5000.5 } }, days]
    expect(toQuery(clauses)).toEqual({ revenue: '-20..5000.5', createdAt: 'thisMonth' })
    expect(fromQuery({ revenue: '-20..5000.5' }, [revenue])).toEqual([clauses[0]!])
    expect(fromQuery({ createdAt: 'thisMonth' }, [created])[0]?.days?.calendar).toBe('thisMonth')
    // "This week" begins where the reader's week begins, as it did when it was chosen.
    const began = (firstDay?: 1 | 7): number | undefined => {
      const days = fromQuery({ createdAt: 'thisWeek' }, [created], firstDay)[0]?.days
      return days && 'from' in days ? new Date(`${days.from}T12:00:00`).getDay() : undefined
    }
    expect([began(), began(7)]).toEqual([1, 0])
    expect(fromQuery({ revenue: '..5000' }, [revenue])).toEqual([{ key: 'revenue', values: [], numbers: { to: 5000 } }])
    for (const broken of ['..', '12', 'a..b', '1..2..3', '']) expect(fromQuery({ revenue: broken, createdAt: broken }, [revenue, created])).toEqual([])
  })

  test('the patch for the address takes out what is not set, "is not" and all', () => {
    expect(patchOf([{ key: 'status', values: ['active'], negate: true }], [status, revenue])).toEqual({ 'status': undefined, 'status.not': 'active', 'revenue': undefined, 'revenue.not': undefined })
  })
})

describe('rows without a value', () => {
  const owner: FacetDefinition = { key: 'owner', label: 'Owner', none: 'Nobody', labelOf: (id) => ({ 'usr-1': 'Ada', 'usr-2': 'Jonas' })[id] ?? id }
  const tags: FacetDefinition = { key: 'tags', label: 'Tags', array: true, none: 'No tags' }
  const where = (clause: FacetClause, facet: FacetDefinition): unknown => (toFilterDocument([clause], { facets: [facet] }).where as { and: unknown[] }).and
  const isNull = (value: boolean): object => ({ field: 'owner', op: 'isNull', value })

  test('are asked for alone, beside values, and the other way round', () => {
    expect(where({ key: 'owner', values: [noValue] }, owner)).toEqual([isNull(true)])
    expect(where({ key: 'owner', values: [noValue, 'usr-1'] }, owner)).toEqual([{ or: [{ field: 'owner', op: 'in', value: ['usr-1'] }, isNull(true)] }])
    expect(where({ key: 'owner', values: [noValue, 'usr-1'], negate: true }, owner)).toEqual([{ field: 'owner', op: 'notIn', value: ['usr-1'] }, isNull(false)])
    expect(where({ key: 'tags', values: [noValue] }, tags)).toEqual([{ field: 'tags', op: 'isEmpty', value: true }])
  })

  test('are not lost to "is not", which a database answers with neither yes nor no', () => {
    expect(where({ key: 'owner', values: ['usr-2'], negate: true }, owner)).toEqual([{ or: [{ field: 'owner', op: 'notIn', value: ['usr-2'] }, isNull(true)] }])
    expect(where({ key: 'owner', values: ['usr-2'], negate: true }, { ...owner, none: undefined })).toEqual([{ field: 'owner', op: 'notIn', value: ['usr-2'] }])
  })

  test('stand first with their count, only where the facet names them', () => {
    const counts = [{ value: 'usr-2', count: 7 }, { value: null, count: 3 }, { value: 'usr-1', count: 1 }]
    expect(facetValues(owner, counts, new Set(), []).map(({ label, count }) => [label, count])).toEqual([['Nobody', 3], ['Ada', 1], ['Jonas', 7]])
    expect(facetValues({ ...owner, none: undefined }, counts, new Set(), []).map(({ label }) => label)).toEqual(['Ada', 'Jonas'])
    // A server that does not count empty lists has not said that there are none.
    expect(facetValues(tags, [{ value: 'trial', count: 2 }], new Set(), [])[0]).toMatchObject({ label: 'No tags', count: undefined })
  })

  test('stand in the address by a name that no value can have', () => {
    const clause: FacetClause = { key: 'owner', values: [noValue, '%none', 'usr-1'] }
    expect(toQuery([clause])).toEqual({ owner: '%none,%25none,usr-1' })
    expect(fromQuery({ owner: '%none,%25none,usr-1' }, [owner])).toEqual([clause])
    expect(fromQuery({ owner: '%none' }, [{ ...owner, none: undefined }])).toEqual([])
    expect(fromQuery({ owner: ',' }, [owner])).toEqual([])
  })
})
