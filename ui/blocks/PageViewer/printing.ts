// Printing a page that is about one document means its pages and nothing around them. For as long as
// the browser prints, a copy of them stands alone in the document: no height, no pane and no frame of
// the application reaches it, whatever they are.
import { onBeforeUnmount, onMounted } from 'vue'

export function usePrinting(pages: () => HTMLElement | null, when: () => boolean): void {
  let copy: HTMLElement | undefined
  function begin(): void {
    const from = pages()
    if (from === null || copy !== undefined || !when()) return
    copy = document.createElement('div')
    copy.className = 'ui-pages-print'
    copy.append(from.cloneNode(true))
    document.body.append(copy)
  }
  function end(): void {
    copy?.remove()
    copy = undefined
  }
  onMounted(() => { window.addEventListener('beforeprint', begin); window.addEventListener('afterprint', end) })
  onBeforeUnmount(() => { window.removeEventListener('beforeprint', begin); window.removeEventListener('afterprint', end); end() })
}
