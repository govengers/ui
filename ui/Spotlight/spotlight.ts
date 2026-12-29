// Where the Spotlight's parts go, in viewport px, without a DOM: the bubble beside its target, the
// pointer's tip on it and the way it takes there, and whether the page has to scroll first.

export interface Point { x: number; y: number }
export interface Box { top: number; left: number; width: number; height: number }
export interface Size { width: number; height: number }
export type Side = 'bottom' | 'top' | 'right' | 'left'

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)))

/** Px the bubble and the ring keep free at the edge of the screen. */
export const bubbleEdge = 12
const ringEdge = 2
/** Px under which the screen is a phone's: beside a field is no room. */
export const narrow = 640

export interface BubbleOptions {
  /** Px between the target and the bubble. */
  gap?: number | undefined
  /** The same above the target, where a field has its label. */
  above?: number | undefined
  /** The same under it, where the pointer hangs over the edge and a field has its hint. */
  below?: number | undefined
  /** What the target belongs to and a person goes on with: its dialog, its panel, the form a button sends. The bubble stands outside it, level with the target. */
  around?: Box | undefined
  /** What else can be pressed in the line of the target, Cancel beside Save: covered only where no other side has room. */
  beside?: readonly Box[] | undefined
  /** Tried first: the side the page asks for, or the one it stands on, so that it does not jump. */
  side?: Side | undefined
  /** What is said there already: the bubble does not stand on it as long as another side is free. */
  others?: readonly Box[] | undefined
  /** The side it goes to then, before any other. */
  usual?: Side | undefined
  rtl?: boolean | undefined
}

interface Spot { top: number; left: number; side: Side | undefined }

const overlap = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

/**
 * The bubble's place: on the first side where it stands beside the target without covering it. Under it
 * first, because that is where the eye goes next. A target that leaves no side free is a whole page, or the
 * screen is very low: the bubble then stands at the lower end corner, or at the upper one where that hides
 * less of it. Without a target it stands in the middle.
 */
export function placeBubble(target: Box | null, bubble: Size, view: Box, options: BubbleOptions = {}): Spot {
  const { gap = 12, around, beside = [], others = [], rtl = false } = options
  const { above = gap, below = gap } = around ? {} : options
  const right = view.left + view.width
  const bottom = view.top + view.height
  const middle = { top: view.top + (view.height - bubble.height) / 2, left: view.left + (view.width - bubble.width) / 2 }
  if (target === null) return { ...middle, side: undefined }
  const outer = around ?? target
  const start = rtl ? target.left + target.width - bubble.width : target.left
  const across = clamp(start, view.left + bubbleEdge, right - bubble.width - bubbleEdge)
  const along = clamp(target.top, view.top + bubbleEdge, bottom - bubble.height - bubbleEdge)
  const places: Record<Side, { top: number; left: number }> = {
    bottom: { top: outer.top + outer.height + below, left: across },
    top: { top: outer.top - above - bubble.height, left: across },
    right: { top: along, left: outer.left + outer.width + gap },
    left: { top: along, left: outer.left - gap - bubble.width },
  }
  const fits = ({ top, left }: { top: number; left: number }) =>
    top >= view.top + bubbleEdge && left >= view.left + bubbleEdge && top + bubble.height <= bottom - bubbleEdge && left + bubble.width <= right - bubbleEdge
  const sides: Side[] = ['bottom', 'top', ...(rtl ? ['left', 'right'] as const : ['right', 'left'] as const)]
  const first = (tried: (Side | undefined)[], free = (_: Side): boolean => true) => tried.find((each): each is Side => each !== undefined && fits(places[each]) && free(each))
  const wanted = first([options.side, ...sides])
  const clear = (...taken: Box[]) => (each: Side) => !taken.some(other => overlap({ ...places[each], ...bubble }, other))
  const tried = [wanted, options.usual, ...sides]
  // What is said already weighs more than a button in the same line.
  const side = first(tried, clear(...others, ...beside)) ?? first(tried, clear(...others)) ?? wanted
  if (side) return { ...places[side], side }
  // No room beside all of it, as with a keyboard under a sheet: then beside the target alone.
  if (around) return placeBubble(target, bubble, view, { ...options, around: undefined })
  const left = rtl ? view.left + bubbleEdge : Math.max(view.left + bubbleEdge, right - bubble.width - bubbleEdge)
  const hidden = (top: number) => Math.min(top + bubble.height, target.top + target.height) - Math.max(top, target.top)
  const [low, high] = [bottom - bubble.height - bubbleEdge, view.top + bubbleEdge]
  return { top: hidden(high) < hidden(low) ? high : low, left, side: undefined }
}

/** Px over and under the target that `dockBubble` leaves in sight. */
const near = 48

/**
 * Out of the way: at the lower edge, on a phone at the upper one, because the thumb works below; on the other one where the target is,
 * or so near that the bubble would hide what stands right beside it, the field a button changes.
 * What is said there already stays readable: at the lower edge the bubble stands above the toasts, and at both beside `others`, the
 * bubbles that stood there before it, the earliest first. `clear` is what is spoken of beside the target: where the bubble would lie
 * on it, it stands over it at the end of the screen, except on a phone, where it is as wide as the screen.
 */
export function dockBubble(target: Box | null, bubble: Size, view: Box, toasts?: Box | undefined, others: readonly Box[] = [], clear?: Box | undefined, rtl = false): Spot {
  const left = view.left + (view.width - bubble.width) / 2
  const upper = { top: view.top + bubbleEdge, left, side: undefined }
  const low = view.top + view.height - bubble.height - bubbleEdge
  const lower = { top: low, left, side: undefined }
  const highest = upper.top
  const over = (spot: Spot, taken: readonly Box[]): void => { for (const other of taken) if (overlap({ ...spot, ...bubble }, other)) spot.top = Math.max(highest, other.top - bubble.height - bubbleEdge) }
  const edge = toasts ? [toasts, ...others] : others
  over(lower, edge)
  for (const other of others) if (overlap({ ...upper, ...bubble }, other)) upper.top = other.top + other.height + bubbleEdge
  const [first, second] = view.width < narrow ? [upper, lower] : [lower, upper]
  const around = target && { ...target, top: target.top - near, height: target.height + 2 * near }
  const hides = (spot: Spot, what: Box | null | undefined): boolean => !!what && overlap({ ...spot, ...bubble }, what)
  const usual = hides(first, around) ? second : first
  if (!clear || view.width < narrow || !hides(usual, clear)) return usual
  const aside = { top: low, side: undefined, left: rtl ? view.left + bubbleEdge : view.left + view.width - bubble.width - bubbleEdge }
  over(aside, [...edge, clear])
  return hides(aside, clear) || hides(aside, around) ? usual : aside
}

/** The ring around a target, `pad` px outside it and never cut off by the edge of the screen. */
export function ringOf(target: Box, pad: number, view: Box): Box {
  const top = Math.max(target.top - pad, view.top + ringEdge)
  const left = Math.max(target.left - pad, view.left + ringEdge)
  const right = Math.min(target.left + target.width + pad, view.left + view.width - ringEdge)
  const bottom = Math.min(target.top + target.height + pad, view.top + view.height - ringEdge)
  // Scrolled out of sight altogether: it keeps its size, so that it comes back whole.
  if (right <= left || bottom <= top) return { top: target.top - pad, left: target.left - pad, width: target.width + 2 * pad, height: target.height + 2 * pad }
  return { top, left, width: right - left, height: bottom - top }
}

/** Px of the corners: top left, top right, bottom right, bottom left. */
export type Corners = readonly [number, number, number, number]

/** The corners of the ring run beside the target's own; in a look without round corners it has none. */
export const ringRadius = (corners: Corners, pad: number, control: number): string =>
  corners.map(radius => `${radius > 0 ? radius + pad : control > 0 ? pad : 0}px`).join(' ')

/** Rows in a round card have no corners of their own: where they stand in one of the card's, theirs runs beside it. */
export function sharedCorners(box: Box, own: Corners, frame: Box, theirs: Corners): Corners {
  const gap = (a: number, b: number) => Math.abs(a - b)
  const [top, left] = [gap(box.top, frame.top), gap(box.left, frame.left)]
  const [bottom, right] = [gap(box.top + box.height, frame.top + frame.height), gap(box.left + box.width, frame.left + frame.width)]
  const inward = [Math.max(top, left), Math.max(top, right), Math.max(bottom, right), Math.max(bottom, left)]
  return own.map((radius, at) => radius || Math.max(0, theirs[at]! - inward[at]!)) as unknown as Corners
}

/**
 * Where the pointer's tip rests: low and to the right, so that the arrow hangs under the words of a
 * button and never lies on what is being typed.
 */
export function tipOf(target: Box, view: Box): Point {
  const x = Math.max(target.left + target.width * 0.8, target.left + target.width - 24)
  const y = Math.max(target.top + target.height * 0.75, target.top + target.height - 12)
  return { x: clamp(x, view.left + 8, view.left + view.width - 24), y: clamp(y, view.top + 8, view.top + view.height - 24) }
}

/** A point on the way from `a` to `b`, on the slight bow a hand draws: an eighth of the way to the side, 48 px at most. */
export function along(a: Point, b: Point, progress: number): Point {
  const x = b.x - a.x
  const y = b.y - a.y
  const length = Math.hypot(x, y)
  const straight = { x: a.x + x * progress, y: a.y + y * progress }
  if (length < 1) return straight
  // Over the straight line on a way across, left of it on a way up or down: the wrist lies at the lower right.
  const up = x > 0 || (x === 0 && y < 0) ? 1 : -1
  const bow = Math.min(length / 8, 48) * 4 * progress * (1 - progress) * up
  return { x: straight.x + (y / length) * bow, y: straight.y - (x / length) * bow }
}

export function between(a: Box, b: Box, progress: number): Box {
  const mix = (from: number, to: number) => from + (to - from) * progress
  return { top: mix(a.top, b.top), left: mix(a.left, b.left), width: mix(a.width, b.width), height: mix(a.height, b.height) }
}

/** How the page gets the target into sight: it stands well already, a stretch the eye can follow, or a jump. */
export function scrollFor(target: Box, view: Box): 'none' | 'smooth' | 'instant' {
  const near = Math.min(120, view.height / 5)
  const tall = target.height > view.height - near
  const above = view.top - target.top
  const below = target.top + target.height - (view.top + view.height) + near
  const beside = target.width <= view.width && (target.left < view.left || target.left + target.width > view.left + view.width)
  const off = tall ? Math.max(above, target.top - view.top - near) : Math.max(above, below)
  if (off > view.height) return 'instant'
  return off > 0 || beside ? 'smooth' : 'none'
}
