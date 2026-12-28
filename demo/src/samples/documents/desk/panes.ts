/** The widths the desk begins with, in rem: the pile, the page, the decision. */
export const size = { list: 20, main: 31, side: 22 }
/** From these on all three stand beside each other, or the page and the decision. */
export const room = { three: size.list + size.main + size.side, two: size.main + size.side }
