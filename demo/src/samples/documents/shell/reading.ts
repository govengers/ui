// Where a document is read: on its own page, with the words that led to it marked. Until that page is
// there it is laid over the view one is in.
import { shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import type { Id } from '../model/types'

export interface Reading { id: Id; title: string }
export interface Found {
  /** The words that were looked for. */
  find?: string | undefined
  /** The passages they are in. */
  marked?: string[] | undefined
}
/** What lies over the view: DocumentsShell shows it. */
export const reading = shallowRef<Reading & Found>()

export function useReader(): (document: Reading, found?: Found) => void {
  const router = useRouter()
  return ({ id, title }, { find, marked } = {}) => {
    if (router.hasRoute('document')) void router.push({ name: 'document', params: { id }, query: find ? { find } : {} })
    else reading.value = { id, title, marked }
  }
}
