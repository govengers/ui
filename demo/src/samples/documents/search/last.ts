// What the person looked for and opened last, the newest first. Kept as long as the page is open.
import { ref } from 'vue'
import type { Id } from '../model/types'
import { lastOpened, lastSearches } from '../seed/sharing'

export const last = ref<string[]>([...lastSearches])
export function remember(words: string): void {
  const text = words.trim()
  if (text !== '') last.value = [text, ...last.value.filter((other) => other.toLowerCase() !== text.toLowerCase())].slice(0, 5)
}

export const opened = ref<Id[]>([...lastOpened])
export function noteOpened(id: Id): void {
  opened.value = [id, ...opened.value.filter((other) => other !== id)].slice(0, lastOpened.length)
}
