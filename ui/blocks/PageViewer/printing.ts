// Printing a page that is about one document means its pages and nothing around them. For as long as
// the browser prints, a copy of them stands alone in the document: no height, no pane and no frame of
// the application reaches it, whatever they are.
import { nextTick, onBeforeUnmount, onMounted } from 'vue'

/** A copy of an element with what stands on its canvases, which `cloneNode` leaves empty, and with pictures that do not wait until they are seen. */
export function copyOf(from: HTMLElement): HTMLElement {
  const copy = from.cloneNode(true) as HTMLElement
  const canvases = [...copy.querySelectorAll('canvas')]
  for (const [index, canvas] of [...from.querySelectorAll('canvas')].entries()) if (canvas.width > 0 && canvas.height > 0) canvases[index]!.getContext('2d')?.drawImage(canvas, 0, 0)
  for (const picture of copy.querySelectorAll('img')) picture.loading = 'eager'
  return copy
}

/** `pages`: what is printed; `when`: whether it is; `all`: asks for every page, also those nobody has come to yet. */
export function usePrinting(pages: () => HTMLElement | null, when: () => boolean, all: () => void): { print: (drawn?: () => Promise<unknown>) => Promise<void> } {
  let copy: HTMLElement | undefined
  /** The browser's own command: between two listeners Vue has drawn what the first one asked for. */
  function ask(): void {
    if (when()) all()
  }
  function begin(): void {
    const from = pages()
    if (from === null || copy !== undefined || !when()) return
    copy = document.createElement('div')
    copy.className = 'ui-pages-print'
    copy.append(copyOf(from))
    document.body.append(copy)
  }
  function end(): void {
    copy?.remove()
    copy = undefined
  }
  const listeners = [['beforeprint', ask], ['beforeprint', begin], ['afterprint', end]] as const
  onMounted(() => { for (const [name, listener] of listeners) window.addEventListener(name, listener) })
  onBeforeUnmount(() => { for (const [name, listener] of listeners) window.removeEventListener(name, listener); end() })
  return {
    async print(drawn) {
      all()
      await nextTick()
      await drawn?.()
      const pictures = [...pages()?.querySelectorAll('img') ?? []]
      for (const picture of pictures) picture.loading = 'eager'
      // One that cannot be loaded is missing on paper, too, and holds up nothing.
      await Promise.allSettled(pictures.map((picture) => picture.decode?.()))
      window.print()
    },
  }
}
