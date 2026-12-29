// The arithmetic of Chart and Sparkline: which way each series is drawn, the scale, the stacks, the
// labelled categories and the reading's steps. Pure functions, no DOM and nothing measured.

/**
 * A chart slot of tokens.css (D115), or a status colour for data that is a status. `main` is the
 * look's one chart colour, `quiet` the grey of what others are compared with.
 */
export type ChartTone = 'main' | 1 | 2 | 3 | 4 | 5 | 6 | 'quiet' | 'success' | 'warning' | 'danger' | 'neutral'
export type ChartType = 'line' | 'area' | 'step' | 'bar'

export interface ChartCategory {
  /** Stable across pushes: the reading follows it, and its marks glide to their new value. */
  key: string
  label: string
  /** The axis label when `label` is long ("2 Nov" for "Monday, 2 November"). */
  short?: string | undefined
}

export interface ChartSeries {
  key: string
  label: string
  /** Left out: `main` for the only series, else the slots 1 to 6 in order. Give it where a filter hides series. */
  tone?: ChartTone | undefined
  /** One per category, below zero too; null is a missing value: a gap, never 0. */
  values: (number | null)[]
  /** When it is drawn another way than `type`: a line over bars, steps beside a line. */
  draw?: ChartType | undefined
  /** Lines only, for a forecast or a plan; tones 4 to 6 are dashed unless this says false (D115). */
  dashed?: boolean | undefined
  /** What the others are held against, in grey: a thin `line` (the year before), or the `outline` of bars (as it stands without the draft). */
  compare?: 'line' | 'outline' | undefined
  /** The tone of its values below zero, when that is a state of its own (`danger` for a shortage). */
  below?: ChartTone | undefined
}

/** `at` marks a category ("Today"), `value` a height ("Minimum"). */
export type ChartMark = { at: string; label: string } | { value: number; label: string }

/** What is missing between two series at one category, in words: "16 days stay open". `from` and `to` are their keys. */
export interface ChartGap { at: string; from: string; to: string; label: string }

/** A series with everything decided. */
export interface DrawnSeries extends ChartSeries { draw: ChartType; tone: ChartTone; dashed: boolean }

export interface ChartPoint { index: number; value: number }
/** What a bar covers: from its foot (0, or the end of the one under it) to its end. */
export interface Extent { from: number; to: number }

/** The name of a place in the plot: the end of a series at a category, or the foot of its bar there. */
export const placeName = (series: string, category: string, foot = false): string => `${series}\n${category}${foot ? '\nfoot' : ''}`

export const valueAt = (series: ChartSeries, index: number): number | null => {
  const value = series.values[index]
  return value === undefined || value === null || !Number.isFinite(value) ? null : value
}

export function drawnSeries(series: readonly ChartSeries[], type: ChartType): DrawnSeries[] {
  const own = series.filter(entry => !entry.compare)
  return series.map((entry) => {
    const bars = (entry.draw ?? type) === 'bar'
    const draw = entry.compare ? (entry.compare === 'outline' && bars ? 'bar' : entry.draw && entry.draw !== 'bar' ? entry.draw : type === 'step' ? 'step' : 'line') : entry.draw ?? type
    const slot = Math.min(6, own.indexOf(entry) + 1) as 1 | 2 | 3 | 4 | 5 | 6
    const tone = entry.tone ?? (entry.compare ? 'quiet' : own.length === 1 ? 'main' : slot)
    return { ...entry, draw, tone, dashed: draw !== 'bar' && (entry.dashed ?? (typeof tone === 'number' && tone > 3)) }
  })
}

/** Where the bars of each series stand: on each other, what is below zero on its own side of the line, or side by side. */
export function stacksOf(bars: readonly DrawnSeries[], count: number, grouped = false): Map<string, (Extent | null)[]> {
  const above = Array.from({ length: count }, () => 0)
  const below = Array.from({ length: count }, () => 0)
  return new Map(bars.map(series => [series.key, Array.from({ length: count }, (_, index) => {
    const value = valueAt(series, index)
    if (value === null || value === 0) return null
    if (grouped || series.compare) return { from: 0, to: value }
    const side = value > 0 ? above : below
    const from = side[index]!
    side[index] = from + value
    return { from, to: from + value }
  })]))
}

/** Round axis values with 0 among them, over `low` to `high`, in at most `most` steps; `whole` never steps below 1; `fit` leaves 0 out. */
export function ticks(high: number, options: { low?: number; whole?: boolean | undefined; most?: number; fit?: boolean | undefined } = {}): number[] {
  const { whole = false, most = 5, fit = false } = options
  const known = (value: number): number => (Number.isFinite(value) ? value : 0)
  let top = fit ? known(high) : Math.max(0, known(high))
  let foot = fit ? known(options.low ?? 0) : Math.min(0, known(options.low ?? 0))
  if (top <= foot) { // One flat line: a scale around it, or from 0 to 1.
    if (!fit || top === 0) { top = foot + 1; if (foot < 0) top = 0 } else { const room = Math.abs(top) * 0.05; top += room; foot -= room }
  }
  const raw = (top - foot) / most
  const power = 10 ** Math.floor(Math.log10(raw))
  const steps = [1, 2, 2.5, 5, 10, 20, 25, 50].map(factor => factor * power).filter(step => !whole || Number.isInteger(step))
  const span = (step: number): [number, number] => [Math.floor(foot / step + 1e-9), Math.ceil(top / step - 1e-9)]
  const step = steps.find(each => { const [from, to] = span(each); return to - from <= most }) ?? 1
  const [from, to] = span(step)
  // toPrecision drops the noise of binary fractions: 3 * 0.1 is 0.3.
  return Array.from({ length: to - from + 1 }, (_, index) => Number(((from + index) * step).toPrecision(12)) || 0)
}

/** Where a series is known for the first time and for the last; a null outside of that is not missing, there is nothing yet or no more. */
export function spanOf(series: ChartSeries, count: number): { first: number; last: number } | undefined {
  const known = Array.from({ length: count }, (_, index) => index).filter(index => valueAt(series, index) !== null)
  return known.length === 0 ? undefined : { first: known[0]!, last: known.at(-1)! }
}

/** The sums of what stands on each other. One that is missing makes the sum unknown; one that has not begun yet does not. */
export function sumsOf(series: readonly ChartSeries[], count: number): (number | null)[] {
  const begun = series.flatMap(entry => { const span = spanOf(entry, count); return span ? [{ entry, first: span.first }] : [] })
  return Array.from({ length: count }, (_, index) => {
    const values = begun.filter(({ first }) => first <= index).map(({ entry }) => valueAt(entry, index))
    return values.length === 0 || values.includes(null) ? null : values.reduce<number>((sum, value) => sum + value!, 0)
  })
}

/**
 * The indices that carry an axis label: the first and the last, and evenly spaced ones between, as many as `fit`.
 * A `marked` one is what the chart is about: it has its label, and neighbours that would touch it go, the last one too.
 */
export function labelled(count: number, fit: number, marked: readonly number[] = []): number[] {
  const max = Math.min(16, Math.floor(fit))
  if (count <= 0 || max <= 0) return []
  if (count === 1 || max === 1) return [count - 1]
  const step = Math.ceil((count - 1) / (max - 1))
  const out = Array.from({ length: Math.floor((count - 1) / step) + 1 }, (_, index) => index * step)
  /** A label needs so many categories; the last one, which may end where the plot ends, reaches half of itself further back: more than the gap that `fitting` counts takes in. */
  const touch = (one: number, other: number): boolean => Math.abs(one - other) < ((count - 1) / fit) * (Math.max(one, other) === count - 1 ? 1.1 : 1)
  // The last one always; the label before it goes when it would stand too close.
  if (out.at(-1) !== count - 1) {
    if (out.length > 1 && (count - 1 - out.at(-1)! < step * 0.6 || touch(out.at(-1)!, count - 1))) out.pop()
    out.push(count - 1)
  }
  const kept: number[] = []
  for (const index of marked) if (index >= 0 && index < count && !kept.some(other => touch(other, index))) kept.push(index)
  return [...out.filter(index => !kept.some(mark => touch(mark, index))), ...kept].sort((a, b) => a - b)
}

/** How many labels of `characters` fit into `rem` at the smallest text size, with a gap between them; a part of one counts for how close two may stand. */
export const fitting = (rem: number, characters: number): number => Math.max(2, rem / (characters * 0.44 + 0.9))

/** The runs between missing values: a line is drawn within a run, never across a gap. */
export function segmentsOf(values: readonly (number | null | undefined)[]): ChartPoint[][] {
  const runs: ChartPoint[][] = []
  let open: ChartPoint[] | undefined
  values.forEach((value, index) => {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      open = undefined
      return
    }
    if (!open) runs.push(open = [])
    open.push({ index, value })
  })
  return runs
}

/**
 * The `top` of labels that belong at `places` (percent from the top, in this order) but need `gap` of
 * room each: as CSS, so a plot of any height keeps them apart without being measured.
 */
export function apart(places: readonly number[], gap = '1lh'): string[] {
  const out: string[] = []
  for (const [index, place] of places.entries()) {
    const own = `${Number(place.toFixed(2))}%`
    const least = out[index - 1] === undefined ? own : `max(${own}, ${out[index - 1]} + ${gap})`
    const under = places.length - 1 - index
    out.push(under === 0 ? `min(${least}, 100%)` : `min(${least}, 100% - ${under} * ${gap})`)
  }
  return out
}

/** Where a slider key takes the reading, clamped to the ends; undefined for any other key. */
export function stepOf(key: string, current: number, count: number): number | undefined {
  const page = Math.max(2, Math.round(count / 10))
  const to = {
    ArrowRight: current + 1, ArrowUp: current + 1, ArrowLeft: current - 1, ArrowDown: current - 1,
    PageUp: current + page, PageDown: current - page, Home: 0, End: count - 1,
  }[key]
  return to === undefined ? undefined : Math.min(count - 1, Math.max(0, to))
}
