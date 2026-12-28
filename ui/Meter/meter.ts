// What a Meter draws, in percent of its width. The limit is the end of the track; what goes beyond it
// makes the drawing longer, or runs on over its end where several meters share one scale.

export interface Part { from: number; to: number }

export interface Measured {
  value: number
  limit: number
  /** What the value would be. */
  preview?: number | undefined
  /** A value to compare with. */
  mark?: number | undefined
  /** The drawing ends at this many times the limit, whatever the values: one scale for a whole column. */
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
  /** Undefined beyond the end: there it has no true place. */
  mark: number | undefined
  /** More than the scale has room for: the bar runs on over its end. */
  runsOn: boolean
}

export function draw({ value, limit, preview = value, mark, reach }: Measured): Drawing {
  const most = Math.max(value, preview)
  const end = reach === undefined || limit <= 0 ? Math.max(limit, most, mark ?? 0) : limit * Math.max(1, reach)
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
    mark: mark === undefined || mark > end ? undefined : at(mark),
    runsOn: most > end,
  }
}

/** Where a part stands, as CSS lengths along the bar. */
export interface Place { from: string; to: string }

/**
 * The parts in percent, but something is never nothing: each has 3px at least and takes them from its
 * neighbour where the bar has no room. Between two that touch are 2px, on both sides of the limit 3px.
 */
export function placesOf({ is, change, over, changeOver, limit }: Drawing): Record<'is' | 'change' | 'over' | 'changeOver', Place> & { line: string } {
  const [started, changes, past, grows] = [is, change, over, changeOver].map(({ from, to }) => to > from)
  const end = past || grows ? `min(100%, max(${changeOver.to}%, ${limit}% + ${past && grows ? 12 : 6}px))` : `${limit}%`
  const overEnd = !grows ? end : `min(${past ? `max(${over.to}%, ${limit}% + 6px)` : `${limit}%`}, ${end} - 6px)`
  const line = past ? `min(${limit}%, ${overEnd} - 6px)` : overEnd
  const changeEnd = `max(${started && changes ? 8 : started || changes ? 3 : 0}px, min(${change.to}%, ${line}))`
  const isEnd = !started ? '0%' : changes ? `max(3px, min(${is.to}%, ${changeEnd} - 5px))` : changeEnd
  return {
    is: { from: '0%', to: isEnd },
    change: { from: started && changes ? `${isEnd} + 2px` : isEnd, to: changeEnd },
    over: { from: past ? `${line} + 3px` : line, to: overEnd },
    changeOver: { from: grows ? `${overEnd} + 3px` : overEnd, to: end },
    line,
  }
}
