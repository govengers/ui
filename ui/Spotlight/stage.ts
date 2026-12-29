// The Spotlight's stage: finds the target, brings it into sight and holds the ring, the pointer and
// the bubble at it before every frame, through scrolling, a live update that moves it and a change of
// target. Inline style straight on the elements: placing every frame must not render the component.
import { nextTick, onBeforeUnmount, type Ref } from 'vue'
import { controlOf, isSubmit } from '../agent/control'
import { moves, useGlide } from '../agent/glide'
import { useLayer } from '../agent/layer'
import { resolveTarget, type DriveTarget } from '../agent/types'
import { controlsIn } from '../focus'
import { msOf } from '../tempo'
import { along, between, dockBubble, narrow, placeBubble, ringOf, ringRadius, scrollFor, sharedCorners, tipOf, type Box, type Corners, type Point, type Side } from './spotlight'

/** Px between the target and its ring: where a focus ring runs, so that a focused field has one line around it, not two. */
const pad = 2
/** Px around words that stand on the page without a box of their own, a heading or a header: a line right at the letters reads as a mistake. */
const airy = 8
/** Px between the ring and the bubble; more where the pointer hangs over the target's lower edge. */
const gap = 10
const pointerGap = 20
/** A target may take this long to come before anybody is told that it is not there, in ms. */
const patience = 400
/** How often the page is asked again whether another element is meant now, in ms. */
const again = 100
/** So long the page may still move what was just found: a list that goes to its end, a picture that takes its room; in ms. */
const settling = 1500
/** Resting for so long it has been moved, not on its way, in ms. */
const resting = 150

interface Marks { ring: Box; light: Box; tip: Point; around: Box | undefined }

export interface StageOptions {
  layer: Readonly<Ref<HTMLElement | null>>
  ring: Readonly<Ref<HTMLElement | null>>
  /** What stays bright: the target, or all of the panel it is in or of the form it sends. */
  light: Readonly<Ref<HTMLElement | null>>
  bubble: Readonly<Ref<HTMLElement | null>>
  pointer: Readonly<Ref<HTMLElement | null>>
  target: () => DriveTarget | null
  side: () => Side | undefined
  speed: () => number
  /** What the bubble at the edge of the screen leaves free beside the target. */
  clear: () => DriveTarget | undefined
  /** The bubble keeps out of the way: beside the target, and at the lower edge without one. */
  low: () => boolean
  /** The bubble leaves the place around the target free, too: it stands at the edge of the screen. */
  edge: () => boolean
  /** The bubbles that were opened before this one, the earliest first. */
  others: () => readonly HTMLElement[]
  /** The bubble stands at its place and can be read. */
  entered: () => void
  /** It goes out of sight, there or on the way to another place. */
  left: () => void
  /** The target is there, or it has not come for a while. */
  found: (there: boolean) => void
}

export function useStage(options: StageOptions) {
  const { keep } = useLayer(options.layer)
  const glide = useGlide()
  let frame = 0
  let element: HTMLElement | null = null
  let asked = 0
  let lostAt = 0
  let told: boolean | undefined
  /** What is drawn around: the target, or what a person takes for it. */
  let shape: HTMLElement | null = null
  /** Px between it and its ring. */
  let room = pad
  /** What it belongs to and stays readable with it: the dialog or panel it is in, else the form it sends or the request it answers. */
  let surround: HTMLElement | null = null
  /** What stands in one line with it and can be pressed as well. */
  let neighbours: readonly HTMLElement[] = []
  let spared: HTMLElement | null = null
  /** Where ring, light and pointer stood when they set off, and where they stand. */
  let from: Marks | undefined
  let at: Marks | undefined
  let arrives = 0
  /** The target after it was found: until when it is brought back into sight, and since when it rests where it is. */
  let brought = { until: 0, top: 0, since: 0 }
  let side: Side | undefined
  let bubbleIs: 'out' | 'in' | 'leaving' = 'out'
  /** What the bubble said last, on its way out: the bubble itself has the words of the next step by then. */
  let picture: HTMLElement | undefined

  /** The part of the screen that can be seen: less while an on-screen keyboard is up. */
  function screen(): Box {
    const { clientWidth: width, clientHeight } = document.documentElement
    const view = window.visualViewport
    if (!view || Math.abs(view.scale - 1) > 0.01) return { top: 0, left: 0, width, height: clientHeight }
    return { top: view.offsetTop, left: 0, width, height: Math.min(clientHeight, view.height) }
  }

  /**
   * The part of the screen in which `target` can be read: under the bars of the page, inside the boxes that scroll.
   * `only`: the boxes in something that sticks and is all there. The page would run on under it and move nothing.
   */
  function sight(target: HTMLElement): (Box & { only?: HTMLElement[] }) | null {
    const view = screen()
    let top = view.top
    let left = view.left
    let right = left + view.width
    let bottom = top + view.height
    const boxes: HTMLElement[] = []
    for (let node: HTMLElement | null = target; node && node !== document.body; node = node.parentElement) {
      const { position, overflowX, overflowY } = getComputedStyle(node)
      const scrolls = node !== target && /auto|scroll/.test(overflowX + overflowY)
      if (scrolls) {
        const box = node.getBoundingClientRect()
        top = Math.max(top, box.top)
        left = Math.max(left, box.left)
        right = Math.min(right, box.right)
        bottom = Math.min(bottom, box.bottom)
        boxes.push(node)
      }
      // The page does not move it, a list in it does: a dialog, an open menu, a pane that covers the page of a phone.
      if ((position === 'fixed' || position === 'sticky') && (boxes.length > 0 || node.matches('dialog'))) {
        return { top, left, width: right - left, height: bottom - top, ...(position === 'sticky' && reaches(node.getBoundingClientRect(), view) ? { only: boxes } : {}) }
      }
      // A bar that stays, and one that sticks and is there. One whose place the page has not reached is still below it.
      if (position === 'fixed' || (position === 'sticky' && reaches(target.getBoundingClientRect(), view))) return null
    }
    const page = getComputedStyle(document.documentElement)
    top = Math.max(top, view.top + (Number.parseFloat(page.scrollPaddingTop) || 0))
    bottom = Math.min(bottom, view.top + view.height - (Number.parseFloat(page.scrollPaddingBottom) || 0))
    return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
  }

  function bring(target: HTMLElement): void {
    const view = sight(target)
    const box = target.getBoundingClientRect()
    const way = view && view.height > 0 ? scrollFor(box, view) : 'none'
    if (way === 'none' || !view) return
    const calm = !options.layer.value || !moves(options.layer.value)
    const behavior = calm ? 'instant' : way
    const tall = box.height > view.height * 0.8
    if (!view.only) return target.scrollIntoView({ block: tall ? 'start' : 'center', inline: 'nearest', behavior })
    const list = view.only.find(({ scrollHeight, clientHeight }) => scrollHeight > clientHeight)
    const wide = view.only.find(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth)
    const top = box.top - view.top - (tall ? 0 : (view.height - box.height) / 2)
    const left = Math.min(0, box.left - view.left) + Math.max(0, box.right - view.left - view.width)
    for (const each of new Set([list, wide])) each?.scrollBy({ top: each === list ? top : 0, left: each === wide ? left : 0, behavior })
  }

  /** The page took it out of sight again before the person did anything: it is brought back. */
  function hold(time: number): void {
    if (!shape || time > brought.until) return
    const { top } = shape.getBoundingClientRect()
    if (top !== brought.top) brought = { ...brought, top, since: time }
    else if (time - brought.since > resting) {
      bring(shape)
      // Where there is nothing left to scroll it stays as it is.
      brought.since = time
    }
  }
  /** From now on they move it themselves. */
  const release = (): void => { brought.until = 0 }
  const listen = (on: boolean): void => { for (const type of ['wheel', 'touchmove', 'keydown']) window[on ? 'addEventListener' : 'removeEventListener'](type, release, { capture: true, passive: true }) }

  /** Asks the page for the target; an element that is still there is asked for only now and then. */
  function look(time: number): void {
    const target = options.target()
    if (element?.isConnected && time - asked < again) return
    asked = time
    const now = target ? resolveTarget(target) : null
    const free = options.clear()
    spared = free ? resolveTarget(free) : null
    if (now === element) return
    element = now
    if (!now) return
    shape = shapeOf(now)
    room = roomOf(shape)
    surround = surroundOf(now)
    neighbours = besideOf(shape)
    const layer = options.layer.value
    bring(shape)
    brought = { until: time + settling, top: Number.NaN, since: time }
    // The layer hands on the corners of the look's controls.
    const control = layer ? cornersOf(layer)[0] : 0
    if (options.ring.value) options.ring.value.style.borderRadius = ringRadius(cornersOf(shape), room, control)
    if (options.light.value) options.light.value.style.borderRadius = ringRadius(cornersOf(surround ?? shape), 0, control)
    if (!layer || !at) return
    // Ring, light and pointer set off together, for as long as the longest way takes.
    from = at
    const goal = marks(screen())
    const way = Math.max(Math.hypot(goal.tip.x - from.tip.x, goal.tip.y - from.tip.y), Math.hypot(goal.ring.left - from.ring.left, goal.ring.top - from.ring.top))
    arrives = performance.now() + glide.go(layer, way, options.speed())
  }

  /** Where everything belongs right now. */
  function marks(view: Box): Marks {
    const box = shape!.getBoundingClientRect()
    const ring = ringOf(box, room, view)
    if (!surround) return { ring, light: ring, tip: tipOf(box, view), around: undefined }
    // Together with the target, which may stand outside: a button names its form.
    const { top, left, right, bottom } = surround.getBoundingClientRect()
    const both = { top: Math.min(top, box.top), left: Math.min(left, box.left), width: Math.max(right, box.right) - Math.min(left, box.left), height: Math.max(bottom, box.bottom) - Math.min(top, box.top) }
    const around = surround.matches('form') ? ringOf(both, 12, view) : both
    return { ring, light: around, tip: tipOf(box, view), around }
  }

  function draw(time: number): void {
    const { layer, ring, light, bubble, pointer } = options
    if (!layer.value || !ring.value || !light.value || !bubble.value) return
    keep()
    look(time)
    hold(time)
    const view = screen()
    const wanted = options.target() !== null
    if (element) {
      const goal = marks(view)
      const way = glide.progress()
      at = from && way < 1 ? { ...goal, ring: between(from.ring, goal.ring, way), light: between(from.light, goal.light, way), tip: along(from.tip, goal.tip, way) } : goal
      if (way >= 1) from = undefined
      write(ring.value, shaped(at.ring))
      write(light.value, shaped(at.light))
      if (pointer.value) write(pointer.value, { translate: `${at.tip.x}px ${at.tip.y}px`, visibility: 'visible' })
      lostAt = 0
      tell(true)
    } else if (wanted) {
      lostAt ||= time
      if (time - lostAt >= patience) tell(false)
    } else write(light.value, shaped({ top: 0, left: 0, width: 0, height: 0 }))
    // The pointer rests where it was while the next target is looked for; a ring around nothing, or around what has come in its place, is wrong.
    write(ring.value, { visibility: at && wanted && told !== false && (shape === null || drawn(shape)) ? 'visible' : 'hidden' })
    if (bubbleIs === 'out' && (!wanted || told !== undefined)) void enter(bubble.value)
    if (bubbleIs === 'in') place(bubble.value, view)
  }

  function tell(there: boolean): void {
    if (told === there) return
    if (told !== undefined) leave()
    told = there
    options.found(there)
  }

  /** The page is about to say something else: a picture of the bubble takes its place, so that what leaves keeps its words. */
  function freeze(): void {
    const bubble = options.bubble.value
    if (bubbleIs !== 'in' || !bubble || !('animate' in bubble) || picture) return
    picture = bubble.cloneNode(true) as HTMLElement
    for (const part of [picture, ...picture.querySelectorAll('*')]) for (const name of ['id', 'role', 'data-action', 'data-answer']) part.removeAttribute(name)
    picture.inert = true
    picture.setAttribute('aria-hidden', 'true')
    bubble.after(picture)
    bubble.style.opacity = '0'
  }
  function thaw(): void {
    picture?.remove()
    picture = undefined
  }

  /** The bubble fades where it stands. */
  function leave(): void {
    const bubble = options.bubble.value
    if (bubbleIs !== 'in' || !bubble) return
    freeze()
    bubble.style.opacity = '0'
    options.left()
    bubbleIs = picture ? 'leaving' : 'out'
    const own = picture
    own?.animate([{ opacity: 1 }, { opacity: 0 }], timing(bubble)).finished.catch(() => undefined).then(() => {
      if (own !== picture) return
      thaw()
      if (bubbleIs === 'leaving') bubbleIs = 'out'
    })
  }

  function place(bubble: HTMLElement, view: Box): void {
    const size = { width: bubble.offsetWidth, height: bubble.offsetHeight }
    const box = element ? shape?.getBoundingClientRect() : undefined
    const rtl = getComputedStyle(document.documentElement).direction === 'rtl'
    // A target that has gone for a moment: the bubble waits where it stands.
    if (!box && options.target() !== null && told !== false) return
    const goal = box ? marks(view) : null
    const aside = options.low()
    const phone = view.width < narrow
    const beside = goal ? !options.edge() && !(aside && phone && !goal.around) : !aside && told !== false
    const words = box ? wordsAround(element!, box) : { above: 0, below: 0 }
    const others = options.others().map(other => other.getBoundingClientRect())
    // Beside a panel, or a field of a form, so that what comes next stays in sight; on a phone over it, where no keyboard comes up.
    const usual = aside || goal?.around || (element && inForm(element)) ? (phone ? 'top' : 'right') : undefined
    const { top, left, side: went } = !beside ? dockBubble(goal?.ring ?? null, size, view, document.querySelector('.ui-toast')?.getBoundingClientRect(), others, spared?.getBoundingClientRect(), rtl) : placeBubble(goal?.ring ?? null, size, view, {
      side: options.side() ?? side ?? usual,
      usual, others,
      around: goal?.around,
      beside: neighbours.map(other => other.getBoundingClientRect()), gap, above: gap + words.above, below: Math.max(options.pointer.value ? pointerGap : gap, gap + words.below), rtl,
    })
    side = went
    bubble.dataset['side'] = side ?? 'none'
    write(bubble, { translate: `${Math.round(left)}px ${Math.round(top)}px` })
  }

  /** It fades and grows out of its target; the first time and at every new place. */
  async function enter(bubble: HTMLElement): Promise<void> {
    bubbleIs = 'in'
    await nextTick()
    place(bubble, screen())
    bubble.style.opacity = ''
    if ('animate' in bubble) bubble.animate([{ opacity: 0, scale: 'var(--ui-scale-in)' }, { opacity: 1, scale: '1' }], timing(bubble))
    options.entered()
  }

  /** Another target, or other words at another step: the bubble goes, ring and pointer set off, the bubble is there when they arrive. */
  function turn(): void {
    if (frame === 0) return
    element = null
    asked = 0
    lostAt = 0
    told = undefined
    side = undefined
    leave()
    draw(performance.now())
  }

  function run(time: number): void {
    frame = requestAnimationFrame(run)
    draw(time)
  }

  /** `origin`: ring and pointer set off from there, the button that began it. */
  function start(origin?: Element | null): void {
    stop()
    thaw()
    bubbleIs = 'out'
    told = undefined
    element = null
    from = undefined
    const box = origin?.getBoundingClientRect()
    const ring = box && ringOf(box, pad, screen())
    at = box && ring && { ring, light: ring, tip: tipOf(box, screen()), around: undefined }
    listen(true)
    run(performance.now())
  }

  function stop(): void {
    cancelAnimationFrame(frame)
    frame = 0
    listen(false)
  }

  /** Resolves once ring and pointer stand at the target. */
  async function arrived(): Promise<void> {
    await nextTick()
    const left = arrives - performance.now()
    if (left > 0) await new Promise(resolve => setTimeout(resolve, left))
  }

  onBeforeUnmount(stop)
  return { start, stop, freeze, turn, arrived, element: () => element }
}

/** All of it is on the screen, from top to bottom. */
const reaches = (box: DOMRect, view: Box): boolean => box.top >= view.top && box.bottom <= view.top + view.height
/** It still stands on the page: neither taken out nor in a dialog that has closed. */
const drawn = (element: HTMLElement): boolean => element.isConnected && (element.checkVisibility?.() ?? true)

/** A box in a text field's frame, and a tick box with its words, look like one thing to a person. */
function shapeOf(element: HTMLElement): HTMLElement {
  if (element.matches('input[type="checkbox"], input[type="radio"]')) return element.closest('label') ?? element
  const frame = element.parentElement
  if (!frame || !element.matches('input, select, textarea') || Number.parseFloat(getComputedStyle(element).borderTopWidth) > 0) return element
  return Number.parseFloat(getComputedStyle(frame).borderTopWidth) > 0 ? frame : element
}

function roomOf(shape: HTMLElement): number {
  return shape.matches('h1, h2, h3, h4, header, p, dl') && !(Number.parseFloat(getComputedStyle(shape).paddingLeft) >= 4) ? airy : pad
}

/** The dialog, menu or panel an element is in, the form a button sends, or the request it answers: nobody says yes to terms a card covers. */
function surroundOf(element: HTMLElement): HTMLElement | null {
  const panel = element.parentElement?.closest<HTMLElement>('dialog, [popover]')
  const control = controlOf(element)
  return panel ?? (isSubmit(control) ? control.form : control?.closest<HTMLElement>('.ui-decision-card') ?? null)
}

/** Its own corners, or those of the card or panel it fills. */
function cornersOf(element: HTMLElement): Corners {
  const read = (node: Element): Corners => {
    const style = getComputedStyle(node)
    return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius].map(px => Number.parseFloat(px) || 0) as unknown as Corners
  }
  const box = element.getBoundingClientRect()
  let corners = read(element)
  for (let node = element.parentElement, up = 0; node && node !== document.body && up < 8 && corners.includes(0); node = node.parentElement, up += 1) corners = sharedCorners(box, corners, node.getBoundingClientRect(), read(node))
  return corners
}

/** The other controls in its row, in the same line: what one chooses between has to be seen while one of them is spoken of. */
function besideOf(shape: HTMLElement): HTMLElement[] {
  const { top, bottom } = shape.getBoundingClientRect()
  return controlsIn(shape.parentElement ?? shape).filter(control => {
    const box = control.getBoundingClientRect()
    return !shape.contains(control) && box.top < bottom && box.bottom > top
  })
}

/** One of several things to fill in. */
const inForm = (element: HTMLElement): boolean => element.matches('input, select, textarea') && (element.closest('dialog') ?? (element as HTMLInputElement).form) !== null

/** Px that a field's label takes above it and its hint or error below: the bubble keeps them readable. */
function wordsAround(element: HTMLElement, field: DOMRect): { above: number; below: number } {
  const control = controlOf(element)
  const boxOf = (part: Element | null | undefined) => (part ? textBox(part) : undefined)
  const labels = [...((control as HTMLInputElement).labels ?? [])].map(boxOf)
  const hints = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map(id => boxOf(document.getElementById(id)))
  // A sentence further away than the field is high belongs to something else.
  const near = (px: number) => (px < 3 * field.height ? px : 0)
  return {
    above: near(Math.max(0, ...labels.map(box => (box ? field.top - box.top : 0)))),
    below: near(Math.max(0, ...hints.map(box => (box ? box.bottom - field.bottom : 0)))),
  }
}

const firstWords = (node: Node): Node | undefined => (node.nodeType === Node.TEXT_NODE ? (node.textContent?.trim() ? node : undefined) : [...node.childNodes].map(firstWords).find(Boolean))

/** The box of the words in an element: a label may wrap the field itself. */
function textBox(element: Element): DOMRect | undefined {
  const words = firstWords(element)
  const range = document.createRange()
  if (!words || !('getBoundingClientRect' in range)) return undefined
  range.selectNodeContents(words)
  const box = range.getBoundingClientRect()
  return box.height > 0 ? box : undefined
}

const shaped = ({ top, left, width, height }: Box): Record<string, string> => ({ translate: `${left}px ${top}px`, width: `${width}px`, height: `${height}px` })

/** The time and the curve an element carries in its style, for a movement that a script starts. */
export function timing(element: HTMLElement): { duration: number; easing: string } {
  const { transitionDuration, transitionTimingFunction } = getComputedStyle(element)
  return { duration: msOf(transitionDuration), easing: transitionTimingFunction }
}

/** Writes only what changed. */
function write({ style }: HTMLElement, values: Record<string, string>): void {
  for (const [name, value] of Object.entries(values)) if (style.getPropertyValue(name) !== value) style.setProperty(name, value)
}
