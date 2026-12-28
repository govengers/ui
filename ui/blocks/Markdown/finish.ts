// What HTML out of a renderer cannot do by itself: a scrolling table or code block takes the focus only
// while there is something to scroll, code gets its copy button, boxes can be ticked, pictures opened.
import { nextTick, onBeforeUnmount, onMounted, shallowRef, useId, watch, type Ref } from 'vue'

export interface CopySpot { key: number; place: HTMLElement; code: string }

/** A picture of the text, as Lightbox takes it. */
export interface MarkdownPicture { id: string; name: string; src: string; alt: string }

export interface FinishOptions {
  blocks: () => unknown
  editable: () => boolean
  task: (index: number, done: boolean) => void
  /** Its pictures are buttons. */
  opens: () => boolean
  open: (id: string, pictures: MarkdownPicture[]) => void
  /** What the button is called. */
  openName: (name: string) => string
}

export function useFinish(root: Readonly<Ref<HTMLElement | null>>, options: FinishOptions) {
  const uid = useId()
  const copies = shallowRef<CopySpot[]>([])
  const keys = new WeakMap<Element, number>()
  let next = 0
  /** The box that had the focus when its block was drawn anew. */
  let held = -1

  const boxes = (): HTMLInputElement[] => [...root.value?.querySelectorAll<HTMLInputElement>('.ui-markdown__task input') ?? []]

  /** A picture in a link leads where the link does. */
  const pictures = (): HTMLImageElement[] => [...root.value?.querySelectorAll<HTMLImageElement>('img[src]') ?? []].filter((picture) => !picture.closest('a'))
  function setPictures(): void {
    pictures().forEach((picture, index) => {
      if (!options.opens()) return ['role', 'tabindex', 'aria-label', 'data-lightbox'].forEach((name) => picture.removeAttribute(name))
      picture.tabIndex = 0
      picture.setAttribute('role', 'button')
      picture.setAttribute('aria-label', options.openName(picture.alt))
      picture.dataset['lightbox'] = `${uid}-${index}`
    })
  }

  const scrollers = (): HTMLElement[] => [...root.value?.querySelectorAll<HTMLElement>('.ui-markdown__table, pre') ?? []]
  let observer: ResizeObserver | undefined

  function measure(): void {
    for (const box of scrollers()) {
      if (box.scrollWidth > box.clientWidth + 1) box.tabIndex = 0
      else box.removeAttribute('tabindex')
    }
  }
  function finish(): void {
    copies.value = [...root.value?.querySelectorAll<HTMLElement>('.ui-markdown__copy') ?? []].map((place) => {
      if (!keys.has(place)) keys.set(place, next++)
      return { key: keys.get(place)!, place, code: (place.closest('.ui-markdown__code')?.querySelector('code')?.textContent ?? '').replace(/\n$/, '') }
    })
    for (const box of boxes()) {
      box.disabled = !options.editable()
      box.setAttribute('aria-label', box.parentElement?.textContent?.trim() ?? '')
    }
    boxes()[held]?.focus({ preventScroll: true })
    held = -1
    setPictures()
    // Most texts have nothing that scrolls, and a thread shows hundreds of them.
    if (!observer && root.value && scrollers().length > 0) {
      observer = new ResizeObserver(measure)
      observer.observe(root.value)
    }
    measure()
  }

  function openPicture(target: EventTarget | null): boolean {
    const all = pictures()
    const picture = options.opens() ? all.find((each) => each === target) : undefined
    if (picture) options.open(picture.dataset['lightbox']!, all.map((each) => ({ id: each.dataset['lightbox']!, name: each.alt || each.title || each.src.split('/').at(-1)!, src: each.src, alt: each.alt })))
    return picture !== undefined
  }
  function onKeydown(event: KeyboardEvent): void {
    if ((event.key === 'Enter' || event.key === ' ') && openPicture(event.target)) event.preventDefault()
  }

  /** The text is the page's: the box shows what it says, not what was pressed. */
  function onClick(event: MouseEvent): void {
    if (openPicture(event.target)) return
    const index = boxes().indexOf(event.target as HTMLInputElement)
    if (index < 0) return
    event.preventDefault()
    held = index
    options.task(index, !(event.target as HTMLInputElement).hasAttribute('checked'))
    // Nothing came of it: the box is still the same and keeps the focus by itself.
    void nextTick(() => nextTick(() => { held = -1 }))
  }

  onMounted(finish)
  watch([options.blocks, options.editable, options.opens], finish, { flush: 'post' })
  onBeforeUnmount(() => observer?.disconnect())
  return { copies, onClick, onKeydown }
}
