// clear: where the notice stands on a page without a bar over it. There it hangs beside the title and before the
// buttons of the page, or, where both leave no room, under them at the end of the line: what the page answers stays to be read.
export interface Spot {
  /** Px from the beginning of the line. */
  start: number
  /** Px under the upper edge. */
  down?: number | undefined
}

/** In the middle of the line, or as near to it as the title and the first button let it. All in px from the beginning of the line. */
export function spotIn({ line, width, title, button, under, gap }: { line: number; width: number; title: number; button: number; under: number; gap: number }): Spot {
  const middle = (line - width) / 2
  const [least, most] = [title + gap, button - gap - width]
  if (least > most) return { start: Math.max(0, line - gap - width), down: under }
  return { start: Math.min(Math.max(middle, least), most) }
}

/** The same, measured on the page in `main`: `place` is the line, which stays where it is, `notice` what stands on it. */
export function clearOf(place: HTMLElement, notice: HTMLElement, main: ParentNode, gap: number): Spot | undefined {
  const title = [...main.querySelectorAll('h1')].find((each) => each.getClientRects().length > 0)
  if (!title) return undefined
  const line = place.getBoundingClientRect()
  const words = document.createRange()
  words.selectNodeContents(title)
  const said = words.getBoundingClientRect()
  // It begins lower than the notice ends at the edge of the page: in a card, or under a line of its own.
  if (said.top - line.top >= gap / 4 + notice.offsetHeight) return undefined
  const back = getComputedStyle(place).direction === 'rtl'
  const from = (box: DOMRect): number => (back ? line.right - box.right : box.left - line.left)
  const to = (box: DOMRect): number => (back ? line.right - box.left : box.right - line.left)
  const buttons = [...(title.closest('header') ?? title.parentElement!).querySelectorAll('a, button')]
    .filter((each) => !title.contains(each)).map((each) => each.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.top < said.bottom && box.bottom > said.top && from(box) >= to(said)).map(from)
  return spotIn({ line: line.width, width: notice.offsetWidth, title: to(said), button: Math.min(line.width, ...buttons), under: Math.max(0, said.bottom - line.top) + gap / 2, gap })
}
