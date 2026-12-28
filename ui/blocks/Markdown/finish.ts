// What HTML out of a renderer cannot do by itself: a scrolling table or code block takes the focus only
// while there is something to scroll, code gets its copy button, boxes can be ticked, pictures opened.
import { nextTick, onBeforeUnmount, onMounted, shallowRef, useId, watch, type Ref } from 'vue'
import { icon } from './markdown'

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

  /**
   * A block that is drawn anew loses the focus and how far a table was scrolled, also long after the press, when
   * the server has written the tick. Both come back to the same thing by its name: a task that came in above must
   * not take the place of the one somebody is about to tick.
   */
  const named = (): { element: HTMLElement; name: string }[] => [...root.value?.querySelectorAll<HTMLElement>('a[href], button, input, .ui-markdown__table, pre') ?? []]
    .map((element) => ({ element, name: `${element.tagName} ${element.getAttribute('aria-label') ?? element.textContent!.trim().split('\n')[0]}` }))
  interface Spot { name: string; nth: number; left: number; held: boolean }
  let spots: Spot[] = []
  let held: Element | null = null
  function hold(): void {
    held = document.activeElement
    const all = named()
    spots = all.map(({ element, name }) => ({ name, nth: all.filter((each) => each.name === name).findIndex((each) => each.element === element), left: element.scrollLeft, held: element === held })).filter((spot) => spot.held || spot.left !== 0)
    if (!spots.some((spot) => spot.held)) held = null
  }
  function giveBack(): void {
    const all = spots.length > 0 ? named() : []
    for (const spot of spots) {
      const same = all.filter(({ name }) => name === spot.name)
      const element = same[Math.min(spot.nth, same.length - 1)]?.element
      if (spot.left !== 0 && element?.scrollLeft === 0) element.scrollLeft = spot.left
      if (!spot.held || held?.isConnected || document.activeElement !== document.body) continue
      // What had it is gone: the text itself takes it, and Tab goes on from there.
      if (!element) root.value?.setAttribute('tabindex', '-1')
      ;(element ?? root.value)?.focus({ preventScroll: true })
    }
    spots = []
    held = null
  }

  const boxes = (): HTMLInputElement[] => [...root.value?.querySelectorAll<HTMLInputElement>('.ui-markdown__task input') ?? []]

  /** A picture in a link leads where the link does; every other one stands in a button of its own where somebody opens them. */
  const pictures = (): HTMLImageElement[] => [...root.value?.querySelectorAll<HTMLImageElement>('img[src]') ?? []].filter((picture) => !picture.closest('a'))
  function setPictures(): void {
    pictures().forEach((picture, index) => {
      const around = picture.closest<HTMLButtonElement>('.ui-markdown__open')
      if (!options.opens()) return around?.replaceWith(picture)
      const button = around ?? document.createElement('button')
      if (!around) {
        button.type = 'button'
        button.className = 'ui-markdown__open'
        picture.replaceWith(button)
        button.append(picture)
        button.insertAdjacentHTML('beforeend', icon('maximize'))
        button.addEventListener('click', () => openPicture(picture))
      }
      button.setAttribute('aria-label', options.openName(picture.alt))
      button.dataset['lightbox'] = `${uid}-${index}`
    })
  }
  function openPicture(picture: HTMLImageElement): void {
    const idOf = (each: HTMLImageElement): string => each.closest<HTMLElement>('.ui-markdown__open')!.dataset['lightbox']!
    options.open(idOf(picture), pictures().map((each) => ({ id: idOf(each), name: each.alt || each.title || each.src.split('/').at(-1)!, src: each.src, alt: each.alt })))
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
      const own = box.closest('li')!.cloneNode(true) as Element
      for (const nested of own.querySelectorAll('ul, ol')) nested.remove()
      box.setAttribute('aria-label', own.textContent.trim())
    }
    setPictures()
    // Most texts have nothing that scrolls, and a thread shows hundreds of them.
    if (!observer && root.value && scrollers().length > 0) {
      observer = new ResizeObserver(measure)
      observer.observe(root.value)
    }
    measure()
    // A box that scrolls can hold the focus only once it was measured, and a copy button once it stands in its new place.
    void nextTick(giveBack)
  }

  /** The text is the page's: the box shows what it says, not what was pressed. */
  function onClick(event: MouseEvent): void {
    const index = boxes().indexOf(event.target as HTMLInputElement)
    if (index < 0) return
    event.preventDefault()
    options.task(index, !(event.target as HTMLInputElement).hasAttribute('checked'))
  }

  onMounted(finish)
  watch(options.blocks, hold)
  watch([options.blocks, options.editable, options.opens], finish, { flush: 'post' })
  onBeforeUnmount(() => observer?.disconnect())
  return { copies, onClick }
}
