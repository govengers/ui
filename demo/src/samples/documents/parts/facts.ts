// What was read from a page, as it is said beside it: a name, a value, the place it stands at.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Field, FieldKey, Id } from '../model/types'
import { useWords } from '../words'

export interface Fact {
  key: FieldKey
  anchor: string | null
  label: string
  value: string
  unsure: boolean
}
/** Said in one line with another, or by what a change says anyway. */
const inside: readonly FieldKey[] = ['discountUntil', 'rentBefore']

export function useFacts(fields: () => readonly Field[], names: () => Record<Id, string>): ComputedRef<Fact[]> {
  const { t } = useI18n()
  const words = useWords()
  return computed(() => fields().filter(({ key }) => !inside.includes(key)).map((field) => {
    const until = field.key === 'discount' ? fields().find(({ key }) => key === 'discountUntil')?.value : undefined
    const value = words.value.value(field, names())
    return { key: field.key, anchor: field.anchor, unsure: field.unsure !== undefined, label: t(`documents.words.field.${field.key}`), value: until === undefined ? value : t('documents.words.discountUntil', { amount: value, day: words.value.soon(until) }) }
  }))
}
