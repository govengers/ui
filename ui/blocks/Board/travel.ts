// How the cards of a Board get from where they were to where they are: the others make room and close
// up, one that changes its column travels there above everything, also when somebody else moved it or
// the server sent it back. Places change in one frame, the picture follows (`ui-list-move`, motion.css).
import { onScopeDispose, watch, type Ref } from 'vue'

interface Place {
  column: string
  box: DOMRect
  /** Not scrolled out of its column or out of the board. */
  seen: boolean
}
interface Options {
  /** What stands where, as text: a new one is a change of places. */
  layout: () => string
  /** The arrow keys carry a card: every step stands at once. */
  still: () => boolean
  /** The card that was let go last: what hung at the pointer may still be on its way. */
  dropped: () => string | undefined
}

/** More than these at once is a new picture, no movement anybody could follow. */
const most = 50

export function useTravel(root: Ref<HTMLElement | null>, { layout, still, dropped }: Options): void {
  let before: Map<string, Place> | undefined
  const flights = new Map<string, () => void>()

  /** Without the copy at the pointer, which is no `data-drag-item`. */
  const cards = (): HTMLElement[] => [...root.value?.querySelectorAll<HTMLElement>('[data-board-card][data-drag-item]') ?? []]
  const idOf = (card: HTMLElement): string => card.dataset['boardCard']!

  /** Where every card is drawn at this moment, also on its way. */
  function places(of: readonly HTMLElement[]): Map<string, Place> {
    const boxes = new Map<Element, DOMRect>()
    const boxOf = (element: Element): DOMRect => boxes.get(element) ?? boxes.set(element, element.getBoundingClientRect()).get(element)!
    return new Map(of.map((card) => {
      const box = card.getBoundingClientRect()
      const list = card.closest('[data-board-scroll]')
      const strip = card.closest('[data-board-strip]')
      const seen = box.height > 0 && (!list || (box.bottom > boxOf(list).top && box.top < boxOf(list).bottom)) && (!strip || (box.right > boxOf(strip).left && box.left < boxOf(strip).right))
      return [idOf(card), { column: card.closest<HTMLElement>('[data-board-column]')?.dataset['boardColumn'] ?? '', box, seen }]
    }))
  }

  // Before the page is drawn anew, and after.
  watch(layout, () => (before = still() ? undefined : places(cards())), { flush: 'pre' })
  watch(layout, () => {
    if (before?.size) play(before)
    before = undefined
  }, { flush: 'post' })
  onScopeDispose(() => {
    for (const end of [...flights.values()]) end()
  })

  function play(was: ReadonlyMap<string, Place>): void {
    const now = cards()
    if (now.filter((card) => was.has(idOf(card))).length * 2 < Math.max(was.size, now.length)) return
    for (const card of now) rest(card)
    // Read all, then write all: one layout, however many cards.
    const is = places(now)
    const moves = getComputedStyle(root.value!).getPropertyValue('--ui-motion').trim() !== '0'
    const slides: { card: HTMLElement; x: number; y: number }[] = []
    const came: HTMLElement[] = []
    for (const card of now) {
      const id = idOf(card)
      const from = was.get(id)
      const to = is.get(id)!
      // No height: it is in the hand, and a gap stands for it. It neither came nor moved.
      if (to.box.height === 0 || (!to.seen && !from?.seen)) continue
      const hanging = dropped() === id ? root.value!.querySelector<HTMLElement>('[data-drag-ghost]') : null
      if (!from) came.push(card)
      else if (from.column !== to.column) {
        // Let go by hand: the copy at the pointer flies to its place by itself. Sent back meanwhile, it turns round.
        if (from.box.height === 0) continue
        if (!moves) card.classList.add('ui-changed')
        else fly(card, id, hanging?.getBoundingClientRect() ?? from.box, to)
        hanging?.remove()
      } else if (from.box.height > 0) {
        const [x, y] = [from.box.left - to.box.left, from.box.top - to.box.top]
        if (Math.abs(x) > 1 || Math.abs(y) > 1) slides.push({ card, x, y })
      }
    }
    if (slides.length > most) slides.length = 0
    for (const { card, x, y } of slides) card.style.transform = `translate(${x}px, ${y}px)`
    for (const card of came) card.classList.add('ui-list-enter-active', 'ui-list-enter-from')
    void root.value!.offsetHeight
    for (const { card } of slides) {
      card.classList.add('ui-list-move')
      card.style.transform = ''
    }
    for (const card of came) card.classList.remove('ui-list-enter-from')
    const mine = ++run
    const moving = [...came, ...slides.map(({ card }) => card), ...now.filter((card) => card.classList.contains('ui-changed'))]
    void Promise.allSettled(moving.flatMap((card) => (card.getAnimations?.() ?? []).map((animation) => animation.finished))).then(() => {
      // Turned round on the way: the next change takes them on from there.
      if (mine === run) moving.forEach(rest)
    })
  }
  let run = 0

  function rest(card: HTMLElement): void {
    card.classList.remove('ui-list-move', 'ui-list-enter-active', 'ui-list-enter-from', 'ui-changed')
    card.style.transform = ''
  }

  /** A copy goes the way, in the top layer, so that no column cuts it; the card itself appears when it is there. */
  function fly(card: HTMLElement, id: string, from: DOMRect, to: Place): void {
    flights.get(id)?.()
    const copy = document.createElement('div')
    copy.className = 'ui-board__flight'
    copy.popover = 'manual'
    copy.setAttribute('aria-hidden', 'true')
    copy.append(bare(card))
    Object.assign(copy.style, { width: `${to.box.width}px`, height: `${to.box.height}px`, transform: `translate(${from.left}px, ${from.top}px)` })
    root.value!.append(copy)
    copy.showPopover?.()
    const hidden = card.animate?.({ opacity: [0, 0] }, 60_000)
    const end = (): void => {
      hidden?.cancel()
      copy.remove()
      if (flights.get(id) === end) flights.delete(id)
    }
    flights.set(id, end)
    void copy.offsetHeight
    // To a place that is scrolled out of sight it fades on the way.
    Object.assign(copy.style, { transition: 'transform var(--ui-duration-slow) var(--ui-ease), opacity var(--ui-duration-slow) var(--ui-ease-out)', transform: `translate(${to.box.left}px, ${to.box.top}px)`, opacity: to.seen ? '' : '0' })
    void Promise.allSettled((copy.getAnimations?.() ?? []).map((animation) => animation.finished)).then(end)
  }
}

/** Not twice in the page: neither ids and names nor what others look a card up by. */
function bare(card: HTMLElement): HTMLElement {
  const copy = card.cloneNode(true) as HTMLElement
  for (const element of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'name', 'data-board-card', 'data-drag-item', 'data-drag', 'data-action']) element.removeAttribute(name)
  return copy
}
