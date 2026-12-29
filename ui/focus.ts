// focus: where the keyboard goes when the element that had it is gone. A deleted row, a removed
// chip, a closed dialog whose opener vanished: without this the focus falls to the page and a
// person with a keyboard starts again at the top.
import { nextTick, onBeforeUnmount, onBeforeUpdate, type Ref } from 'vue'

const controls = 'a[href], button:not(:disabled), input:not(:disabled, [type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"]), [contenteditable]:not([contenteditable="false"])'

/** Those that open the keyboard of a touch screen. */
const texts = 'textarea, [contenteditable], input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"], [type="button"], [type="submit"])'

/** A dialog that closes, or has closed: it gives the focus back itself, to where it was opened from. */
const closing = 'dialog:not([open]), dialog[data-closing]'

/** What is read out by itself: no place to go on at. */
const said = '[role="status"], [role="alert"], [aria-live]'

/** Takes the focus: a control, or something that was given a tabindex. A link that lost its address does not. */
const takesFocus = (element: Element): boolean => element.matches(`${controls}, [tabindex]`)

/** On the page, drawn, and not in a part that is inert or on its way out. */
function drawn(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected || element.matches(':disabled')) return false
  if (element.closest(`[inert], ${closing}`)) return false
  return element.checkVisibility?.({ visibilityProperty: true }) ?? true
}

/** And not kept from a screen reader, which would say nothing there. */
const usable = (element: Element): element is HTMLElement => drawn(element) && !element.closest('[aria-hidden="true"]')

/** The controls inside an element a person can reach, in the order of the page; the element itself counts. Also those the Tab key leaves out: for that one ask for `tabIndex >= 0`. */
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
  const { top, bottom, left, right } = first.getBoundingClientRect()
  // Also out of the sight of a box inside it that scrolls, or it would lie behind the foot of the panel.
  for (let at = first.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at)
    if (at !== box && (overflowY === 'visible' || overflowY === '')) continue
    const seen = at.getBoundingClientRect()
    if (top < seen.top || bottom > seen.bottom || right < seen.left || left > seen.right) return undefined
    if (at === box) break
  }
  return first
}

/** It stands in a bar that stays at an edge, and is in sight there. The browser scrolls to where the bar would stand if it did not stay. */
function staysInSight(target: HTMLElement): boolean {
  const { top, bottom } = target.getBoundingClientRect()
  let stays = false
  for (let at: Element | null = target; at; at = at.parentElement) {
    const { position, overflowY } = getComputedStyle(at)
    const seen = at === document.documentElement ? { top: 0, bottom: at.clientHeight } : /auto|scroll/.test(overflowY) ? at.getBoundingClientRect() : undefined
    if (seen && (top < seen.top || bottom > seen.bottom)) return false
    stays ||= position === 'sticky'
  }
  return stays
}

/** Focuses it; a heading, a box or the main part takes the focus only while it holds it. `still`: the page does not scroll to it. */
export function hold(target: HTMLElement, still = staysInSight(target)): void {
  if (!target.matches(controls) && !target.hasAttribute('tabindex')) {
    target.tabIndex = -1
    // Unless it has become a stop of its own meanwhile.
    const loose = (): void => { if (target.tabIndex < 0) target.removeAttribute('tabindex') }
    target.addEventListener('blur', loose, { once: true })
    target.focus({ preventScroll: still })
    if (document.activeElement === target) return
    // Hidden or inert: it never had it.
    target.removeEventListener('blur', loose)
    loose()
  } else target.focus({ preventScroll: still })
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

/** Opens what an element is folded away in, or it could not take the focus: every closed `details` around it. */
export function unfold(element: Element): void {
  for (let fold = element.closest<HTMLDetailsElement>('details:not([open])'); fold; fold = fold.closest<HTMLDetailsElement>('details:not([open])')) fold.open = true
  // As the browser says it before it shows what it found: a Disclosure on its way shut turns round.
  element.dispatchEvent(new Event('beforematch', { bubbles: true }))
}

let ended = (): void => undefined
/**
 * Call it when a press opens or closes something and the focus moves with it. A key that is still held
 * would press what has the focus now, again and again: its repeats end here, until it comes up or another
 * key goes down.
 */
export function endRepeats(): void {
  ended()
  const guard = (event: KeyboardEvent): void => {
    if (event.type === 'keyup' || !event.repeat) return ended()
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  window.addEventListener('keydown', guard, true)
  window.addEventListener('keyup', guard, true)
  ended = () => {
    window.removeEventListener('keydown', guard, true)
    window.removeEventListener('keyup', guard, true)
    ended = () => undefined
  }
}

/**
 * For an answer that takes a while and then wants the focus, a refusal for its field: call it when the wait
 * begins. The answer says whether the person is still there: the focus is where it was, or lost, and nothing
 * was typed since. Whoever has gone on is not pulled away in the middle of a word.
 */
export function stillWaiting(): () => boolean {
  const from = document.activeElement
  let typed = false
  const type = (): void => void (typed = true)
  document.addEventListener('input', type, true)
  return () => {
    document.removeEventListener('input', type, true)
    // Also where the focus is on nothing now: a press beside the field that was written in took it there.
    if (typed) return false
    const at = document.activeElement
    if (!at || at === document.body || at === from || !from) return true
    // What had it is gone, the question of a dialog: then it was moved and nobody went. One that is only off
    // while the call runs is still there: from that one somebody has gone on.
    return !from.isConnected || (!usable(from) && !from.matches(':disabled'))
  }
}

/** After the focus went back: how long it still follows an element that goes away, in ms. A deleted row often leaves with the push. */
const follows = 5000

/**
 * Call it before the change, with the element that holds the focus (the default). The answer puts
 * the focus back on it; when it is gone, on what came into its place (an empty list), else on the same
 * control of the next neighbour (the next row, the next chip), else the one before, else on what holds
 * them, else on the page's main part. The same control is the one with the same `data-action`, else the
 * one in the same position. If the element goes a moment later, the focus moves on then.
 * The card of a Spotlight takes the focus along to its next target by itself: beside it stands the whole application, whose
 * first control is the link that skips it.
 */
export function rememberFocus(from: Element | null = document.activeElement): () => void {
  if (!(from instanceof HTMLElement) || from === document.body || from.closest('.ui-spotlight')) return () => undefined
  const touch = matchMedia('(pointer: coarse)').matches
  // The way up, with the neighbours on every level as they stand now.
  const levels: { parent: Element; siblings: Element[]; at: number; nth: number }[] = []
  for (let node: Element = from; node.parentElement && node !== document.body; node = node.parentElement) {
    const siblings = [...node.parentElement.children]
    levels.push({ parent: node.parentElement, siblings, at: siblings.indexOf(node), nth: Math.max(0, stops(node, touch).indexOf(from)) })
    if (node.parentElement.matches('main, [role="main"]')) break
  }
  const { action } = from.dataset

  function next(): HTMLElement | null {
    for (const { parent, siblings, at, nth } of levels) {
      if (!parent.isConnected) continue
      const still = (sibling: Element): boolean => sibling.parentElement === parent
      const [after, before] = [siblings.slice(at + 1).filter(still), siblings.slice(0, at).reverse().filter(still)]
      const instead: Element[] = []
      // The old one can still stand there, hidden or on its way out.
      for (let there = before[0] ? before[0].nextElementSibling : parent.firstElementChild; there && !after.includes(there); there = there.nextElementSibling) if (!siblings.includes(there)) instead.push(there)
      for (const near of [...instead, ...after, ...before, parent]) {
        const found = stops(near, touch)
        if (found.length === 0) continue
        // Only something of the same kind has the same controls: not the box that says that nothing is left.
        const alike = near !== parent && near.tagName === siblings[at]!.tagName
        return (alike && ((action !== undefined && found.find((control) => control.dataset['action'] === action)) || found[Math.min(nth, found.length - 1)])) || found[0]!
      }
    }
    return ['main, [role="main"]', 'h1'].flatMap((where) => [...document.querySelectorAll(where)]).find(usable) ?? null
  }

  /** It stands somewhere sensible already: the person moved on, or a second modal closed in the same moment. */
  function settled(): boolean {
    const focused = document.activeElement
    return focused !== null && focused !== from && !focused.matches('body, dialog') && usable(focused)
  }

  function move(): void {
    const target = settled() ? null : next()
    // Under a finger the page stays where it is.
    if (target) hold(target, touch || undefined)
  }

  return () => {
    if (settled() || from.closest(closing)) return
    if (!usable(from)) return move()
    from.focus({ preventScroll: true })
    if (document.activeElement === from) follow(from, move)
    // A box takes no focus: that had something in it which is gone. Nor does a link that lost its address.
    else move()
  }
}

/**
 * For a piece that takes one of its own controls away or shuts it, like Retry when the numbers have come: while the
 * piece stands, the focus stays in it. `to` is what takes it, and without an answer the piece itself,
 * from where Tab goes on with what is in it. Call it in the `setup` of the component that draws the control:
 * it looks when that one renders, not when a component inside it does.
 */
export function useKeptFocus(piece: Readonly<Ref<HTMLElement | null>>, to?: () => HTMLElement | null | undefined): void {
  onBeforeUpdate(() => {
    const held = document.activeElement
    if (!held || held === piece.value || !piece.value?.contains(held)) return
    void nextTick(() => {
      // Also hidden or turned off: some browsers leave the focus on it, where no key does anything.
      if ((usable(held) && takesFocus(held)) || !piece.value || ![held, document.body].includes(document.activeElement as HTMLElement)) return
      const next = to?.()
      hold(next && usable(next) ? next : piece.value)
    })
  })
}

/**
 * For a piece whose panel can hold the focus: when a live update takes the row it stands in, `back`, the answer of
 * `rememberFocus`, says where it goes on. Not when the whole page goes: the next one says itself where one begins.
 * Call it in `setup`.
 */
export function useFocusHandedOn(piece: Readonly<Ref<HTMLElement | null>>, back: () => void): void {
  const { pathname } = location
  onBeforeUnmount(() => {
    if (piece.value?.contains(document.activeElement) && location.pathname === pathname) void nextTick(back)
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
      if (next === part || !drawn(next)) continue
      const target = stops(next, touch)[0] ?? (!usable(next) || next.matches(said) || !next.textContent?.trim() ? undefined : next)
      if (target) return hold(target, touch || undefined)
      if (instead && !next.matches(said) && parent) return hold(parent, true)
    }
    back()
  }
}

/** Moves on when `element` leaves while it still holds the focus. Ends with the next focus elsewhere, and where the whole page has gone: the next one says itself where one begins. */
function follow(element: HTMLElement, move: () => void): void {
  const { pathname } = location
  const watcher = new MutationObserver(() => {
    if (usable(element) && takesFocus(element)) return
    end()
    if (location.pathname === pathname && !element.closest(closing)) move()
  })
  const leave = (event: Event): void => {
    // The icon in it is still the same button.
    if (!element.contains(event.target as Node)) end()
  }
  const timer = setTimeout(end, follows)
  function end(): void {
    clearTimeout(timer)
    watcher.disconnect()
    document.removeEventListener('focusin', leave)
    document.removeEventListener('pointerdown', leave)
  }
  watcher.observe(document.body, { childList: true, subtree: true })
  // Hidden or turned off, itself or what it stands in.
  for (let at: Element | null = element; at && at !== document.body; at = at.parentElement) watcher.observe(at, { attributeFilter: ['disabled', 'hidden', 'inert', 'aria-hidden', 'open', 'data-closing', 'style', 'class', 'href', 'tabindex'] })
  document.addEventListener('focusin', leave)
  document.addEventListener('pointerdown', leave)
}
