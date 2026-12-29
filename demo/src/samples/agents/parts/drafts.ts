// What somebody has begun and not sent yet. It stands there again when they come back from another view, for as
// long as the page is open.
import { computed, reactive, type ComputedRef } from 'vue'
import type { Id } from '../model'
import { useStore } from '../store'

/** One kind of draft, each kept under the id of what it belongs to. */
export function draftsOf<Draft extends object>(fresh: () => Draft): (id: () => Id) => ComputedRef<Draft> {
  const drafts = new WeakMap<object, Map<Id, Draft>>()
  return (id) => {
    const store = useStore()
    const all = drafts.get(store) ?? new Map<Id, Draft>()
    drafts.set(store, all)
    return computed(() => {
      const key = id()
      const draft = all.get(key) ?? reactive(fresh()) as Draft
      all.set(key, draft)
      return draft
    })
  }
}
