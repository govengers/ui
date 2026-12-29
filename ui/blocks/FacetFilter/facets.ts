// The facet filter's model (D31), framework-free: clauses in, a livewire filter document, chip
// text and URL query out. OR inside a facet, AND across facets; "is not" per clause. Besides values to
// tick, a facet can be a time (RangePicker's ranges) or an amount.
import type { DistinctValue, SearchableFilterDocument } from '@/api/runtime'
import type { Weekday } from '../../dates'
import { inSentence } from '../../format'
import type { ListOption } from '../../listbox'
import { fromQuery as daysFromQuery, labelOf, rangeToConditions, toQuery as daysToQuery, type RangePreset, type TimeCondition, type TimeRange } from '../RangePicker/range'

/** A value and its words; with an icon and a tone for a state, `avatar: true` for a person. */
export interface FacetOption extends Pick<ListOption, 'icon' | 'tone' | 'avatar'> {
  value: string
  label: string
}

/** An amount from, to, or both; both ends belong to it. */
export interface NumberRange {
  from?: number | undefined
  to?: number | undefined
}

export interface FacetDefinition {
  /** The resource's filterable field. */
  key: string
  label: string
  /** What is asked for: values to tick (the default), a time, an amount. */
  type?: 'values' | 'date' | 'number' | undefined
  /** A short enumeration: shown in a FacetPanel. */
  short?: boolean | undefined
  /** A fixed enumeration in its display order; without it the values come from the counts read. */
  values?: FacetOption[] | undefined
  /** The label of a value not in `values` (an id to a name), or its label with a face or an icon. */
  labelOf?: ((value: string) => string | Omit<FacetOption, 'value'>) | undefined
  /** The field holds a list (a stringArray): "is" becomes hasAny. */
  array?: boolean | undefined
  /** Rows can lack it: what that is called, "Nobody", "No tags". It is listed first and can be ticked like a value. */
  none?: string | undefined
  /** date: the quick choices, by the names of RangePicker's `range.ts`; none for the usual seven. */
  presets?: readonly RangePreset[] | undefined
  /** number: quick choices beside the two fields. */
  ranges?: readonly NumberRange[] | undefined
  /** number: how it is written, `€1,000`; also in the chip. */
  format?: ((value: number) => string) | undefined
  /** number: what stands behind the figure in the fields. */
  unit?: string | undefined
  /** number: decimals that can be typed, 2 for cents; whole numbers without it. `format` has to show them, too. */
  digits?: number | undefined
}

/** Stands among the values of a clause for the rows that have none (`none` of the facet). */
export const noValue = ''

export interface FacetClause {
  key: string
  /** The ticked values, `noValue` among them; empty for a time and an amount. */
  values: string[]
  negate?: boolean | undefined
  days?: TimeRange | undefined
  numbers?: NumberRange | undefined
}

/** One condition of a facet: the shape of the generated filters.ts conditions, field loosened to string. */
export type FacetCondition =
  | { field: string; op: 'in' | 'notIn' | 'hasAny'; value: string[] }
  | { not: { field: string; op: 'hasAny'; value: string[] } }
  | { field: string; op: 'isNull' | 'isEmpty'; value: boolean }
  | { or: FacetCondition[] }
  | { field: string; op: 'gte' | 'lte'; value: number }
  | TimeCondition

/** Whether a clause asks for anything. */
export const isSet = ({ values, days, numbers }: FacetClause): boolean => values.length > 0 || (days !== undefined && daysToQuery(days) !== '') || numbers?.from !== undefined || numbers?.to !== undefined

/** A livewire filter document (livewire D12, D78) with its conditions untyped: where, the search text. */
export type FilterDocument = SearchableFilterDocument<unknown>

export interface DocumentOptions {
  /** A tab's or page's fixed clauses, ANDed with the facets, never shown as chips. */
  base?: FilterDocument | undefined
  /** The search text; wins over base.search. */
  search?: string | undefined
  /** The definitions, so a list field (array) gets hasAny. */
  facets?: readonly FacetDefinition[] | undefined
}

/** The translate function of vue-i18n, as far as the chip text needs it. */
export type Translate = (key: string, named: Record<string, unknown>, plural: number) => string

function conditions(clause: FacetClause, { array, none }: Pick<FacetDefinition, 'array' | 'none'>): FacetCondition[] {
  const { key: field, values, negate, days, numbers } = clause
  if (days) return rangeToConditions(field, days)
  if (numbers) return [...(numbers.from === undefined ? [] : [{ field, op: 'gte' as const, value: numbers.from }]), ...(numbers.to === undefined ? [] : [{ field, op: 'lte' as const, value: numbers.to }])]
  const named = values.filter(value => value !== noValue)
  const has = { field, op: 'hasAny' as const, value: named }
  const some: FacetCondition[] = named.length === 0 ? [] : array ? [negate ? { not: has } : has] : [{ field, op: negate ? 'notIn' : 'in', value: named }]
  const missing = (value: boolean): FacetCondition => ({ field, op: array ? 'isEmpty' : 'isNull', value })
  const either = (all: FacetCondition[]): FacetCondition[] => (all.length > 1 ? [{ or: all }] : all)
  if (negate && values.includes(noValue)) return [...some, missing(false)]
  // Whom nobody looks after is not looked after by Jonas: a database says neither yes nor no to that.
  return either(values.includes(noValue) || (negate && !array && none !== undefined) ? [...some, missing(true)] : some)
}

function hasAnd(node: unknown): node is { and: unknown[] } {
  return typeof node === 'object' && node !== null && Array.isArray((node as { and?: unknown }).and)
}

/** The clauses as a filter document: base and facet conditions in one top-level `and`. */
export function toFilterDocument(clauses: readonly FacetClause[], options: DocumentOptions = {}): FilterDocument {
  const base = options.base?.where
  const nodes = [
    ...(base === undefined ? [] : hasAnd(base) ? base.and : [base]),
    ...clauses.filter(isSet).flatMap(clause => conditions(clause, options.facets?.find(facet => facet.key === clause.key) ?? {})),
  ]
  const document: FilterDocument = {}
  if (nodes.length > 0) document.where = { and: nodes }
  const search = options.search?.trim() || options.base?.search
  if (search) document.search = search
  return document
}

/** The document without one facet's clauses: what that facet's counts are read under (D31). */
export function documentWithout(clauses: readonly FacetClause[], key: string, options: DocumentOptions = {}): FilterDocument {
  return toFilterDocument(clauses.filter(clause => clause.key !== key), options)
}

/** One value with its words: the enumeration's, else labelOf's, else the value itself. */
export function optionOf(facet: FacetDefinition, value: string): FacetOption {
  const known = facet.values?.find(option => option.value === value)
  if (known) return known
  if (value === noValue) return { value, label: facet.none ?? '' }
  const label = facet.labelOf?.(value) ?? value
  return typeof label === 'string' ? { value, label } : { value, ...label }
}

/** The label of one value. */
export const valueLabel = (facet: FacetDefinition, value: string): string => optionOf(facet, value).label

/** "€1,000 to €5,000", "at least €1,000", "at most €5,000". */
export function numbersText({ from, to }: NumberRange, t: Translate, locale: string, format: (value: number) => string = value => new Intl.NumberFormat(locale).format(value)): string {
  if (from !== undefined && to !== undefined) return t('ui.timeToTime', { from: format(from), to: format(to) }, 1)
  return from !== undefined ? t('ui.atLeast', { n: format(from) }, 1) : to !== undefined ? t('ui.atMost', { n: format(to) }, 1) : ''
}

/** "active, on hold, or 2 more": up to three values in full, beyond that two and a count; OR reads as "or". A time and an amount in their own words. */
export function valuesText(facet: FacetDefinition, clause: FacetClause, t: Translate, locale: string): string {
  if (clause.days) {
    const { calendar, from, to } = clause.days
    // "Customer since this quarter", but "Customer since Dec 1 – 14".
    const days = labelOf(clause.days, t, locale)
    return calendar || from === '' || to === '' ? inSentence(days, locale) : days
  }
  if (clause.numbers) return numbersText(clause.numbers, t, locale, facet.format)
  const labels = clause.values.map(value => valueLabel(facet, value))
  const shown = labels.length > 3 ? [...labels.slice(0, 2), t('ui.andMore', { n: labels.length - 2 }, labels.length - 2)] : labels
  return new Intl.ListFormat(locale, { type: 'disjunction' }).format(shown)
}

/** "is", "is not", or nothing before a time and an amount. */
export const verbOf = (clause: FacetClause, t: Translate): string => (clause.values.length === 0 ? '' : t(clause.negate ? 'ui.isNot' : 'ui.is', {}, 1))

/** "Status is active, on hold, or 2 more", "Tags is not trial", "Created this month": the chip as one sentence. */
export function chipText(facet: FacetDefinition, clause: FacetClause, t: Translate, locale: string): string {
  return [facet.label, verbOf(clause, t), valuesText(facet, clause, t, locale)].filter(Boolean).join(' ')
}

/** The clauses with one facet's replaced, in its place; one that asks for nothing drops out. */
export function withClause(clauses: readonly FacetClause[], clause: FacetClause): FacetClause[] {
  const next = clauses.some(({ key }) => key === clause.key) ? clauses.map(other => (other.key === clause.key ? clause : other)) : [...clauses, clause]
  return next.filter(isSet)
}

/** Toggles one value of a facet; a facet without values drops out, the facet order is kept. */
export function toggleValue(clauses: readonly FacetClause[], key: string, value: string): FacetClause[] {
  const current = clauses.find(clause => clause.key === key) ?? { key, values: [] }
  return withClause(clauses, { ...current, values: current.values.includes(value) ? current.values.filter(item => item !== value) : [...current.values, value] })
}

export interface FacetValue extends FacetOption {
  /** Rows the value would yield under the other facets; undefined while unknown. */
  count: number | undefined
  selected: boolean
}

/**
 * The values of a facet in a fixed order that never moves: the enumeration's order, else every
 * value seen so far (counts read, ticked) by label. A value missing from the counts counts 0.
 */
export function facetValues(facet: FacetDefinition, counts: readonly DistinctValue[] | undefined, seen: ReadonlySet<string>, selected: readonly string[]): FacetValue[] {
  const byValue = new Map(counts?.map(entry => [entry.value == null ? noValue : String(entry.value), entry.count]))
  const options = facet.values ?? [...new Set([...seen, ...byValue.keys(), ...selected])]
    .filter(value => value !== noValue)
    .map(value => optionOf(facet, value))
    .sort((left, right) => left.label.localeCompare(right.label))
  // Not every server counts the empty lists.
  const uncounted = (value: string): boolean => counts === undefined || (value === noValue && facet.array === true && !byValue.has(value))
  return (facet.none === undefined ? options : [optionOf(facet, noValue), ...options]).map(option => ({
    ...option,
    count: uncounted(option.value) ? undefined : (byValue.get(option.value) ?? 0),
    selected: selected.includes(option.value),
  }))
}

/** `noValue` in an address; a value of that name has its % escaped. */
const none = '%none'
const escape = (value: string): string => (value === noValue ? none : value.replaceAll('%', '%25').replaceAll(',', '%2C'))
const unescape = (value: string): string => (value === none ? noValue : value.replaceAll('%2C', ',').replaceAll('%25', '%'))

/** The clauses as URL query: `status=active,onHold`, `status.not=churned`, `created=thisMonth`, `revenue=1000..5000`; commas in values escaped, `%none` for no value. */
export function toQuery(clauses: readonly FacetClause[]): Record<string, string> {
  return Object.fromEntries(clauses.filter(isSet).map(({ key, values, negate, days, numbers }) => {
    if (days) return [key, daysToQuery(days)]
    if (numbers) return [key, `${numbers.from ?? ''}..${numbers.to ?? ''}`]
    return [negate ? `${key}.not` : key, values.map(escape).join(',')]
  }))
}

function numbersFrom(text: string): NumberRange | undefined {
  const [, from, to] = /^(-?\d+(?:\.\d+)?)?\.\.(-?\d+(?:\.\d+)?)?$/.exec(text) ?? []
  return from === undefined && to === undefined ? undefined : { ...(from === undefined ? {} : { from: Number(from) }), ...(to === undefined ? {} : { to: Number(to) }) }
}

/** The clauses a URL query names, in facet order; keys that are no facet are ignored, and so is what a facet cannot be. `firstDay`: where `thisWeek` begins, `firstWeekday(locale)`. */
export function fromQuery(query: Readonly<Record<string, unknown>>, facets: readonly FacetDefinition[], firstDay: Weekday = 1): FacetClause[] {
  return facets.flatMap((facet): FacetClause[] => {
    const read = (key: string): string => {
      const text = [query[key]].flat()[0]
      return typeof text === 'string' ? text : ''
    }
    const text = read(facet.key)
    if (facet.type === 'date') {
      const days = daysFromQuery(text, undefined, firstDay)
      return days ? [{ key: facet.key, values: [], days }] : []
    }
    if (facet.type === 'number') {
      const numbers = numbersFrom(text)
      return numbers ? [{ key: facet.key, values: [], numbers }] : []
    }
    const valuesOf = (list: string): string[] => list.split(',').filter(value => value !== '' && (value !== none || facet.none !== undefined)).map(unescape)
    const values = valuesOf(text)
    if (values.length > 0) return [{ key: facet.key, values }]
    const not = valuesOf(read(`${facet.key}.not`))
    return not.length === 0 ? [] : [{ key: facet.key, values: not, negate: true }]
  })
}

/** The facets' keys as a patch for the address: what is set, and `undefined` for what is not. */
export function patchOf(clauses: readonly FacetClause[], facets: readonly FacetDefinition[]): Record<string, string | undefined> {
  return { ...Object.fromEntries(facets.flatMap(facet => [[facet.key, undefined], [`${facet.key}.not`, undefined]])), ...toQuery(clauses) }
}

/** A URL query with the facets' keys replaced by the clauses; other keys stay. */
export function withQuery<Value>(query: Readonly<Record<string, Value>>, clauses: readonly FacetClause[], facets: readonly FacetDefinition[]): Record<string, Value | string> {
  const owned = new Set(Object.keys(patchOf([], facets)))
  return { ...Object.fromEntries(Object.entries(query).filter(([key]) => !owned.has(key))), ...toQuery(clauses) }
}
