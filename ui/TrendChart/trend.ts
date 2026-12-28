// The arithmetic of TrendChart, and the monthly buckets a page feeds it.

/** The value at the top of the plot: the largest one with a little air; 1 when nothing is above 0. */
export function scaleTop(values: readonly number[]): number {
  const largest = Math.max(0, ...values)
  return largest === 0 ? 1 : largest * 1.08
}

/** An SVG path through the values in a 100 by 100 box, edge to edge; one value draws a flat line. */
export function linePath(values: readonly number[], top: number): string {
  const drawn = values.length === 1 ? [values[0]!, values[0]!] : values
  const y = (value: number): string => (100 - (Math.max(value, 0) / top) * 100).toFixed(2)
  return drawn.map((value, index) => `${index === 0 ? 'M' : 'L'}${((index / (drawn.length - 1)) * 100).toFixed(2)} ${y(value)}`).join(' ')
}

export interface Bucket { start: Date; value: number }

/**
 * Sums rows into the `count` whole months before the month of `until`, oldest first; months without
 * a row stay 0. `truncated`: older rows exist that are not in `rows`, so the month of the oldest row
 * and everything before it are left out instead of drawn too low.
 */
export function monthly<Row>(rows: readonly Row[], at: (row: Row) => string, value: (row: Row) => number, until: Date, count = 12, truncated = false): Bucket[] {
  const buckets = Array.from({ length: count }, (_, index) => ({ start: new Date(until.getFullYear(), until.getMonth() - count + index, 1), value: 0 }))
  const first = buckets[0]
  if (!first) return []
  for (const row of rows) {
    const date = new Date(at(row))
    const index = (date.getFullYear() - first.start.getFullYear()) * 12 + date.getMonth() - first.start.getMonth()
    const bucket = buckets[index]
    if (bucket) bucket.value += value(row)
  }
  if (!truncated || rows.length === 0) return buckets
  const oldest = Math.min(...rows.map(row => Date.parse(at(row))))
  return buckets.filter(bucket => bucket.start.getTime() >= oldest)
}
