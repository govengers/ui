// place: puts an anchored panel next to its anchor and keeps it there (D51). Popover, Tooltip,
// Combobox and every other panel share it, so a fix lands once. Inline style straight on the
// element: placing every frame must not re-render the component.

/** A place without an element: the pointer of a context menu, the caret of a mention list. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
  /** The element it is in: when that is out of sight or gone, so is the place. */
  within?: Element | undefined
}

export interface PlaceOptions {
  /** auto: below if it fits, above if only that fits, else the roomier side. end, start: beside the anchor. */
  placement?: 'auto' | 'bottom' | 'top' | 'end' | 'start' | undefined
  /** What lines up with the anchor: the edges at the start or the end, or the middles. */
  align?: 'start' | 'center' | 'end' | undefined
  /** The panel is at least as wide as the anchor. */
  matchWidth?: boolean | undefined
  /** Px between anchor and panel. */
  gap?: number | undefined
  /**
   * The height the side is chosen by, instead of the panel's own: for a panel whose content changes
   * while it is open, so it does not jump from one side to the other (Combobox).
   */
  height?: number | undefined
  /** auto: it may lie over its anchor where neither side has room to work in it. Not for a list under a field somebody types in. */
  cover?: boolean | undefined
  /** It is read as a whole, as a calendar is: where it fits on neither side it lies over its anchor instead of being scrolled. */
  whole?: boolean | undefined
}

/** Px a panel keeps free at every side of the screen. */
export const screenEdge = 8

/** A panel that does not fit wants at least this much room to scroll in, in rem: with large text a side is too small sooner. */
const least = 16

/** Where a panel went, and the room it had there. */
interface Went { side: 'bottom' | 'top' | 'end' | 'start' | 'over'; room: number; needs: number }

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

/** A `display: contents` element (the root of Popover or Tooltip) has no box: take the first element inside it that has one. */
export function boxed(element: Element): Element {
  while (getComputedStyle(element).display === 'contents') {
    const inside = [...element.children].find((child) => getComputedStyle(child).display !== 'none')
    if (!inside) break
    element = inside
  }
  return element
}

/**
 * The part of the viewport a panel may take, from its top: the visual viewport ends above an
 * on-screen keyboard that lies over the page, where the layout viewport goes on under it. Zoomed
 * in, the visual viewport is a detail of the page that moves with every pan: the whole counts.
 */
function vertical(): { top: number; bottom: number } {
  const { clientHeight } = document.documentElement
  const view = window.visualViewport
  if (!view || Math.abs(view.scale - 1) > 0.01) return { top: 0, bottom: clientHeight }
  return { top: view.offsetTop, bottom: Math.min(clientHeight, view.offsetTop + view.height) }
}

/** Where a length starts that lines up with `[from, from + size]`; `backwards`: start is the far edge. */
function line(from: number, size: number, length: number, align: 'start' | 'center' | 'end', backwards: boolean): number {
  if (align === 'center') return from + (size - length) / 2
  return (align === 'end') === backwards ? from : from + size - length
}

/**
 * Places `panel` (position: fixed, in the top layer) next to `anchor`. Sets top, left, max-height
 * and, with matchWidth, min-width; `data-placement` and `data-align` say where it went, and
 * `--ui-origin-x`, `--ui-origin-y` are the point of the panel nearest the anchor, for the
 * `transform-origin` of a panel that grows out of its trigger.
 */
export function place(anchor: Element | Box, panel: HTMLElement, options: PlaceOptions = {}): void {
  // Held back by the last time, it would be measured too low, and lie over its anchor once it has more room.
  panel.style.maxHeight = ''
  lay(anchor, panel, options)
}

function lay(anchor: Element | Box, panel: HTMLElement, options: PlaceOptions, before?: Went): Went {
  const { placement = 'auto', align = 'start', matchWidth = false, gap = 4 } = options
  const target = anchor instanceof Element ? boxed(anchor) : null
  const box = target ? target.getBoundingClientRect() : anchor as Box
  const rtl = getComputedStyle(target ?? (anchor as Box).within ?? document.documentElement).direction === 'rtl'
  const { style } = panel
  const screen = document.documentElement.clientWidth
  set(style, 'min-width', matchWidth ? `${Math.min(box.width, screen - 2 * screenEdge)}px` : '')
  // Not getBoundingClientRect: a panel is scaled while it opens, and its rect with it.
  const { offsetWidth: width, offsetHeight: height } = panel
  const { top: roof, bottom: floor } = vertical()
  const right = box.left + box.width
  const bottom = box.top + box.height
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  let side: Went['side']
  let left: number
  let top: number
  const tallest = Math.max(0, floor - roof - 2 * screenEdge)
  let room = tallest
  const needs = options.height ?? height

  // Beside the anchor: where only the other side has room there, and where neither has below or above
  // it, so that it never covers its own anchor.
  const beside = placement === 'end' || placement === 'start'
  const at = { right: right + gap, left: box.left - gap - width }
  const ways = (placement === 'end') === rtl ? ['left', 'right'] as const : ['right', 'left'] as const
  const went = beside ? ways.find((way) => (way === 'left' ? at.left >= screenEdge : at.right + width <= screen - screenEdge)) : undefined
  if (went) {
    side = (went === 'right') === rtl ? 'start' : 'end'
    left = at[went]
    top = line(box.top, box.height, height, align, false)
  } else {
    // An anchor out of the screen gives no more than the screen.
    const below = clamp(floor - bottom - gap - screenEdge, 0, tallest)
    const above = clamp(box.top - roof - gap - screenEdge, 0, tallest)
    const rooms = { bottom: below, top: above, over: room }
    const choose = (): keyof typeof rooms => {
      // A side that is asked for is kept while the panel fits there or can be worked in.
      if (placement !== 'auto' && !beside && (needs <= rooms[placement] || rooms[placement] >= least * rem)) return placement
      // The side it once took, also when the content got shorter or longer: a panel that changes sides
      // under the pointer takes away what one was about to press. Over its anchor only until the screen
      // changes: the keyboard went, and there is room beside it again.
      const was = before && before.side in rooms && (before.side !== 'over' || before.room === tallest) ? before.side as keyof typeof rooms : undefined
      if (was && (needs <= rooms[was] || (!options.whole && rooms[was] >= Math.max(before!.room - 1, least * rem)))) return was
      if (needs <= below) return 'bottom'
      if (needs <= above) return 'top'
      if (options.whole || (options.cover && Math.max(below, above) < least * rem)) return 'over'
      return below >= above ? 'bottom' : 'top'
    }
    const goes = choose()
    side = goes
    room = rooms[goes]
    left = line(box.left, box.width, width, align, rtl)
    const shown = Math.min(height, room)
    top = goes === 'top' ? box.top - gap - shown : bottom + gap
    // Also over its anchor, at a pointer beside the edge, or held by a field in it while the anchor scrolled away.
    top = clamp(top, roof + screenEdge, Math.max(roof + screenEdge, floor - screenEdge - shown))
  }

  left = Math.round(clamp(left, screenEdge, Math.max(screenEdge, screen - width - screenEdge)))
  if (went) top = clamp(top, roof + screenEdge, Math.max(roof + screenEdge, floor - height - screenEdge))
  top = Math.round(top)
  for (const [name, value] of [['placement', side], ['align', align]] as const) if (panel.dataset[name] !== value) panel.dataset[name] = value
  set(style, 'max-height', `${room}px`)
  set(style, 'top', `${top}px`)
  set(style, 'left', `${left}px`)
  const across = went !== undefined || side === 'over'
  set(style, '--ui-origin-x', went ? (left < box.left ? '100%' : '0%') : `${Math.round(clamp(box.left + box.width / 2 - left, 0, width))}px`)
  set(style, '--ui-origin-y', across ? `${Math.round(clamp(box.top + box.height / 2 - top, 0, height))}px` : side === 'top' ? '100%' : '0%')
  return { side, room, needs }
}

/** The height a panel wants. One that is held back by its `max-height` wants what it did before. */
function natural(panel: HTMLElement, before?: Went): number {
  const { offsetHeight, style } = panel
  const { maxHeight } = style
  const held = parseFloat(maxHeight || 'Infinity')
  if (offsetHeight < held - 1) return offsetHeight
  if (before && before.needs > held) return before.needs
  // It just fits, or has grown into all of its room: only without the limit it says which.
  style.maxHeight = ''
  const needs = panel.offsetHeight
  style.maxHeight = maxHeight
  return needs
}

/** Writes only what changed: `follow` places every frame. */
function set(style: CSSStyleDeclaration, name: string, value: string): void {
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value)
}

/** How long an anchor may be out of sight before its panel closes, in ms: a flick past it and back keeps the panel. */
const lostAfter = 300

const typing = 'input, textarea, select, [contenteditable]'

/**
 * Keeps an open panel at its anchor: places it now and before every frame, through scrolling of any
 * container, resizing and a live update that moves the anchor's row. The side is chosen once and stays
 * as long as the panel has its room there. An anchor that scrolled out of sight or left the page takes
 * its panel along: the panel hides at once and `lost` runs (close it), unless somebody is writing in a
 * field of the panel; then it stays at the edge of the screen until the focus leaves the panel. The answer ends it, and so
 * does the popover that closes.
 */
export function follow(anchor: () => Element | Box | null, panel: HTMLElement, options: () => PlaceOptions, lost: () => void): () => void {
  let frame = 0
  let watched: Element | undefined
  let visible = true
  let since: number | undefined
  let went: Went | undefined
  /** Somebody was writing in it when the anchor went out of sight: it stays until they leave it, on the way to its button, too. */
  let kept = false
  /** Where the anchor was last: a panel that is kept without it still moves up when the keyboard of a phone comes. */
  let last: Box | undefined
  // Tells what no rect does: that a scrolling box between the anchor and the page clips it away.
  const sight = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? true
  })

  /** Its height when nothing was typed yet, and the least it has since. */
  let whole = 0
  let held = 0
  /** Over its anchor it gets no lower while a text in one of its fields leaves fewer rows: the field would move down with every letter. */
  function hold(): void {
    const field = document.activeElement
    // A box to tick has a value, too, and says nothing about the rows.
    if (field && panel.contains(field) && field.matches('input:not([type="checkbox"], [type="radio"])')) {
      if ((field as HTMLInputElement).value) held = Math.max(held, whole)
      else [whole, held] = [panel.offsetHeight, 0]
    }
    set(panel.style, 'min-height', held > 0 && went?.side === 'top' ? `${Math.min(held, went.room)}px` : '')
  }

  function put(at: Element | Box): void {
    const { left, top, width, height } = at instanceof Element ? boxed(at).getBoundingClientRect() : at
    last = { left, top, width, height }
    hold()
    const wish = options()
    went = lay(at, panel, { ...wish, height: wish.height ?? natural(panel, went) }, went)
  }

  function step(time: number): void {
    frame = requestAnimationFrame(step)
    const found = anchor()
    const target = found instanceof Element ? boxed(found) : found?.within
    if (target !== watched) {
      if (watched) sight?.unobserve(watched)
      if (target) sight?.observe(target)
      watched = target
      visible = true
    }
    const away = found === null || (target !== undefined && (!target.isConnected || !visible))
    const focused = panel.contains(document.activeElement) ? document.activeElement : null
    kept = away && focused !== null && (kept || focused.closest(typing) !== null)
    const gone = away && !kept
    set(panel.style, 'visibility', gone ? 'hidden' : '')
    if (!gone) since = undefined
    else {
      since ??= time
      if (found === null || !target?.isConnected || time - since >= lostAfter) {
        stop()
        lost()
        return
      }
    }
    if (found && target?.isConnected !== false) put(found)
    else if (kept && last) put(last)
  }

  function stop(): void {
    cancelAnimationFrame(frame)
    panel.removeEventListener('beforetoggle', onToggle)
    sight?.disconnect()
    panel.style.visibility = ''
  }

  // Closed it only fades: it goes from where it stood, though what was pressed in it sends its anchor elsewhere.
  function onToggle(event: Event): void {
    if ((event as ToggleEvent).newState === 'closed') stop()
  }
  panel.addEventListener('beforetoggle', onToggle)

  // What it got the last time it was open says nothing about now.
  panel.style.maxHeight = panel.style.minHeight = ''
  const first = anchor()
  if (first) put(first)
  frame = requestAnimationFrame(step)
  return stop
}
