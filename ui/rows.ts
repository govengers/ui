// rows: what a list does when its rows change. The reader keeps the place: what is being read stays where
// it is on the screen, also when something came or went above it. The other rows slide to their new
// places, one that is gone fades where it stood, a new one comes in, and one that changes its group
// travels there. Every row is looked at, only what can be seen is moved.
import { onScopeDispose, ref, watch, type ObjectDirective, type Ref } from 'vue'
import { tempoOf } from './tempo'

export interface RowsOptions {
  /** The rows in their order, the heads of groups among them. Each has its id in `data-row`. */
  ids: () => readonly string[]
  /**
   * What it is a list of: the tab, the search, the order. With another value it is another list, which is
   * simply there, from its top. Without this its rows say so: it is another one when fewer than half stayed.
   */
  of?: (() => unknown) | undefined
  /** The rows in a folded group: not there, and still of this list, however many they are. */
  folded?: (() => readonly string[]) | undefined
}

interface Place {
  element: HTMLElement
  /** Where it is seen at this moment, also on its way. */
  seen: DOMRect
  /** Where it stands once it has arrived. */
  top: number
  /** Of a row that goes and is a grid: where its cells were. */
  cells?: DOMRect[]
}

/** The box that scrolls an element up and down; the page when there is none. */
export function scrollerOf(element: Element): HTMLElement {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(box).overflowY)) return box
  }
  return (document.scrollingElement ?? document.documentElement) as HTMLElement
}

/** The part of the screen a scroller shows, in px of the window. */
export function viewOf(scroller: HTMLElement): { top: number; bottom: number } {
  if (scroller === (document.scrollingElement ?? document.documentElement)) return { top: 0, bottom: window.innerHeight }
  const { top, bottom } = scroller.getBoundingClientRect()
  return { top, bottom }
}

/**
 * Scrolls the box around a row until the row is seen whole, clear of what sticks there (its `scroll-margin`).
 * The page stays where it is: a list that marks another row by itself must not pull it away. `glide` where
 * the person follows it with the eye, never for a key.
 */
export function reveal(row: HTMLElement, glide = false): void {
  const scroller = scrollerOf(row)
  if (scroller === (document.scrollingElement ?? document.documentElement)) return
  const { top, bottom } = viewOf(scroller)
  const box = row.getBoundingClientRect()
  const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(row)
  const over = top + (parseFloat(scrollMarginTop) || 0) - box.top
  const under = box.bottom + (parseFloat(scrollMarginBottom) || 0) - bottom
  const by = over > 0 ? -over : under > 0 ? Math.min(under, -over) : 0
  if (by === 0) return
  if (glide && Number(getComputedStyle(row).getPropertyValue('--ui-motion')) > 0) scroller.scrollBy({ top: by, behavior: 'smooth' })
  else scroller.scrollTop += by
}

/**
 * "Retry" stands where the rows would, and goes while they are read once more, and so does "Clear the search": whoever pressed it goes on in the
 * rows, or at the button again when it failed again, as long as they stayed. `none`: what stands there without rows.
 */
export function useGoOn(none: Readonly<Ref<HTMLElement | null>>, what: { states: () => readonly unknown[]; rows: () => boolean; go: () => void }): void {
  let waits = false
  watch(what.states, () => { waits ||= none.value?.contains(document.activeElement) ?? false }, { flush: 'pre' })
  watch(what.states, () => {
    if (!waits) return
    if (document.activeElement !== document.body) waits = none.value?.contains(document.activeElement) ?? false
    else if (what.rows()) {
      waits = false
      what.go()
    } else none.value?.querySelector<HTMLElement>('button')?.focus()
  }, { flush: 'post' })
}

/**
 * A list is one stop of Tab: the controls in a row are in its way only while `on`, in the row Tab goes to.
 * What they were given as `tabindex` comes back then. Call it when the row was mounted and updated.
 */
export function park(row: HTMLElement | null | undefined, on: boolean): void {
  for (const control of row?.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]') ?? []) {
    const parked = control.dataset['parked']
    if (on && parked !== undefined) {
      delete control.dataset['parked']
      if (parked) control.setAttribute('tabindex', parked)
      else control.removeAttribute('tabindex')
    } else if (!on && parked === undefined && control.tabIndex >= 0) {
      control.dataset['parked'] = control.getAttribute('tabindex') ?? ''
      control.tabIndex = -1
    }
  }
}

/** How long a held key rests on a row before the page hears of it, in ms. */
const pause = 150

/**
 * The marked row of a list. While a key is held the mark goes with every row, and the page, which may ask a server for each,
 * hears of the one where it comes to rest. As soon as the key is let go, or another one or a pointer is pressed, it hears at
 * once: nobody does something to a row that is not the marked one. `foreign`: the page marked another one itself.
 */
export function useMark(current: Ref<string | null | undefined>, foreign?: (id: string | null | undefined) => void): { marked: Ref<string | null | undefined>; mark: (id: string | null, held?: boolean) => void } {
  const marked = ref(current.value)
  let rests: ReturnType<typeof setTimeout> | undefined
  /** What the page heard last: that it comes back from there is no news, the mark may be further by then. */
  let said = current.value
  const tell = (id: string | null | undefined): void => {
    said = id
    current.value = id
  }
  const forget = (): void => {
    clearTimeout(rests)
    rests = undefined
    for (const [type, listener] of ends) window.removeEventListener(type, listener, true)
  }
  const settle = (): void => {
    if (rests === undefined) return
    forget()
    tell(marked.value)
  }
  const ends: [string, (event: Event) => void][] = [['keyup', settle], ['pointerdown', settle], ['keydown', (event) => { if (!(event as KeyboardEvent).repeat) settle() }]]
  watch(current, (now) => {
    const echo = rests !== undefined && now === said
    said = now
    if (now === marked.value || echo) return
    forget()
    marked.value = now
    foreign?.(now)
  })
  onScopeDispose(forget)
  function mark(id: string | null, held = false): void {
    forget()
    marked.value = id
    if (!held) return tell(id)
    rests = setTimeout(settle, pause)
    for (const [type, listener] of ends) window.addEventListener(type, listener, true)
  }
  return { marked, mark }
}

/** Whether a new list follows from the one before it: at least half of the longer one is in both. */
export function follows(before: readonly string[], now: readonly string[]): boolean {
  if (before.length === 0 || now.length === 0) return false
  const known = new Set(before)
  return now.filter((id) => known.has(id)).length * 2 >= Math.max(before.length, now.length)
}

/** Those that jumped over others, not those that only made room: they are drawn above the rest. */
export function travellers(before: readonly string[], now: readonly string[]): Set<string> {
  const [here, there] = [new Set(now), new Set(before)]
  const at = new Map(before.filter((id) => here.has(id)).map((id, index) => [id, index]))
  const far = now.filter((id) => there.has(id)).map((id, index) => [id, Math.abs(at.get(id)! - index)] as const)
  const most = Math.max(0, ...far.map(([, by]) => by))
  return new Set(most === 0 ? [] : far.flatMap(([id, by]) => (by === most ? [id] : [])))
}

/**
 * Keeps the rows in `root` in motion and the reader in place. The root is `position: relative`; the
 * movement is `ui-list` of ui/motion.css. A row that travels has `data-travels` and needs a ground.
 */
export function useRows(root: Readonly<Ref<HTMLElement | null>>, { ids, of = () => undefined, folded = () => [] }: RowsOptions): void {
  let before: { ids: readonly string[]; all: readonly string[]; of: unknown; places: Map<string, Place>; above: boolean; room: () => void } | undefined
  const going = new Set<HTMLElement>()
  let run = 0

  const rows = (): HTMLElement[] => [...root.value?.querySelectorAll<HTMLElement>('[data-row]') ?? []]

  /** The rows on the screen, and as many above and below it. */
  function places(scroller: HTMLElement): Map<string, Place> {
    const { top, bottom } = viewOf(scroller)
    const near = bottom - top
    return new Map(rows().flatMap((element) => {
      const seen = element.getBoundingClientRect()
      if (seen.height === 0 || seen.bottom < top - near || seen.top > bottom + near) return []
      // matrix(1, 0, 0, 1, x, y): how far it still has to go.
      const way = element.classList.contains('ui-list-move') ? Number(/([-\d.]+)\)$/.exec(getComputedStyle(element).transform)?.[1] ?? 0) : 0
      return [[element.dataset['row']!, { element, seen, top: seen.top - way }] as const]
    }))
  }

  const text = (): string => ids().join('\n')
  const every = (): readonly string[] => [...ids(), ...folded()]
  let had: readonly string[] = [...ids()]
  let all = every()
  let was: unknown = of()

  // Before the page is drawn anew, and after.
  watch([text, of], () => {
    const box = root.value
    if (box) {
      const scroller = scrollerOf(box)
      before = { ids: had, all, of: was, places: places(scroller), above: scroller.scrollTop > 0, room: roomOf(box) }
      // The columns of such a row are those of the list, and out of the list it has none.
      const next = new Set(ids())
      for (const [id, place] of before.places) if (!next.has(id) && getComputedStyle(place.element).display === 'grid') place.cells = [...place.element.children].map((cell) => cell.getBoundingClientRect())
    }
    had = [...ids()]
    all = every()
    was = of()
  }, { flush: 'pre' })
  watch([text, of], () => {
    if (before && root.value) change(before, root.value)
    before = undefined
  }, { flush: 'post' })
  onScopeDispose(() => { for (const ghost of going) ghost.remove() })

  function change(old: NonNullable<typeof before>, box: HTMLElement): void {
    const scroller = scrollerOf(box)
    for (const element of rows()) rest(element)
    const [here, there] = [new Set(had), new Set(old.ids)]
    // Many more rows under all the old ones are still that list, though it follows from it by less than half.
    const still = new Set(all)
    const stayed = old.all.filter((id) => still.has(id)).length
    if (!Object.is(old.of, was) || (was === undefined && stayed * 2 < old.all.length)) return toTop(box, scroller)
    // What was read stays under the eye: the row with the focus, else the first one that is seen whole.
    const { top, bottom } = viewOf(scroller)
    if (old.above) {
      const kept = [...old.places].filter(([id, { top: at, seen }]) => here.has(id) && at >= top && at + seen.height <= bottom).map(([, place]) => place)
      const read = kept.find(({ element }) => element.contains(document.activeElement)) ?? kept.find(({ element }) => !element.matches('[data-row-head]'))
      const now = read && elementOf(read.element.dataset['row']!)
      if (now) scroller.scrollTop += Math.round(now.getBoundingClientRect().top - read.top)
    }
    if (was === undefined && !follows(old.all, all)) return

    // Read all, then write all: one layout, however many rows.
    const now = places(scroller)
    const jumped = travellers(old.ids, had)
    const slides: { element: HTMLElement; from: DOMRect; x: number; y: number }[] = []
    const came: { element: HTMLElement; seen: DOMRect }[] = []
    for (const [id, { element, seen }] of now) {
      const from = old.places.get(id)?.seen
      if (from) {
        const [x, y] = [from.left - seen.left, from.top - seen.top]
        if (Math.abs(x) > 1 || Math.abs(y) > 1) slides.push({ element, from, x, y })
      } else if (!there.has(id)) came.push({ element, seen })
    }
    const frame = box.getBoundingClientRect()
    const gone = [...old.places].filter(([id, { seen }]) => !here.has(id) && seen.bottom > top && seen.top < bottom)

    for (const [, place] of gone) box.append(ghostOf(place, frame))
    for (const { element, x, y } of slides) {
      element.style.transform = `translate(${x}px, ${y}px)`
      if (jumped.has(element.dataset['row']!)) element.dataset['travels'] = ''
    }
    // Without the time of the way in: it stands there already, and would only begin to fade out.
    for (const { element, seen } of came) {
      element.classList.add('ui-list-enter-from')
      // Another one is still on its way out of this place: two texts would lie over each other.
      if (slides.some(({ from }) => from.top < seen.bottom && from.bottom > seen.top && from.left < seen.right && from.right > seen.left)) element.dataset['follows'] = ''
    }
    void box.offsetHeight
    for (const { element } of slides) {
      element.classList.add('ui-list-move')
      element.style.transform = ''
    }
    for (const { element } of came) element.classList.replace('ui-list-enter-from', 'ui-list-enter-active')
    for (const ghost of going) ghost.classList.add('ui-list-leave-to')
    old.room()
    const mine = ++run
    const moving = [...came, ...slides].map(({ element }) => element)
    void ended(moving).then(() => { if (mine === run) moving.forEach(rest) })
    for (const ghost of going) {
      void ended([ghost]).then(() => {
        ghost.remove()
        going.delete(ghost)
      })
    }
  }

  const elementOf = (id: string): HTMLElement | null => root.value?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`) ?? null

  /** Another list begins at its beginning, however far down the one before was read. */
  function toTop(box: HTMLElement, scroller: HTMLElement): void {
    const over = viewOf(scroller).top - box.getBoundingClientRect().top
    if (over > 0) scroller.scrollTop -= over
  }

  /** A picture of the row that is gone, where it stood; nothing can be pressed or read in it. */
  function ghostOf({ element: row, seen, cells }: Place, frame: DOMRect): HTMLElement {
    const ghost = row.cloneNode(true) as HTMLElement
    for (const element of [ghost, ...ghost.querySelectorAll('*')]) for (const name of ['id', 'name', 'data-row', 'data-action', 'aria-current', 'data-drag', 'data-drag-item', 'data-pulled']) element.removeAttribute(name)
    ghost.inert = true
    ghost.setAttribute('aria-hidden', 'true')
    ghost.classList.add('ui-list-leave-active')
    // Here and not only by the class: the rule of a row says `position: relative`, and wins.
    stand(ghost, seen, frame)
    for (const [index, cell] of [...ghost.children].entries()) if (cells?.[index]?.width) stand(cell as HTMLElement, cells[index], seen)
    going.add(ghost)
    return ghost
  }
}

const rooms = new WeakMap<HTMLElement, Animation>()
/**
 * What stands under a list goes with its rows: from how high the list was it goes to how high it is, in the time they take. Otherwise the
 * next heading would lie under rows that are still on their way up. Call it before the rows change, and what it gives when they have,
 * in the same frame.
 */
export function roomOf(box: HTMLElement): () => void {
  const from = box.getBoundingClientRect().height
  return () => {
    rooms.get(box)?.cancel()
    const to = box.getBoundingClientRect().height
    const tempo = Math.abs(to - from) > 1 ? tempoOf(box) : undefined
    if (!tempo) return
    // At the foot of a page or a pane it grows at once: nobody could be scrolled as far down as what is read there.
    const { scrollHeight, clientHeight, scrollTop } = scrollerOf(box)
    if (scrollTop > 0 && to - from > scrollHeight - clientHeight - scrollTop) return
    rooms.set(box, box.animate([{ height: `${from}px`, overflowY: 'clip' }, { height: `${to}px`, overflowY: 'clip' }], tempo))
  }
}

const stood = new WeakMap<HTMLElement, { at: DOMRect; room: () => void }>()
/**
 * `v-within` on a `<TransitionGroup name="ui-list">`: its rows slide only to another place in the list, and what stands under it goes with
 * them. Vue compares where they are in the window, so when the page got shorter at its foot all of them would slide, though nothing in the
 * list has changed. `v-within="false"` while its rows do not slide.
 */
export const vWithin: ObjectDirective<HTMLElement, boolean | undefined> = {
  beforeUpdate: (list) => { stood.set(list, { at: list.getBoundingClientRect(), room: roomOf(list) }) },
  updated: (list, { value }) => {
    if (value === false) return
    const { at: was, room } = stood.get(list)!
    const now = list.getBoundingClientRect()
    // Vue measures the rows right after this, and before anything is drawn: so long the list stands where it stood.
    if (was.left !== now.left || was.top !== now.top) list.style.transform = `translate(${was.left - now.left}px, ${was.top - now.top}px)`
    void Promise.resolve().then(() => {
      list.style.transform = ''
      room()
    })
  },
}

/** Out of the flow, and still where it was. */
function stand(element: HTMLElement, { left, top, width, height }: DOMRect, frame: DOMRect): void {
  Object.assign(element.style, { position: 'absolute', left: `${left - frame.left}px`, top: `${top - frame.top}px`, width: `${width}px`, height: `${height}px`, margin: '0', transform: '' })
}

const ended = (elements: readonly HTMLElement[]): Promise<unknown> => Promise.allSettled(elements.flatMap((element) => (element.getAnimations?.() ?? []).map((animation) => animation.finished)))

function rest(row: HTMLElement): void {
  row.classList.remove('ui-list-move', 'ui-list-enter-active', 'ui-list-enter-from')
  delete row.dataset['travels']
  delete row.dataset['follows']
  if (row.style.transform) row.style.transform = ''
}
