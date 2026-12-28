// focus: where the keyboard goes when the element that had it is gone. A deleted row, a removed
// chip, a closed dialog whose opener vanished: without this the focus falls to the page and a
// person with a keyboard starts again at the top.
import { nextTick, onBeforeUpdate, type Ref } from 'vue'

const controls = 'a[href], button:not(:disabled), input:not(:disabled, [type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"]), [contenteditable]:not([contenteditable="false"])'

/** Those that open the keyboard of a touch screen. */
const texts = 'textarea, [contenteditable], input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"], [type="button"], [type="submit"])'

/** What is read out by itself: no place to go on at. */
const said = '[role="status"], [role="alert"], [aria-live]'

/** On the page, drawn, and not in a part that is inert or on its way out. */
function usable(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected || element.matches(':disabled')) return false
  if (element.closest('[inert], dialog:not([open]), dialog[data-closing]')) return false
  return element.checkVisibility?.({ visibilityProperty: true }) ?? true
}

/** The controls inside an element a person can reach, in their order; the element itself counts. */
export function controlsIn(element: Element): HTMLElement[] {
  return [...(element.matches(controls) ? [element] : []), ...element.querySelectorAll(controls)].filter(usable)
}

/** Those that may be handed the focus: nobody asked for the keyboard of a touch screen, so there a text field is passed over. */
const stops = (element: Element, touch: boolean): HTMLElement[] => controlsIn(element).filter((control) => !touch || !control.matches(texts))

/**
 * What gets the focus first in something that opens, a dialog or a panel: the first control that is
 * not the X (`data-modal-close`) and no stop of the Tab key's (the minus of a NumberField), so a field can
 * be typed in and a question starts at its harmless answer. Undefined, and then the box itself takes it, where that control is out of sight, or is a
 * text field on a touch screen, whose keyboard would cover what was just opened.
 */
export function firstStop(box: HTMLElement): HTMLElement | undefined {
  const first = controlsIn(box).find((control) => control !== box && control.tabIndex >= 0 && !control.hasAttribute('data-modal-close'))
  if (!first) return undefined
  const text = first.matches(texts)
  if (text && matchMedia('(pointer: coarse)').matches) return undefined
  const { top, bottom } = first.getBoundingClientRect()
  // Also out of the sight of a box inside it that scrolls, or it would lie behind the foot of the panel.
  for (let at = first.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at)
    if (at !== box && (overflowY === 'visible' || overflowY === '')) continue
    const seen = at.getBoundingClientRect()
    if (top < seen.top || bottom > seen.bottom) return undefined
    if (at === box) break
  }
  return first
}

/** Focuses it; a heading, a box or the main part takes the focus only while it holds it. `still`: the page does not scroll to it. */
export function hold(target: HTMLElement, still = false): void {
  if (!target.matches(controls) && !target.hasAttribute('tabindex')) {
    target.tabIndex = -1
    // Unless it has become a stop of its own meanwhile.
    target.addEventListener('blur', () => { if (target.tabIndex < 0) target.removeAttribute('tabindex') }, { once: true })
  }
  target.focus({ preventScroll: still })
}

/**
 * Where a person goes on: the first control in `element`, else the element itself. Not a text field on
 * a touch screen, whose keyboard nobody asked for. False when the focus stayed where it was.
 */
export function goOnAt(element: Element | null | undefined): boolean {
  if (!(element instanceof HTMLElement) || !usable(element)) return false
  // Not one that the Tab key leaves out, like the minus of a NumberField, unless there is no other.
  const inside = controlsIn(element)
  const control = inside.find((one) => one.tabIndex >= 0) ?? inside[0]
  if (control?.matches(texts) && matchMedia('(pointer: coarse)').matches) return false
  hold(control ?? element, true)
  return document.activeElement === (control ?? element)
}

/** After the focus went back: how long it still follows an element that goes away, in ms. A deleted row often leaves with the push. */
const follows = 5000

/**
 * Call it before the change, with the element that holds the focus (the default). The answer puts
 * the focus back on it; when it is gone, on the same control of the next neighbour (the next row,
 * the next chip), else the one before, else on what stands in their place, else on the page's main
 * part. If the element goes a moment later, the focus moves on then.
 */
export function rememberFocus(from: Element | null = document.activeElement): () => void {
  if (!(from instanceof HTMLElement) || from === document.body) return () => undefined
  const touch = matchMedia('(pointer: coarse)').matches
  // The way up, with the neighbours on every level as they stand now.
  const levels: { parent: Element; neighbours: Element[]; nth: number }[] = []
  for (let node: Element = from; node.parentElement && node !== document.body; node = node.parentElement) {
    const siblings = [...node.parentElement.children]
    const at = siblings.indexOf(node)
    levels.push({ parent: node.parentElement, neighbours: [...siblings.slice(at + 1), ...siblings.slice(0, at).reverse()], nth: Math.max(0, stops(node, touch).indexOf(from)) })
  }

  function next(): HTMLElement | null {
    for (const { parent, neighbours, nth } of levels) {
      for (const near of parent.isConnected ? [...neighbours.filter((neighbour) => neighbour.parentElement === parent), parent] : []) {
        const found = stops(near, touch)
        if (found.length > 0) return found[near === parent ? 0 : Math.min(nth, found.length - 1)]!
      }
      // No further than the main part, also when that is gone: then the page is another one, and its first link is "Skip to content".
      if (parent.matches('main, [role="main"]')) break
    }
    return document.querySelector<HTMLElement>('main, [role="main"], h1')
  }

  /** It stands somewhere sensible already: the person moved on, or a second modal closed in the same moment. */
  function settled(): boolean {
    const focused = document.activeElement
    return focused !== null && focused !== from && !focused.matches('body, dialog') && usable(focused)
  }

  function move(): void {
    const target = settled() ? null : next()
    // Under a finger the page stays where it is.
    if (target) hold(target, touch)
  }

  return () => {
    // In a dialog on its way out: that one gives the focus back itself.
    if (settled() || from.closest('dialog[data-closing]')) return
    if (!usable(from)) return move()
    from.focus({ preventScroll: true })
    // A box takes no focus: that had something in it which is gone.
    if (document.activeElement === from) follow(from, move)
    else move()
  }
}

/**
 * For a piece that takes one of its own controls away, like Retry when the numbers have come: while the
 * piece stands, the focus stays in it. `to` is what takes it, and without an answer the piece itself,
 * from where Tab goes on with what is in it. Call it in `setup`.
 */
export function useKeptFocus(piece: Readonly<Ref<HTMLElement | null>>, to?: () => HTMLElement | null | undefined): void {
  onBeforeUpdate(() => {
    const held = document.activeElement
    if (!held || held === piece.value || !piece.value?.contains(held)) return
    void nextTick(() => {
      // Also hidden or turned off: some browsers leave the focus on it, where no key does anything.
      if (usable(held) || !piece.value || ![held, document.body].includes(document.activeElement as HTMLElement)) return
      const next = to?.()
      hold(next && usable(next) ? next : piece.value)
    })
  })
}

/**
 * For a part that takes itself off the page: call it with the part before it goes. When the focus is in
 * it, the answer hands it to what stands in its place now (the rows that are back), else to what follows: to the
 * first control there, and where there is none, to the rows themselves, or to the box around a placeholder that has
 * no words yet. Never further on to a control of something else, where the next Enter would do what nobody meant. On
 * a touch screen it passes over text fields, whose keyboard would open over the page, and the page stays where it is.
 */
export function handFocusOn(part: Element | null | undefined): (() => void) | undefined {
  if (!part?.contains(document.activeElement)) return undefined
  const touch = matchMedia('(pointer: coarse)').matches
  const { parentElement: parent, previousElementSibling: before, nextElementSibling: after } = part
  const back = rememberFocus(part)
  return () => {
    const held = document.activeElement
    if (held !== document.body && !part.contains(held)) return back()
    // Until what followed it comes, it is what stands in its place.
    let instead = true
    for (let next = before?.isConnected ? before.nextElementSibling : parent?.firstElementChild; next; next = next.nextElementSibling) {
      instead &&= next !== after
      if (next === part || !usable(next)) continue
      const target = stops(next, touch)[0] ?? (next.matches(said) || !next.textContent?.trim() ? undefined : next)
      if (target) return hold(target, touch)
      if (instead && !next.matches(said) && parent) return hold(parent, true)
    }
    back()
  }
}

/** Moves on when `element` leaves while it still holds the focus. Ends with the next focus elsewhere, and where the whole page has gone: the next one says itself where one begins. */
function follow(element: HTMLElement, move: () => void): void {
  const { pathname } = location
  const watcher = new MutationObserver(() => {
    if (usable(element)) return
    end()
    if (location.pathname === pathname) move()
  })
  const leave = (event: Event): void => {
    if (event.target !== element) end()
  }
  const timer = setTimeout(end, follows)
  function end(): void {
    clearTimeout(timer)
    watcher.disconnect()
    document.removeEventListener('focusin', leave)
    document.removeEventListener('pointerdown', leave)
  }
  watcher.observe(document.body, { childList: true, subtree: true, attributeFilter: ['disabled', 'hidden', 'inert'] })
  document.addEventListener('focusin', leave)
  document.addEventListener('pointerdown', leave)
}
