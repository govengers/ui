// Opens the search from anywhere on the site: the bar, "/", Cmd or Ctrl K, a link in a text. The
// dialog itself is loaded with the first wish for it.
import { ref } from 'vue'

export const searching = ref(false)
/** What the field holds when it opens. */
export const query = ref('')
/** Somebody is about to search: the pointer is on the field. */
export const warmed = ref(false)
export const warm = (): void => { warmed.value = true }

export function openSearch(text = ''): void {
  query.value = text
  searching.value = true
}
