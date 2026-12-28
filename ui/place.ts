// place: puts an anchored panel next to its anchor and keeps it there (D51). Popover, Tooltip,
// Combobox and every other panel share it, so a fix lands once. Inline style straight on the
// element: placing every frame must not re-render the component.

/** A place without an element: the pointer of a context menu, the caret of a mention list. */
export interface Box { left: number; top: number; width: number; height: number }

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
const least = 20

/** Where a panel went, and the room it had there. */
interface Went { side: 'bottom' | 'top' | 'end' | 'start' | 'over'; room: number }

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

/** A `display: contents` element (the root of Popover or Tooltip) has no box: take the first element inside it that has one. */
export function boxed(element: Element): Element {
  while (element.firstElementChild && getComputedStyle(element).display === 'contents') element = element.firstElementChild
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
  lay(anchor, panel, options)
}

function lay(anchor: Element | Box, panel: HTMLElement, options: PlaceOptions, before?: Went): Went {
  const { placement = 'auto', align = 'start', matchWidth = false, gap = 4 } = options
  const target = anchor instanceof Element ? boxed(anchor) : null
  const box = target ? target.getBoundingClientRect() : anchor as Box
  const rtl = getComputedStyle(target ?? document.documentElement).direction === 'rtl'
  const { style } = panel
  if (matchWidth) set(style, 'min-width', `${box.width}px`)
  // Not getBoundingClientRect: a panel is scaled while it opens, and its rect with it.
  const { offsetWidth: width, offsetHeight: height } = panel
  const screen = document.documentElement.clientWidth
  const { top: roof, bottom: floor } = vertical()
  const right = box.left + box.width
  const bottom = box.top + box.height
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  let side: Went['side']
  let left: number
  let top: number
  let room = floor - roof - 2 * screenEdge

  if (placement === 'end' || placement === 'start') {
    // Beside the anchor. Where only the other side has room it goes there, so it never covers its
    // own anchor; where neither has, the screen's edge holds it.
    const at = { right: right + gap, left: box.left - gap - width }
    const fits = (x: number) => x >= screenEdge && x + width <= screen - screenEdge
    const wanted = (placement === 'end') === rtl ? 'left' : 'right'
    const other = wanted === 'left' ? 'right' : 'left'
    const went = !fits(at[wanted]) && fits(at[other]) ? other : wanted
    side = (went === 'right') === rtl ? 'start' : 'end'
    left = at[went]
    top = line(box.top, box.height, height, align, false)
  } else {
    const below = Math.max(0, floor - bottom - gap - screenEdge)
    const above = Math.max(0, box.top - roof - gap - screenEdge)
    const rooms = { bottom: below, top: above, over: room }
    const needs = options.height ?? height
    const choose = (): keyof typeof rooms => {
      if (placement !== 'auto') return placement
      // The side it once took, also when the content got shorter or longer: a panel that changes sides
      // under the pointer takes away what one was about to press.
      const was = before && before.side in rooms ? before.side as keyof typeof rooms : undefined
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
    if (goes === 'over') top = clamp(bottom + gap, roof + screenEdge, floor - screenEdge - Math.min(height, room))
    else top = goes === 'bottom' ? bottom + gap : box.top - gap - Math.min(height, room)
  }

  left = Math.round(clamp(left, screenEdge, Math.max(screenEdge, screen - width - screenEdge)))
  if (side === 'end' || side === 'start') top = clamp(top, roof + screenEdge, Math.max(roof + screenEdge, floor - height - screenEdge))
  top = Math.round(top)
  panel.dataset['placement'] = side
  panel.dataset['align'] = align
  set(style, 'max-height', `${Math.max(0, room)}px`)
  set(style, 'top', `${top}px`)
  set(style, 'left', `${left}px`)
  const beside = side === 'end' || side === 'start'
  const across = beside || side === 'over'
  set(style, '--ui-origin-x', beside ? (left < box.left ? '100%' : '0%') : `${Math.round(clamp(box.left + box.width / 2 - left, 0, width))}px`)
  set(style, '--ui-origin-y', across ? `${Math.round(clamp(box.top + box.height / 2 - top, 0, height))}px` : side === 'top' ? '100%' : '0%')
  return { side, room }
}

/** The height a panel wants: one that `max-height` holds back wants more than it has. */
function natural({ offsetHeight, style }: HTMLElement): number {
  return offsetHeight < parseFloat(style.maxHeight || 'Infinity') - 1 ? offsetHeight : offsetHeight + 2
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
 * its panel along: the panel hides at once and `lost` runs (close it), unless a field in the panel
 * holds the focus. The answer ends it.
 */
export function follow(anchor: () => Element | Box | null, panel: HTMLElement, options: () => PlaceOptions, lost: () => void): () => void {
  let frame = 0
  let watched: Element | undefined
  let visible = true
  let since: number | undefined
  let went: Went | undefined
  // Tells what no rect does: that a scrolling box between the anchor and the page clips it away.
  const sight = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? true
  })

  function put(at: Element | Box): void {
    const wish = options()
    went = lay(at, panel, { ...wish, height: wish.height ?? natural(panel) }, went)
  }

  function step(time: number): void {
    frame = requestAnimationFrame(step)
    const found = anchor()
    const target = found instanceof Element ? boxed(found) : undefined
    if (target !== watched) {
      if (watched) sight?.unobserve(watched)
      if (target) sight?.observe(target)
      watched = target
      visible = true
    }
    const gone = found === null || (target !== undefined && (!target.isConnected || !visible)) && !panel.contains(document.activeElement?.closest(typing) ?? null)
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
    if (found && (!target || target.isConnected)) put(found)
  }

  function stop(): void {
    cancelAnimationFrame(frame)
    sight?.disconnect()
    panel.style.visibility = ''
  }

  // What it got the last time it was open says nothing about now.
  panel.style.maxHeight = ''
  const first = anchor()
  if (first) put(first)
  frame = requestAnimationFrame(step)
  return stop
}
