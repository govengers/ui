// What a view tells the frame around it.
import { ref, watchEffect } from 'vue'

/** A document, a form or a search that fills a phone takes the place of the areas at the bottom. */
export const covered = ref(false)
/** The area that is marked while a document is open. */
export const home = ref<'desk' | 'library'>('library')
/** The view shows one document: until it is filed it belongs to the desk. */
export function useHome(document: () => { folder: string | null } | undefined): void {
  watchEffect(() => { home.value = document()?.folder === null ? 'desk' : 'library' })
}
