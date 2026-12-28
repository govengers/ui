// Where a value stands among bins of equal width on the screen: a line on the axis, an open item in
// its bin. A bin holds what is more than the end of the one before, up to and including its own end.

export interface Bin {
  key: string
  /** Its end, included. `null` for the last one: everything beyond. */
  to: number | null
  /** "3 days", "21 to 30 days": what is said. */
  label: string
  /** What stands on the axis, "3"; the label when left out. */
  short?: string | undefined
  /** null: not known. */
  count: number | null
}

/** The index of the bin a value falls into; -1 before the first one, beyond the last one that has an end, and for what is no number. */
export function binOf(value: number, bins: readonly Pick<Bin, 'to'>[], from = Number.NEGATIVE_INFINITY): number {
  return Number.isNaN(value) || value < from ? -1 : bins.findIndex(({ to }) => to === null || value <= to)
}

/**
 * The line that comes nearest to the middle of a bin, in widths of the bin from its start: 0.5 is the
 * middle, 0 and 1 are its edges. Its count steps aside from that one. Undefined without lines.
 */
export function nearestLine(index: number, places: readonly number[], count: number): number | undefined {
  const within = places.map(place => (place / 100) * count - index)
  return within.reduce<number | undefined>((best, at) => (best === undefined || Math.abs(at - 0.5) < Math.abs(best - 0.5) ? at : best), undefined)
}

/**
 * Percent of the axis for each, from its start. A last bin without an end has no scale: what falls into it
 * stands there in its order, so that two lines are two.
 */
export function placesOf(values: readonly number[], bins: readonly Pick<Bin, 'to'>[], from = 0): (number | undefined)[] {
  const last = bins.length - 1
  const beyond = values.filter(value => bins[last]?.to === null && binOf(value, bins) === last).sort((a, b) => a - b)
  return values.map(value => (beyond.length > 1 && beyond.includes(value) ? ((last + (beyond.indexOf(value) + 1) / (beyond.length + 1)) / bins.length) * 100 : placeOf(value, bins, from)))
}

/** Percent of the axis, from its start. Undefined beyond the end: then there is no true place. */
export function placeOf(value: number, bins: readonly Pick<Bin, 'to'>[], from = 0): number | undefined {
  const index = binOf(value, bins)
  if (index < 0) return undefined
  const start = index === 0 ? from : bins[index - 1]!.to!
  const end = bins[index]!.to
  // A bin without an end has no scale: its middle.
  const within = end === null ? 0.5 : end === start ? 1 : Math.max(0, (value - start) / (end - start))
  return ((index + within) / bins.length) * 100
}
