// Printing a page that is about one document means its pages and nothing around them. For as long as
// the browser prints, a copy of them stands alone in the document: no height, no pane and no frame of
// the application reaches it, whatever they are.
import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import { topModal } from '../../modal'

/** All that would be printed. One is: that of the dialog on top, else the last that came. A document in a Lightbox is not the one behind it. */
const wanting: { pages: () => HTMLElement | null; when: () => boolean }[] = []
type Wanting = (typeof wanting)[number]
/** Whoever has called for the print that is about to begin, whatever has come over it since; `null`: one that prints with the page around it. */
let asked: Wanting | null | undefined
const owner = (): Wanting | undefined => {
  if (asked !== undefined) return asked ?? undefined
  const all = wanting.filter(({ when }) => when()).reverse()
  return all.find(({ pages }) => topModal.value?.contains(pages())) ?? all[0]
}

/** A copy of an element with what stands on its canvases, which `cloneNode` leaves empty, and with pictures that do not wait until they are seen. */
export function copyOf(from: HTMLElement): HTMLElement {
  const copy = from.cloneNode(true) as HTMLElement
  const canvases = [...copy.querySelectorAll('canvas')]
  for (const [index, canvas] of [...from.querySelectorAll('canvas')].entries()) if (canvas.width > 0 && canvas.height > 0) canvases[index]!.getContext('2d')?.drawImage(canvas, 0, 0)
  for (const picture of copy.querySelectorAll('img')) picture.loading = 'eager'
  return copy
}

/** `pages`: what is printed; `when`: whether it is; `all`: asks for every page, also those nobody has come to yet. */
export function usePrinting(pages: () => HTMLElement | null, when: () => boolean, all: () => void): { print: (drawn?: () => Promise<unknown>) => Promise<void>; drop: () => void } {
  let copy: HTMLElement | undefined
  const self = { pages, when }
  /** Counts what `print` was asked for: it waits, and by the time it could begin another document may stand here. */
  let turn = 0
  /** The browser's own command: between two listeners Vue has drawn what the first one asked for. */
  function ask(): void {
    if (owner() === self) all()
  }
  function begin(): void {
    const from = pages()
    if (from === null || copy !== undefined || owner() !== self) return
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
  onMounted(() => { wanting.push(self); for (const [name, listener] of listeners) window.addEventListener(name, listener) })
  onBeforeUnmount(() => { for (const [name, listener] of listeners) window.removeEventListener(name, listener); wanting.splice(wanting.indexOf(self), 1); turn += 1; end() })
  return {
    drop: () => { turn += 1 },
    async print(drawn) {
      const mine = ++turn
      all()
      await nextTick()
      await drawn?.()
      const pictures = [...pages()?.querySelectorAll('img') ?? []]
      for (const picture of pictures) picture.loading = 'eager'
      // One that cannot be loaded is missing on paper, too, and holds up nothing.
      await Promise.allSettled(pictures.map((picture) => picture.decode?.()))
      if (mine !== turn) return
      asked = when() ? self : null
      try {
        window.print()
      } finally {
        asked = undefined
      }
    },
  }
}
