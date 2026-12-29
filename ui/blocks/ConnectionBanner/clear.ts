// clear: where the notice stands so that it covers nothing one can press. In a bar that is the widest gap between two of
// its controls. On a page without a bar over it, it hangs beside the title and before the buttons, or, where both leave no
// room, under them at the end of the line: what the page answers stays to be read.
export interface Spot {
  /** Px from the beginning of the line. */
  start: number
  /** Px under the upper edge. */
  down?: number | undefined
  /** Px that are free there: it is not wider, and its words take a second line. */
  room?: number | undefined
  /** Px that are free over what stands there: the sign is no higher. */
  high?: number | undefined
}

/** The widest gap between what is `taken` on the line, and in it as near to the middle as it lets it; none that is at least `least` wide: null. */
export function gapIn({ line, width, taken, gap, least }: { line: number; width: number; taken: readonly (readonly [from: number, to: number])[]; gap: number; least: number }): Spot | null {
  let free = 0
  let [from, to] = [0, 0]
  for (const [begins, ends] of [...taken, [line, line] as const].sort(([one], [other]) => one - other)) {
    if (begins - free > to - from) [from, to] = [free, begins]
    free = Math.max(free, ends)
  }
  const room = to - from - 2 * gap
  if (room < least) return null
  return { start: Math.max(from + gap, Math.min((line - width) / 2, to - gap - Math.min(width, room))), room }
}
/** The same, measured in `bar`. The name of the application is no control one misses for a moment. Nothing else there: undefined, it stands in the middle. */
export function gapOf(place: HTMLElement, notice: HTMLElement, bar: ParentNode, gap: number, least: number): Spot | null | undefined {
  const line = place.getBoundingClientRect()
  const back = getComputedStyle(place).direction === 'rtl'
  const taken = [...bar.querySelectorAll('a, button, input')].filter((each) => !each.closest('.ui-app-shell__brand')).map((each) => each.getBoundingClientRect())
    .filter((box) => box.width > 0).map((box) => (back ? [line.right - box.right, line.right - box.left] : [box.left - line.left, box.right - line.left]) as [number, number])
  return taken.length === 0 ? undefined : gapIn({ line: line.width, width: notice.offsetWidth, taken, gap, least })
}

/** In the middle of the line, or as near to it as the title and the first button let it. All in px from the beginning of the line. With `least` it takes a second line rather than hang under them, as long as so much is free. */
export function spotIn({ line, width, title, button, under, gap, least }: { line: number; width: number; title: number; button: number; under: number; gap: number; least?: number | undefined }): Spot {
  const free = least === undefined ? null : gapIn({ line, width, taken: [[0, title], [button, line]], gap, least })
  if (free) return free
  const middle = (line - width) / 2
  const [first, last] = [title + gap, button - gap - width]
  if (first > last) return { start: Math.max(0, line - gap - width), down: under }
  return { start: Math.min(Math.max(middle, first), last) }
}

/** Between all that stands on the line: the start in the room nearest to the middle that is wide enough. */
export function roomIn({ line, width, taken, gap }: { line: number; width: number; taken: readonly (readonly [from: number, to: number])[]; gap: number }): number | undefined {
  const middle = (line - width) / 2
  const starts: number[] = []
  let end = 0
  for (const [from, to] of [...[...taken].sort(([left], [right]) => left - right), [line, line] as const]) {
    const [least, most] = [end + gap, from - gap - width]
    if (least <= most) starts.push(Math.min(Math.max(middle, least), most))
    end = Math.max(end, to)
  }
  return starts.sort((left, right) => Math.abs(left - middle) - Math.abs(right - middle))[0]
}

type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom' | 'width'>
/** Where the words of a line stand, not its box, which is as wide as the line; and no further than the box where they are cut. */
function wordsOf(element: Element): Box {
  const words = document.createRange()
  words.selectNodeContents(element)
  const [said, box] = [words.getBoundingClientRect(), element.getBoundingClientRect()]
  const [left, right] = [Math.max(said.left, box.left), Math.min(said.right, box.right)]
  return { left, right, top: said.top, bottom: said.bottom, width: right - left }
}

type Way = (box: Box) => number
interface Line { box: DOMRect; /** Px from its beginning, whatever the direction. */ from: Way; to: Way; /** Of the notice. */ width: number; height: number; gap: number; reach: number; least: number | undefined }

/** Between all that is `taken`: in the widest gap, or without `least` in the room nearest to the middle. */
function between(taken: readonly Box[], { box: { width: line }, from, to, width, gap, least }: Line): Spot | undefined {
  const spots = taken.map((box) => [from(box), to(box)] as const)
  const free = least === undefined ? null : gapIn({ line, width, taken: spots, gap, least })
  if (free) return free
  const start = roomIn({ line, width, taken: spots, gap })
  return start === undefined ? undefined : { start }
}

/** The head of a search is its field, with a title only for who hears the page: clear of all one can press there, the sign over it. */
function clearOfFields(head: Element, sign: boolean, at: Line): Spot | undefined {
  const { box: line, width, gap, reach } = at
  const fields = [...head.querySelectorAll('a, button, input')].map((each) => each.getBoundingClientRect()).filter((box) => box.width > 0 && box.top - line.top < reach)
  if (fields.length === 0) return undefined
  return between(fields, at) ?? (sign
    ? { start: (line.width - width) / 2, high: Math.min(...fields.map(({ top }) => top)) - line.top - gap / 4 }
    : { start: Math.max(0, line.width - gap - width), down: Math.max(...fields.map(({ bottom }) => bottom)) - line.top + gap / 2 })
}

/** Panes have several heads on the line, each with a name and buttons: clear of all of them. */
function clearOfHeads(panes: Element, at: Line): Spot | undefined {
  const { box: line, from, to, width, height, gap, reach } = at
  const heads = [...panes.querySelectorAll('.ui-pane-head')].filter((head) => !head.closest('[inert]'))
  const inHeads = (what: string): Element[] => heads.flatMap((head) => [...head.querySelectorAll(what)])
  const taken = [...inHeads('.ui-pane-head__title, .ui-pane-head__subtitle').map(wordsOf), ...inHeads('.ui-pane-head__lead, a, button').map((each) => each.getBoundingClientRect())]
    .filter((box) => box.width > 0 && box.top - line.top < reach)
  if (taken.length === 0) return undefined
  const free = between(taken, at)
  if (free) return free
  // Under the heads, at the beginning of the pane where it lies on the fewest things to press.
  const down = Math.max(...heads.map((head) => head.getBoundingClientRect().bottom)) - line.top + gap / 4
  const press = [...panes.querySelectorAll('a, button, input, textarea')].filter((each) => !each.closest('[inert]')).map((each) => each.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.top - line.top < down + height && box.bottom - line.top > down)
  const covers = (at: number): number => press.filter((box) => from(box) < at + width && to(box) > at).length
  const starts = heads.map((head) => Math.max(0, Math.min(from(head.getBoundingClientRect()) + gap, line.width - gap - width)))
  return { start: starts.reduce((one, other) => (covers(other) <= covers(one) ? other : one)), down }
}

/**
 * The same, measured on the page in `main`: `place` is the line, which stays where it is, `notice` what stands on it, `reach` how far that
 * hangs under the line, `least` how narrow it may become to stand on it.
 */
export function clearOf(place: HTMLElement, notice: HTMLElement, main: ParentNode, gap: number, { reach, least }: { reach?: number; least?: number | undefined } = {}): Spot | undefined {
  // Scrolled away, the title stands in the bar of the page.
  const title = main.querySelector('.ui-page-bar[data-shown] .ui-page-bar__title') ?? [...main.querySelectorAll('h1')].find((each) => each.getClientRects().length > 0)
  if (!title) return undefined
  const line = place.getBoundingClientRect()
  const back = getComputedStyle(place).direction === 'rtl'
  const from: Way = (box) => (back ? line.right - box.right : box.left - line.left)
  const to: Way = (box) => (back ? line.right - box.left : box.right - line.left)
  const width = notice.offsetWidth
  const panes = title.closest('.ui-pane-head')?.closest('.ui-panes')
  const at: Line = { box: line, from, to, width, height: notice.offsetHeight, gap, reach: reach ?? gap / 4 + notice.offsetHeight, least }
  if (panes) return clearOfHeads(panes, at)
  const sign = notice.dataset['small'] !== undefined
  // A sign that has become lower for them is measured as high as it was, or it would grow again.
  if (title.matches('.ui-visually-hidden')) return clearOfFields(title.parentElement!, sign, sign && reach === undefined ? { ...at, reach: 2 * gap } : at)
  const said = wordsOf(title)
  // It begins lower than the notice ends at the edge of the page: in a card, or under a line of its own.
  if (said.top - line.top >= at.reach) return undefined
  const buttons = [...(title.closest('header, .ui-page-bar__line') ?? title.parentElement!).querySelectorAll('a, button')]
    .filter((each) => !title.contains(each)).map((each) => each.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.top < said.bottom && box.bottom > said.top && from(box) >= to(said)).map(from)
  return spotIn({ line: line.width, width, title: to(said), button: Math.min(line.width, ...buttons), under: Math.max(0, said.bottom - line.top) + gap / 2, gap, least })
}
