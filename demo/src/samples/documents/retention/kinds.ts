// "1 set of annual accounts, 16 letters, and 36 vouchers": what a number of documents consists of.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ShownDocument } from '../world'

export function useKinds(): ComputedRef<(documents: readonly ShownDocument[]) => string> {
  const { t, locale } = useI18n()
  return computed(() => (documents) => new Intl.ListFormat(locale.value).format([...new Set(documents.map(({ retention }) => retention!))].map((kind) => {
    const n = documents.filter(({ retention }) => retention === kind).length
    return t(`documents.retention.many.${kind}`, { n }, n)
  })))
}
