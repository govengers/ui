// zoom: how large something stands in a box that scrolls: a picture, the pages of a paper, a plan. It
// fits until somebody wants it larger; buttons, a pinch and the wheel with Ctrl go through the same
// scale, and what is under the pointer stays there. The size is a real width, not a transform, so text
// stays sharp, can be marked, and the box scrolls by itself.
import { computed, nextTick, onScopeDispose, shallowRef, watch, type ComputedRef, type Ref } from 'vue'

export interface Size { width: number; height: number }
export interface Point { x: number; y: number }

/** `width`: as wide as the box. `whole`: all of it is seen at once. `auto`: one of the two, but never past 100%. */
export type Fit = 'auto' | 'width' | 'whole'
export type Scale = Fit | number

export interface ZoomOptions {
  /** What was asked for: `auto` at first, then a fit or a scale. A `v-model` can stand behind it. */
  chosen: Ref<Scale>
  /** Its size at 100%, in CSS pixels; undefined while it is not known. */
  size: () => Size | undefined
  /** What `auto` fits: pages are read by their width, a picture is seen whole. */
  auto?: 'width' | 'whole'
  /** Where the buttons stop on their way. */
  steps?: readonly number[]
  /** Whether a mouse pulls at what it pressed, as a hand moves a picture: not where text can be marked. */
  pull?: (target: Element) => boolean
}

export interface Zoom {
  /** The scale it has now: 1 is 100%. */
  scale: ComputedRef<number>
  /** What it measures now, in CSS pixels. */
  width: ComputedRef<number>
  height: ComputedRef<number>
  /** It is larger than the box: there is something to scroll to. */
  beyond: ComputedRef<boolean>
  /** The next step from where it is, for the buttons; undefined at the end. */
  larger: ComputedRef<number | undefined>
  smaller: ComputedRef<number | undefined>
  /** Goes there. `at` is the place on the screen that stays where it is, the middle of the box without it. */
  to: (scale: Scale, at?: Point) => Promise<void>
  /** Close to a place, or back to the fit: a double tap does it, for a double click call it yourself. */
  closer: (at: Point) => void
  /** For the box: `v-on="zoom.on"`. */
  on: {
    wheel: (event: WheelEvent) => void
    pointerdown: (event: PointerEvent) => void
    touchstart: (event: TouchEvent) => void
    touchmove: (event: TouchEvent) => void
    touchend: (event: TouchEvent) => void
    touchcancel: () => void
  }
}

export const zoomSteps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const
/** A pinch may go a little past both ends of the steps. What is fitted smaller than that is never larger after "smaller". */
const limits = { least: 0.1, most: 6 }

/** The scale at which something fits a room. */
export function fitted(fit: Fit, size: Size, room: Size, auto: 'width' | 'whole' = 'width'): number {
  if (size.width <= 0 || size.height <= 0 || room.width <= 0) return 1
  const wide = room.width / size.width
  const whole = Math.min(wide, room.height / size.height)
  if (fit === 'auto') return Math.min(1, auto === 'whole' ? whole : wide)
  return Math.min(limits.most, fit === 'whole' ? whole : wide)
}

/** The next step up or down from any scale. One so near that nobody would see a difference is passed over. */
export function nextStep(scale: number, way: 1 | -1, steps: readonly number[] = zoomSteps): number | undefined {
  return way === 1 ? steps.find((step) => step > scale * 1.02) : [...steps].reverse().find((step) => step < scale / 1.02)
}

/** `box` is the element that scrolls; its padding stays free, and its `scroll-padding` as long as something is fitted. What gets larger in it carries `data-zoomed`. */
export function useZoom(box: Readonly<Ref<HTMLElement | null>>, options: ZoomOptions): Zoom {
  const { chosen } = options
  /** What can be seen at once, and the part of it that a fit may take. */
  const visible = shallowRef<Size>({ width: 0, height: 0 })
  const room = shallowRef<Size>({ width: 0, height: 0 })
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
  let frame = 0

  function measure(): void {
    if (!box.value || box.value.clientWidth === 0) return
    const style = getComputedStyle(box.value)
    const free = (...sides: string[]): number => sides.reduce((sum, side) => sum + (parseFloat(style.getPropertyValue(side)) || 0), 0)
    const inside = (width: number, height: number): Size => ({ width: Math.max(1, width), height: Math.max(1, height) })
    visible.value = inside(box.value.clientWidth - free('padding-left', 'padding-right'), box.value.clientHeight - free('padding-top', 'padding-bottom'))
    room.value = inside(visible.value.width - free('scroll-padding-left', 'scroll-padding-right'), visible.value.height - free('scroll-padding-top', 'scroll-padding-bottom'))
  }
  watch(box, (now, before) => {
    if (before) observer?.unobserve(before)
    if (now) { observer?.observe(now); measure() }
  }, { flush: 'post', immediate: true })
  onScopeDispose(() => { observer?.disconnect(); cancelAnimationFrame(frame); letGo() })

  const size = computed(() => options.size() ?? { width: 0, height: 0 })
  const scale = computed(() => (typeof chosen.value === 'number' ? chosen.value : fitted(chosen.value, size.value, room.value, options.auto)))
  const width = computed(() => size.value.width * scale.value)
  const height = computed(() => size.value.height * scale.value)

  /** What lies under a place on the screen, else the nearest: one page of several. */
  function thingAt(at: Point): HTMLElement | undefined {
    const far = (element: HTMLElement): number => {
      const { left, right, top, bottom } = element.getBoundingClientRect()
      return Math.hypot(Math.max(left - at.x, 0, at.x - right), Math.max(top - at.y, 0, at.y - bottom))
    }
    return [...box.value?.querySelectorAll<HTMLElement>('[data-zoomed]') ?? []].reduce<HTMLElement | undefined>((near, other) => (near && far(near) <= far(other) ? near : other), undefined)
  }

  /** `from`: where that place was before, for two fingers that go on while they part. */
  async function to(next: Scale, at?: Point, from = at): Promise<void> {
    const view = box.value
    const outer = view?.getBoundingClientRect()
    const point = at ?? (view && outer ? { x: outer.left + view.clientLeft + view.clientWidth / 2, y: outer.top + view.clientTop + view.clientHeight / 2 } : { x: 0, y: 0 })
    const place = from ?? point
    const thing = thingAt(place)
    const before = thing?.getBoundingClientRect()
    // The place in the thing as shares of it: they are the same at every scale.
    const share = before && { x: (place.x - before.left) / before.width, y: (place.y - before.top) / before.height }
    chosen.value = typeof next === 'number' ? Math.min(limits.most, Math.max(Math.min(limits.least, fitted('whole', size.value, room.value)), next)) : next
    await nextTick()
    // Another picture may stand there by now.
    if (!view || !thing?.isConnected || !share) return
    const after = thing.getBoundingClientRect()
    view.scrollLeft += after.left + share.x * after.width - point.x
    view.scrollTop += after.top + share.y * after.height - point.y
  }

  /** From the fit to its own size, or twice that where it has it already; and back to the fit. */
  function closer(at: Point): void {
    void to(typeof chosen.value === 'number' ? 'auto' : scale.value < 0.95 ? 1 : 2, at)
  }

  /** The pinch of a trackpad comes as a wheel with Ctrl, too: many small steps, where a notch of a mouse is about 100. */
  function wheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    const by = Math.max(-60, Math.min(60, event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY))
    void to(scale.value * Math.exp(-by * 0.006), { x: event.clientX, y: event.clientY })
  }

  // Touch events and not pointer events: the browser takes the pointers for itself as soon as it scrolls,
  // and scrolling with one finger stays its business.
  // What a gesture began on is remembered with it: another picture that came to its place starts anew.
  type On = HTMLElement | undefined
  /** `at` is where the middle of the two fingers was last: what lies there goes along with them. */
  let pinch: { far: number; scale: number; at: Point; on: On } | undefined
  let finger: { x: number; y: number; at: number; on: On } | undefined
  let tapped: { x: number; y: number; at: number; on: On } | undefined
  const spread = ({ touches: [a, b] }: TouchEvent): { far: number; at: Point } => ({ far: Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY), at: { x: (a!.clientX + b!.clientX) / 2, y: (a!.clientY + b!.clientY) / 2 } })
  function touchstart(event: TouchEvent): void {
    if (event.touches.length === 2) {
      const between = spread(event)
      pinch = { ...between, scale: scale.value, on: thingAt(between.at) }
    }
    const one = event.touches[0]
    finger = one && event.touches.length === 1 ? { x: one.clientX, y: one.clientY, at: event.timeStamp, on: thingAt({ x: one.clientX, y: one.clientY }) } : undefined
  }
  function touchmove(event: TouchEvent): void {
    if (!pinch || event.touches.length !== 2) return
    if (event.cancelable) event.preventDefault()
    const held = pinch
    const { far, at } = spread(event)
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (held.on?.isConnected === false) return
      const from = held.at
      held.at = at
      void to(held.scale * (far / (held.far || 1)), at, from)
    })
  }
  /** The browser took the fingers: no tap, no pinch, and none to go on from. */
  function touchcancel(): void {
    pinch = finger = tapped = undefined
    cancelAnimationFrame(frame)
  }
  /** Two taps on one place: close to it, and back. */
  function touchend(event: TouchEvent): void {
    if (event.touches.length < 2) pinch = undefined
    const up = event.changedTouches[0]
    if (!finger || !up || finger.on?.isConnected === false || event.timeStamp - finger.at > 250 || Math.hypot(up.clientX - finger.x, up.clientY - finger.y) > 10) return void (tapped = undefined)
    if (tapped && tapped.on === finger.on && event.timeStamp - tapped.at < 350 && Math.hypot(up.clientX - tapped.x, up.clientY - tapped.y) < 40) {
      tapped = undefined
      if (event.cancelable) event.preventDefault()
      closer({ x: up.clientX, y: up.clientY })
    } else tapped = { x: up.clientX, y: up.clientY, at: event.timeStamp, on: finger.on }
  }

  let letGo = (): void => undefined
  /** A mouse has no finger to move it with: it takes hold, and the box carries `data-pulling` as long. */
  function pointerdown(event: PointerEvent): void {
    const view = box.value
    if (!view || event.pointerType !== 'mouse' || event.button !== 0 || !options.pull?.(event.target as Element)) return
    if (view.scrollWidth <= view.clientWidth && view.scrollHeight <= view.clientHeight) return
    let last = event
    letGo()
    const move = (now: PointerEvent): void => {
      if (now.pointerId !== event.pointerId) return
      if (Math.hypot(now.clientX - event.clientX, now.clientY - event.clientY) > 3) view.dataset['pulling'] = ''
      view.scrollBy(last.clientX - now.clientX, last.clientY - now.clientY)
      last = now
    }
    const end = (now: PointerEvent): void => {
      if (now.pointerId !== event.pointerId) return
      const pulled = view.dataset['pulling'] !== undefined
      letGo()
      if (!pulled) return
      // Letting go after a pull is no press on what lies there.
      const swallow = (click: Event): void => { click.preventDefault(); click.stopPropagation() }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, true))
    }
    letGo = () => {
      letGo = () => undefined
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      delete view.dataset['pulling']
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  return {
    scale, width, height, to: (next, at) => to(next, at), closer,
    beyond: computed(() => visible.value.width > 0 && (width.value > visible.value.width + 1 || height.value > visible.value.height + 1)),
    larger: computed(() => nextStep(scale.value, 1, options.steps)),
    smaller: computed(() => nextStep(scale.value, -1, options.steps)),
    on: { wheel, pointerdown, touchstart, touchmove, touchend, touchcancel },
  }
}
