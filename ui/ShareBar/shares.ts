// The parts of a whole: how wide each is drawn and what its percentage says.

export interface Share {
  /** Of the drawn whole, in percent, not rounded. */
  width: number
  /** Whole percent, 0 for what is less than one. Undefined where there is no true one. */
  percent: number | undefined
}

/**
 * Whole percentages are given out by largest remainder, so that they add up to 100 where every part has one.
 * What is less than one percent is said to be that and takes none, so that two little ones that are equal are
 * said alike. A part below zero or not known has no width; with one of them no part has a percentage, for the
 * whole is not known.
 */
export function sharesOf(values: readonly (number | null)[]): Share[] {
  const drawn = values.map(value => Math.max(0, value ?? 0))
  const whole = drawn.reduce((sum, value) => sum + value, 0)
  if (whole === 0) return values.map(() => ({ width: 0, percent: undefined }))
  const widths = drawn.map(value => (value / whole) * 100)
  if (values.some(value => value === null || value < 0)) return widths.map(width => ({ width, percent: undefined }))
  // One of a hundred is 1 percent, whatever the division makes of it.
  const counted = widths.map(width => (width < 1 - 1e-9 ? 0 : width))
  const percents = counted.map(width => Math.floor(width + 1e-9))
  const rest = Math.round(counted.reduce((sum, width) => sum + width, 0)) - percents.reduce((sum, percent) => sum + percent, 0)
  const first = counted.map((width, index) => ({ index, left: width - percents[index]! })).sort((a, b) => b.left - a.left)
  for (const { index } of first.slice(0, rest)) percents[index]! += 1
  return widths.map((width, index) => ({ width, percent: percents[index] }))
}

/** Something is never "0%", and "100%" is everything: not almost, and not a little more. */
export function percentText({ width, percent }: Share, format: (fraction: number) => string): string | undefined {
  if (percent === undefined) return undefined
  if (width > 0 && percent === 0) return `<${format(0.01)}`
  if (width < 100 && percent === 100) return `>${format(0.99)}`
  if (width > 100 && percent === 100) return `>${format(1)}`
  return format(percent / 100)
}
