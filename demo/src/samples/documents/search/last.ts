// What the person looked for and opened last, the newest first. Kept as long as the page is open.
import { ref } from 'vue'
import type { Id, SavedSearch } from '../model/types'
import { lastOpened, lastSearches } from '../seed/sharing'

/** What a search asks for: its words and its filters. */
export type Asked = Pick<SavedSearch, 'query' | 'where'>
export const firstSearches = (): Asked[] => lastSearches.map((query) => ({ query, where: [] }))
export const last = ref<Asked[]>(firstSearches())
export const keyOf = ({ query, where }: Asked): string => `${query.toLowerCase()} ${JSON.stringify(where)}`
export function remember({ query, where }: Asked): void {
  const asked = { query: query.trim(), where }
  if (asked.query !== '' || where.length > 0) last.value = [asked, ...last.value.filter((other) => keyOf(other) !== keyOf(asked))].slice(0, 5)
}

export const opened = ref<Id[]>([...lastOpened])
export function noteOpened(id: Id): void {
  opened.value = [id, ...opened.value.filter((other) => other !== id)].slice(0, lastOpened.length)
}
