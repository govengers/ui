// What the person looked for and opened last, the newest first. Kept as long as the page is open.
import { ref } from 'vue'
import type { Id, SavedSearch } from '../model/types'
import { lastOpened, lastSearches } from '../seed/sharing'

/** What a search asks for: its words and its filters. */
export type Asked = Pick<SavedSearch, 'query' | 'where'>
export const firstSearches = (): Asked[] => lastSearches.map((query) => ({ query, where: [] }))
export const last = ref<Asked[]>(firstSearches())
export const keyOf = ({ query, where }: Asked): string => `${query.toLowerCase()} ${JSON.stringify(where)}`
/** So long, in milliseconds, an answer stands there before it counts as read. */
export const readFor = 2500
export function remember({ query, where }: Asked): void {
  const asked = { query: query.trim(), where }
  if (asked.query === '' && where.length === 0) return
  // Whoever stops in the middle of a word and goes on has made one search and not two.
  const begun = ({ query: other, where: narrowed }: Asked, index: number): boolean => index === 0 && other !== '' && asked.query.startsWith(other) && JSON.stringify(narrowed) === JSON.stringify(where)
  last.value = [asked, ...last.value.filter((other, index) => keyOf(other) !== keyOf(asked) && !begun(other, index))].slice(0, 5)
}

/** With its name and whom it is from: they stand there before the documents have come, and nothing moves when these do. */
export const opened = ref([...lastOpened])
export function noteOpened({ id, title, from }: { id: Id; title: string; from: string }): void {
  opened.value = [{ id, title, from }, ...opened.value.filter((other) => other.id !== id)].slice(0, lastOpened.length)
}
