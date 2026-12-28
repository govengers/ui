// Which changes somebody has looked at already, kept while the browser tab is open: after a look at
// another page, or a reload, "3 of 5 seen" still holds.
import { computed, ref, watch, type WritableComputedRef } from 'vue'

function stored(key: string): readonly string[] {
  // A browser may block the storage: then nothing was seen yet.
  try { return JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[] } catch { return [] }
}
/** `of`: what is compared, "DOC-0412/3/4". */
export function useSeen(of: () => string): WritableComputedRef<readonly string[]> {
  const key = (): string => `aktenried.seen/${of()}`
  const seen = ref(stored(key()))
  watch(key, (now) => { seen.value = stored(now) }, { flush: 'sync' })
  return computed({
    get: () => seen.value,
    set(ids) {
      seen.value = ids
      try { sessionStorage.setItem(key(), JSON.stringify(ids)) } catch { /* as above */ }
    },
  })
}
