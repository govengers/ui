// The last searches of the person, the newest first. Kept as long as the page is open.
import { ref } from 'vue'
import { lastSearches } from '../seed/sharing'

export const last = ref<string[]>([...lastSearches])
export function remember(words: string): void {
  const text = words.trim()
  if (text !== '') last.value = [text, ...last.value.filter((other) => other.toLowerCase() !== text.toLowerCase())].slice(0, 5)
}
