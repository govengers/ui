// The fields of a document: how a value is written, and which ones a type asks for when it is filed.
import type { DocumentType, Field, FieldKey } from './types'

/** money: whole cents. day: "2027-01-11". document: the id of another document. */
export type FieldKind = 'text' | 'money' | 'day' | 'document'
const kinds: Partial<Record<FieldKey, FieldKind>> = {
  amount: 'money', discount: 'money', rent: 'money', rentBefore: 'money', premium: 'money',
  discountUntil: 'day', payBy: 'day', term: 'day', inspected: 'day', nextInspection: 'day', valid: 'day',
  order: 'document',
}
export const fieldKind = (key: FieldKey): FieldKind => kinds[key] ?? 'text'

/** What the filing form asks beside type, sender, date, folder and tags. */
export const askedFields: Partial<Record<DocumentType, readonly FieldKey[]>> = {
  invoice: ['amount', 'payBy', 'number'],
  offer: ['amount', 'valid', 'number'],
  contract: ['places', 'term'],
  lease: ['rent', 'term', 'notice'],
  inspection: ['object', 'inspected', 'nextInspection'],
  insurance: ['premium', 'term'],
}

/** What only this type has, beside what is asked. */
const along: Partial<Record<DocumentType, readonly FieldKey[]>> = { invoice: ['discount', 'discountUntil', 'order'], lease: ['rentBefore'] }
/** What is left of the facts when a paper turns out to be of another type: an insurance has no day to pay by. */
export function asType(fields: readonly Field[], from: DocumentType | null, to: DocumentType): readonly Field[] {
  if (from === null || from === to) return fields
  const asked = askedFields[to] ?? []
  const lost = [...askedFields[from] ?? [], ...along[from] ?? []].filter((key) => !asked.includes(key))
  return fields.filter(({ key }) => !lost.includes(key))
}
/** The company of a document is what was read as its supplier, its landlord, its sender: these follow when it is corrected. */
export const named = (fields: readonly Field[], before: string | null, now: string | null | undefined): Partial<Record<FieldKey, string>> =>
  now === undefined || before === null ? {} : Object.fromEntries(fields.filter(({ value }) => value === before).map(({ key }) => [key, now ?? '']))

export const field = (key: FieldKey, value: string | number, anchor: string | null = null, unsure?: Field['unsure']): Field => ({ key, value: String(value), anchor, ...(unsure === undefined ? {} : { unsure }) })
export const valueOf = (fields: readonly Field[], key: FieldKey): string | undefined => fields.find((candidate) => candidate.key === key)?.value
/** The fields with these values in place of the old ones; an empty value takes a field out. */
export function withValues(fields: readonly Field[], values: Partial<Record<FieldKey, string>>): Field[] {
  const kept = fields.flatMap((old) => {
    const value = values[old.key]
    if (value === undefined) return [old]
    const { unsure: _, ...rest } = old
    return value === '' ? [] : [{ ...rest, value }]
  })
  const added = Object.entries(values).filter(([key, value]) => value !== '' && !fields.some((old) => old.key === key))
  return [...kept, ...added.map(([key, value]) => field(key as FieldKey, value))]
}
