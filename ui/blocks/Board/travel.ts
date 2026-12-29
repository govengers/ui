// How the cards of a Board get from where they were to where they are: the others make room and close
// up, one that changes its column travels there above everything, also when somebody else moved it or
// the server sent it back. Places change in one frame, the picture follows (`ui-list-move`, motion.css).
import { onScopeDispose, watch, type Ref } from 'vue'
import { tempoOf } from '../../tempo'

interface Place {
  column: string
  box: DOMRect
  /** Not scrolled out of its column or out of the board. */
  seen: boolean
}
/** Where a column is seen at this moment, also on its way: from its start to its end, the way one reads. */
interface Span { start: number; end: number }
interface Options {
  /** What stands where, as text: a new one is a change of places. */
  layout: () => string
  /** The arrow keys carry a card: every step stands at once. */
  still: () => boolean
  /** The card that was let go last: what hung at the pointer may still be on its way. */
  dropped: () => string | undefined
  /** A new card in this column takes the place of one that stood there while the server was asked: it does not come in again. */
  awaited: (column: string) => boolean
}

const calm = (element: Element): boolean => getComputedStyle(element).getPropertyValue('--ui-motion').trim() === '0'
/** How something is scrolled to: `instant` also beats a page that scrolls smoothly by itself. */
export const glide = (element: Element): ScrollBehavior => (calm(element) ? 'instant' : 'smooth')

/** The name of a column on its way, and the room around one, in px. */
const [slide, ring] = ['board-column', -4]
/** How much of the end of a column its way still covers, in px. */
function hiddenOf(column: HTMLElement): number {
  const sides = /inset\(([^r)]*)/.exec(getComputedStyle(column).clipPath ?? '')?.[1]?.trim().split(/\s+/).map(parseFloat) ?? []
  return Math.max(0, sides[1] ?? 0, sides[3] ?? 0)
}
/** The columns are at their places at once: for what measures where they stand. */
export function stand(strip: HTMLElement, how: 'finish' | 'cancel' = 'finish'): void {
  for (const column of strip.children) for (const running of column.getAnimations?.() ?? []) if (running.id === slide) running[how]()
}

/** More than these at once is a new picture, no movement anybody could follow. */
const most = 50

/** `resized`: to be called when the board has got another width, in the same frame. */
export function useTravel(root: Ref<HTMLElement | null>, { layout, still, dropped, awaited }: Options): { resized: () => void } {
  let before: { cards: Map<string, Place>; columns: Map<string, Span> } | undefined
  const flights = new Map<string, { copy: HTMLElement; end: () => void }>()
  /** New ones that took the place of one on its way, and when: that one goes a moment later, and nothing is to be seen of it. */
  const took = new Map<string, number>()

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

  const columns = (): HTMLElement[] => [...root.value?.querySelectorAll<HTMLElement>('[data-board-column]') ?? []]
  const keyOf = (column: HTMLElement): string => column.dataset['boardColumn'] ?? ''
  const forward = (): boolean => getComputedStyle(root.value!).direction !== 'rtl'
  function spanOf(column: HTMLElement): Span {
    const { left, right } = column.getBoundingClientRect()
    return forward() ? { start: left, end: right - hiddenOf(column) } : { start: right, end: left + hiddenOf(column) }
  }
  const spans = (): Map<string, Span> => new Map(columns().map((column) => [keyOf(column), spanOf(column)]))

  /** Where the board begins, scrolled as it is: what is kept for later is counted from there. */
  const origin = (): number => {
    const strip = root.value?.querySelector('[data-board-strip]')
    return strip ? strip.getBoundingClientRect().left - strip.scrollLeft : 0
  }
  const by = (of: ReadonlyMap<string, Span>, far: number): Map<string, Span> => new Map([...of].map(([key, { start, end }]) => [key, { start: start + far, end: end + far }]))
  /** Where the columns stand at rest, and, in the frame in which the board got another width, where they stood until then. */
  let rests: ReadonlyMap<string, Span> = new Map()
  let left: ReadonlyMap<string, Span> | undefined
  // A column that is folded or opened for that width begins its way where it was seen last: the browser has set them all to the new width already.
  function resized(): void {
    if (!root.value) return
    left ??= rests
    rests = by(spans(), -origin())
    requestAnimationFrame(() => (left = undefined))
  }

  // Before the page is drawn anew, and after.
  watch(layout, () => (before = still() || !root.value ? undefined : { cards: places(cards()), columns: spans() }), { flush: 'pre' })
  watch(layout, () => {
    if (before && root.value) {
      const { shifts, go } = columnsFrom(left?.size ? by(left, origin()) : before.columns)
      if (before.cards.size) play(before.cards, shifts)
      go()
    }
    before = undefined
  }, { flush: 'post' })
  onScopeDispose(() => {
    for (const { end } of [...flights.values()]) end()
  })

  /**
   * One column was folded or opened, and all of them have another place and another width. Each goes there as a whole, with its cards,
   * and is seen only as wide as it was at first: so the gaps between them stay, and none lies over the next. `shifts`: how far each has to go.
   */
  function columnsFrom(was: ReadonlyMap<string, Span>): { shifts: ReadonlyMap<string, number>; go: () => void } {
    const [strip, tempo] = [root.value!.querySelector<HTMLElement>('[data-board-strip]'), tempoOf(root.value!)]
    if (strip) stand(strip, 'cancel')
    const way = forward() ? 1 : -1
    // Read all, then write all.
    const now = spans()
    rests = by(now, -origin())
    const ways = !strip || !tempo ? [] : columns().flatMap((column) => {
      const [from, to] = [was.get(keyOf(column)), now.get(keyOf(column))!]
      const [shift, wider] = from ? [from.start - to.start, way * (to.end - to.start - from.end + from.start)] : [0, 0]
      return Math.abs(shift) > 1 || Math.abs(wider) > 1 ? [{ column, shift, wider }] : []
    })
    function go(): void {
      if (ways.length === 0) return
      // No bar for scrolling comes for what looks out at the end meanwhile, and nothing snaps to a column on its way.
      const fits = strip!.scrollWidth <= strip!.clientWidth
      Object.assign(strip!.style, { scrollSnapType: 'none', overflowX: fits ? 'hidden' : '' })
      const slides = ways.map(({ column, shift, wider }) => {
        const edge = getComputedStyle(column).borderRadius
        // Around it there is room for the ring of the focus.
        const clip = (by: number): string => `inset(${ring}px ${way > 0 ? by : ring}px ${ring}px ${way > 0 ? ring : by}px round ${edge})`
        return column.animate([{ translate: `${shift}px 0`, ...(wider > 1 && { clipPath: clip(wider) }) }, { translate: '0 0', ...(wider > 1 && { clipPath: clip(ring) }) }], { ...tempo!, id: slide })
      })
      const mine = ++slid
      const settle = (): void => { if (mine === slid) Object.assign(strip!.style, { scrollSnapType: '', overflowX: '' }) }
      void Promise.all(slides.map((one) => one.finished)).then(settle, settle)
    }
    return { shifts: new Map(ways.map(({ column, shift }) => [keyOf(column), shift])), go }
  }
  let slid = 0

  /** `shifts`: so far the column of a card is on its way with it, which is no way of its own. */
  function play(was: ReadonlyMap<string, Place>, shifts: ReadonlyMap<string, number>): void {
    const now = cards()
    if (now.filter((card) => was.has(idOf(card))).length * 2 < Math.max(was.size, now.length)) return
    for (const card of now) rest(card)
    // Read all, then write all: one layout, however many cards.
    const is = places(now)
    const moves = !calm(root.value!)
    const slides: { card: HTMLElement; x: number; y: number }[] = []
    const came: HTMLElement[] = []
    for (const card of now) {
      const id = idOf(card)
      const from = was.get(id)
      const to = is.get(id)!
      // No height: it is in the hand, and a gap stands for it. It neither came nor moved.
      if (to.box.height === 0 || (!to.seen && !from?.seen)) continue
      const hanging = dropped() === id ? root.value!.querySelector<HTMLElement>('[data-drag-ghost]') : null
      if (!from) {
        if (awaited(to.column)) took.set(id, performance.now())
        else came.push(card)
      } else if (from.column !== to.column) {
        // Let go by hand: the copy at the pointer flies to its place by itself. Sent back on the way, by hand or not, it turns round.
        if (from.box.height === 0) continue
        if (!moves) card.classList.add('ui-changed')
        else fly(card, id, (hanging ?? flights.get(id)?.copy)?.getBoundingClientRect() ?? from.box, to)
        hanging?.remove()
      } else if (!left && from.box.height > 0 && performance.now() - (took.get(id) ?? -Infinity) > 200) {
        const side = forward() ? 'left' : 'right'
        const [x, y] = [from.box[side] - to.box[side] - (shifts.get(to.column) ?? 0), from.box.top - to.box.top]
        if (Math.abs(x) > 1 || Math.abs(y) > 1) slides.push({ card, x, y })
      }
    }
    if (slides.length > most) slides.length = 0
    for (const { card, x, y } of slides) card.style.transform = `translate(${x}px, ${y}px)`
    // Without the time of the way in: it stands there already, and would only begin to fade out.
    for (const card of came) card.classList.add('ui-list-enter-from')
    void root.value!.offsetHeight
    for (const { card } of slides) {
      card.classList.add('ui-list-move')
      card.style.transform = ''
    }
    for (const card of came) card.classList.replace('ui-list-enter-from', 'ui-list-enter-active')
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
    flights.get(id)?.end()
    const copy = document.createElement('div')
    copy.className = 'ui-board__flight'
    copy.popover = 'manual'
    copy.setAttribute('aria-hidden', 'true')
    // The controls in a copy are none.
    copy.inert = true
    copy.append(bare(card))
    Object.assign(copy.style, { width: `${to.box.width}px`, height: `${to.box.height}px`, transform: `translate(${from.left}px, ${from.top}px)` })
    root.value!.append(copy)
    copy.showPopover?.()
    const hidden = card.animate?.({ opacity: [0, 0] }, 60_000)
    const end = (): void => {
      hidden?.cancel()
      copy.remove()
      if (flights.get(id)?.end === end) flights.delete(id)
    }
    flights.set(id, { copy, end })
    void copy.offsetHeight
    // To a place that is scrolled out of sight it fades on the way.
    Object.assign(copy.style, { transition: 'transform var(--ui-duration-slow) var(--ui-ease), opacity var(--ui-duration-slow) var(--ui-ease-out)', transform: `translate(${to.box.left}px, ${to.box.top}px)`, opacity: to.seen ? '' : '0' })
    void Promise.allSettled((copy.getAnimations?.() ?? []).map((animation) => animation.finished)).then(end)
  }

  return { resized }
}

/** Scrolls a board sideways: to the start of a column where one has more than half of it, else just so far that the whole column is in sight. */
export function bring(strip: HTMLElement, column: HTMLElement, behavior: ScrollBehavior): void {
  stand(strip)
  const box = strip.getBoundingClientRect()
  const way = getComputedStyle(strip).direction === 'rtl' ? -1 : 1
  const [head, foot] = way > 0 ? ['left', 'right'] as const : ['right', 'left'] as const
  /** So far this side of a column lies behind the same side of the board, the way one reads. */
  const past = (part: Element, side: 'left' | 'right'): number => way * (part.getBoundingClientRect()[side] - box[side])
  const [start, end] = [past(column, head), past(column, foot)]
  let on = column.offsetWidth > box.width / 2 || start < 0 ? start : 0
  // It snaps to the start of a column: the first one that brings the whole of this one into sight.
  if (on === 0 && end > 1) on = [...strip.children].map((part) => past(part, head)).find((other) => other >= end) ?? end
  strip.scrollTo({ left: strip.scrollLeft + way * on, behavior })
}

/** Scrolls the column of a card until the card is in the middle of what is seen of it; not when it is in sight already. */
export function reveal(card: HTMLElement, behavior: ScrollBehavior): void {
  const scroll = card.closest('[data-board-scroll]')
  if (!scroll) return
  const [at, sight] = [card.getBoundingClientRect(), scroll.getBoundingClientRect()]
  if (at.top < sight.top || at.bottom > sight.bottom) scroll.scrollBy({ top: at.top - sight.top - (sight.height - at.height) / 2, behavior })
}

/**
 * Brings a column to rest where it can be read: at the start of a board that shows one at a time, else just
 * wholly into sight. Call it in the moment the card is let go: before the snapping, which would jump back to the
 * column it came from. The board stands there at once and only looks as if it went, so that the copy at the
 * pointer finds its place.
 */
export function restOn(strip: HTMLElement, column: HTMLElement): () => void {
  const from = strip.scrollLeft
  return () => {
    bring(strip, column, 'instant')
    const by = strip.scrollLeft - from
    if (Math.abs(by) < 1) return
    // After the copy has measured its place.
    void Promise.resolve().then(() => {
      const columns = [...strip.children] as HTMLElement[]
      // The snapping would follow the columns on their way.
      strip.style.scrollSnapType = 'none'
      for (const { style } of columns) Object.assign(style, { transition: 'none', transform: `translateX(${by}px)` })
      void strip.offsetHeight
      for (const { style } of columns) Object.assign(style, { transition: 'transform var(--ui-duration-move) var(--ui-ease)', transform: '' })
      void Promise.allSettled(columns.flatMap((one) => (one.getAnimations?.() ?? []).map((animation) => animation.finished))).then(() => {
        for (const { style } of columns) style.transition = ''
        strip.style.scrollSnapType = ''
        // The names above the columns read off which one is in sight.
        strip.dispatchEvent(new Event('scroll'))
      })
    })
  }
}

/** Not twice in the page: neither ids and names nor what others look a card up by. */
function bare(card: HTMLElement): HTMLElement {
  const copy = card.cloneNode(true) as HTMLElement
  for (const element of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'name', 'data-board-card', 'data-drag-item', 'data-drag', 'data-action']) element.removeAttribute(name)
  return copy
}
