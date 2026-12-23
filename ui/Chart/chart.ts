// The arithmetic of Chart and Sparkline: the scale, the labelled categories, the runs of a line and
// the reading's steps. Pure functions, no DOM and nothing measured.

/** A chart slot of tokens.css (D115), or a status colour for data that is a status. */
export type ChartTone = 1 | 2 | 3 | 4 | 5 | 6 | 'success' | 'warning' | 'danger' | 'neutral'

export interface ChartCategory {
  /** Stable across pushes: the reading follows it. */
  key: string
  label: string
  /** The axis label when `label` is long ("2 Nov" for "Monday, 2 November"). */
  short?: string | undefined
}

export interface ChartSeries {
  key: string
  label: string
  tone: ChartTone
  /** One per category, 0 or more; null is a missing value: a gap, never 0. */
  values: (number | null)[]
  /** Lines only; tones 4 to 6 are dashed unless this says false (D115). */
  dashed?: boolean | undefined
}

export interface ChartPoint { index: number; value: number }

/** Round axis values from 0 to at or above `max`, at most five steps; `whole` never steps below 1. */
export function ticks(max: number, whole = false): number[] {
  if (!(max > 0) || !Number.isFinite(max)) return [0, 1]
  const raw = max / 5
  const power = 10 ** Math.floor(Math.log10(raw))
  const steps = [1, 2, 2.5, 5, 10].map(factor => factor * power)
  const fits = (step: number) => step >= raw * (1 - 1e-9) && (!whole || Number.isInteger(step))
  const step = steps.find(fits) ?? 1
  const count = Math.ceil(max / step - 1e-9)
  // toPrecision drops the noise of binary fractions: 3 * 0.1 is 0.3.
  return Array.from({ length: count + 1 }, (_, index) => Number((index * step).toPrecision(12)))
}

/** The indices that carry an axis label: evenly spaced, at most `max`, the leftover split between both ends. */
export function labelled(count: number, max: number): number[] {
  if (count <= 0 || max <= 0) return []
  const step = Math.ceil(count / max)
  const first = Math.floor(((count - 1) % step) / 2)
  return Array.from({ length: Math.floor((count - 1 - first) / step) + 1 }, (_, index) => first + index * step)
}

/** The runs between missing values: a line is drawn within a run, never across a gap. */
export function segmentsOf(values: readonly (number | null | undefined)[]): ChartPoint[][] {
  const runs: ChartPoint[][] = []
  let open: ChartPoint[] | undefined
  values.forEach((value, index) => {
    if (value === null || value === undefined) {
      open = undefined
      return
    }
    if (!open) runs.push(open = [])
    open.push({ index, value })
  })
  return runs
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
