// What somebody has begun on a request and not sent yet: an answer, a reason, a comment. It stands there again
// when they come back from another request, for as long as the page is open.
import { computed, reactive, type ComputedRef } from 'vue'
import type { Id } from '../model'
import { useStore } from '../store'

export interface Draft {
  /** The digits, or an own answer. */
  text: string
  /** What stands open over the buttons: the reason for a no, or the comment for a review. */
  open: 'reason' | 'comment' | null
  reason: string
  own: string
  comment: string
}
const drafts = new WeakMap<object, Map<Id, Draft>>()

export function useDraft(request: () => Id): ComputedRef<Draft> {
  const store = useStore()
  const all = drafts.get(store) ?? new Map<Id, Draft>()
  drafts.set(store, all)
  return computed(() => {
    const id = request()
    const draft = all.get(id) ?? reactive<Draft>({ text: '', open: null, reason: '', own: '', comment: '' })
    all.set(id, draft)
    return draft
  })
}
