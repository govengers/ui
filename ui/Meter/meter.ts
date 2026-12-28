// What a Meter draws, in percent of its width. The limit is the end of the track; what goes beyond it
// makes the drawing longer, never the numbers smaller.

export interface Part { from: number; to: number }

export interface Measured {
  value: number
  limit: number
  /** What the value would be. */
  preview?: number | undefined
  /** A value to compare with. */
  mark?: number | undefined
  /** The drawing goes on to this many times the limit, also when nothing is there. */
  reach?: number | undefined
}

export interface Drawing {
  /** Where the limit stands. 100: the end of the bar is the limit. */
  limit: number
  /** What is there: up to the limit, and beyond it. */
  is: Part
  over: Part
  /** Between the value and what it would be: added or taken away. */
  change: Part
  changeOver: Part
  mark: number | undefined
}

export function draw({ value, limit, preview = value, mark, reach = 1 }: Measured): Drawing {
  const end = Math.max(limit * reach, limit, value, preview, mark ?? 0)
  // Nothing of nothing: an empty track, not a division by zero.
  const at = (amount: number): number => (end > 0 ? (Math.min(Math.max(amount, 0), end) / end) * 100 : 0)
  const between = (from: number, to: number): Part => ({ from: at(from), to: at(Math.max(from, to)) })
  const solid = Math.min(value, preview)
  const open = Math.max(value, preview)
  return {
    limit: end > 0 ? at(limit) : 100,
    is: between(0, Math.min(solid, limit)),
    over: between(limit, solid),
    change: between(Math.min(solid, limit), Math.min(open, limit)),
    changeOver: between(Math.max(solid, limit), open),
    mark: mark === undefined ? undefined : at(mark),
  }
}
