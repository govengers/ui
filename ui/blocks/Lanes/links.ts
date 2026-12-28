// links: the line from one bar to the one that starts after it, with right angles. It leaves at the foot of
// the bar's end, not behind it, where the bar's name may stand, and goes into the start of the other. The way
// round, where the other one begins too early, is the one of react-accessible-gantt, src/dependencies.ts
// (MIT, Marian Totolici, https://github.com/eveningostudio/react-accessible-gantt).

/** The box of a bar in px of the lanes. */
export interface Box {
  left: number
  right: number
  top: number
  bottom: number
  /** A diamond: its foot is in the middle. */
  tip?: boolean
}

/** Px inside of the end where the line leaves, and before the start where it turns. */
const inset = 6
const gap = 8

/** The path of an SVG from the end of `from` to the start of `to`. `crowded`: something stands before `to` in its row: a bar, a name. */
export function linkPath(from: Box, to: Box, crowded = false): string {
  const target = (to.top + to.bottom) / 2
  const same = Math.abs(target - (from.top + from.bottom) / 2) < 1
  if (same && !crowded && to.left > from.right) return `M${from.right} ${target}H${to.left}`
  const down = target >= from.bottom || same
  const middle = (from.left + from.right) / 2
  // Under the bar it may leave earlier, so that it reaches the next one, right behind it, without a kink.
  const leave = from.tip ? middle : Math.max(middle, Math.min(from.right - inset, to.left - gap))
  const foot = down ? from.bottom : from.top
  if (to.left - leave >= gap && !crowded) return `M${leave} ${foot}V${target}H${to.left}`
  // Along the edge of its row, so that it does not run through what stands there.
  if (to.left - leave >= gap && !same) return `M${leave} ${foot}V${down ? to.top - 5 : to.bottom + 5}H${to.left - gap}V${target}H${to.left}`
  // It begins before the end of the other: back through the gap between the two rows. In one row: under what stands between.
  return `M${leave} ${foot}V${down ? foot + 5 : foot - 5}H${to.left - gap}V${target}H${to.left}`
}
/** While a new one is drawn: from the foot of the bar to the pointer, straight. */
export function tiePath(from: Box, x: number, y: number): string {
  const leave = from.tip ? (from.left + from.right) / 2 : Math.max((from.left + from.right) / 2, from.right - inset)
  return `M${leave} ${y < from.top ? from.top : from.bottom}L${x} ${y}`
}
