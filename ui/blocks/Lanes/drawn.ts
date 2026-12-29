// drawn: how one bar is drawn: where it stands, and whether its name has room on it, beside it, or none.
// Pure; the widths of texts come from outside.
import type { IconName } from '../../Icon/icons'
import type { Axis } from './axis'
import { isWithin, type Shown } from './lanes'
import { stateIcon } from './words'

export interface Drawn {
  id: string
  shown: Shown
  /** Units. */
  at: number
  size: number
  track: number
  icon: IconName | undefined
  /** The icon has no room on the bar and stands behind it. */
  iconBeside: boolean
  /** On the bar. `cut`: with an ellipsis, there is room for a part of it. */
  inside: string
  /** That is the `brief` of the name, alone on the bar and with as little around it as on one of two lines. */
  brief: boolean
  /** Under the name on the bar, never beside it. */
  detail: string
  /** Behind the bar, or `ahead` of it. */
  beside: string
  /** Its name stands before it: there is no room behind it, as at the end of the time. */
  ahead: boolean
  /** After the name behind the bar, or alone there: what is wrong, or where it was. */
  extra: string
  /** Too narrow for a border on both sides, or near it beside such a one of the same state: they look the same. */
  thin: boolean
  /** It goes on outside of the range. */
  cutStart: boolean
  cutEnd: boolean
}

/** Px at both ends of a text on a bar, beside it, and an icon with its gap. */
const pad = 18
const behind = 10
const iconRoom = 20
/** The same on a bar of two lines, which has less of both (LanesRow.css, `data-two`): its padding and the gap to the next bar, without its lines. */
const padOfTwo = 9
const iconRoomOfTwo = 15
/** Below the first a bar has no room for its border; below the second it carries nothing yet: an icon of 16 px needs its padding and the border. */
const bare = 12
const short = 32
/** Before a bar that waits for another: there the line of its link turns, and its arrow stands. */
const arrow = 14
/** Less of a name says nothing. */
const least = 44

export interface DrawOptions {
  items: readonly Shown[]
  trackOf: ReadonlyMap<string, number>
  axis: Axis
  px: number
  /** A name that says what the row says already is not repeated. */
  rowLabel: string
  /** The row says it for all of them: no lock on each. */
  rowFixed?: boolean | undefined
  /** Stretches with something of their own, in units, on one track or on all: a name beside a bar ends before them. */
  away?: readonly { at: number; size: number; track?: number }[]
  textWidth: (text: string) => number
  /** Px of the line around a bar. */
  line?: number | undefined
  /** What stands behind the bar for a reason: a conflict, which is `wrong`, or the old date. */
  extraOf: (item: Shown) => { text: string; wrong?: boolean }
}

/** The place of something on the axis. A mark for a day stands in the middle of it. */
export function stand(item: Pick<Shown, 'start' | 'end' | 'mark' | 'days' | 'early'>, axis: Axis): { at: number; size: number } {
  if (item.mark) return { at: item.early ? axis.at(item.start) + 0.5 : item.days ? axis.at(item.end - 1) - 0.5 : axis.at(item.start), size: 0 }
  const at = axis.at(item.start)
  return { at, size: axis.at(item.end) - at }
}

export function drawnOf({ items, trackOf, axis, px, rowLabel, rowFixed = false, away = [], textWidth, line = 1, extraOf }: DrawOptions): Drawn[] {
  const places = items.filter((shown) => isWithin(shown, axis)).map((shown) => ({ shown, ...stand(shown, axis), track: trackOf.get(shown.id) ?? 0 }))
  // Steps of 11 and of 13 px beside each other: one solid and one with a border would look like two things.
  const solid = new Set(places.filter(({ shown, size }) => !shown.mark && size * px < bare).map(({ shown }) => shown.item.state))
  const nameOf = ({ item }: Shown): string => item.text ?? (item.label === rowLabel ? '' : item.label)
  const reasonOf = (shown: Shown): ReturnType<DrawOptions['extraOf']> => (shown.item.problem === undefined ? extraOf(shown) : { text: shown.item.problem, wrong: true })
  /** Marks on one spot, as in a closed row: their names would lie on each other. What is wrong is said, else none of them. */
  const speaks = ({ shown, at, track }: (typeof places)[number]): boolean => {
    const heap = !shown.mark ? [] : places.filter((other) => other.shown.mark && other.track === track && other.at === at && nameOf(other.shown) + reasonOf(other.shown).text !== '')
    return heap.length < 2 || heap.find((other) => reasonOf(other.shown).text !== '')?.shown === shown
  }
  return places.map((place) => {
    const { shown, at, size, track } = place
    const { item } = shown
    const name = nameOf(shown)
    const { text: extra, wrong } = reasonOf(shown)
    const icon = item.problem === undefined ? (item.fixed && !rowFixed ? 'lock' : item.icon ?? stateIcon[item.state ?? 'planned']) : 'triangle-exclamation-point'
    const width = size * px
    const end = at + size
    // Up to the next one on its line; a mark on top of a bar has none.
    const next = Math.min(axis.units, ...places.filter((other) => other.shown !== shown && other.track === track && other.at + other.size > end).map((other) => Math.max(other.at - (other.shown.after.length > 0 ? arrow / px : 0), end)), ...away.filter((stretch) => (stretch.track ?? track) === track && stretch.at + stretch.size > end).map((stretch) => Math.max(stretch.at, end)))
    const room = speaks(place) ? (next - end) * px - behind - (shown.mark ? 8 : 0) : -1
    const two = item.detail !== undefined && item.detail !== ''
    const need = (name === '' ? 0 : textWidth(name)) + (icon ? two ? iconRoomOfTwo : iconRoom : 0) + (two ? padOfTwo + 2 * line : pad)
    // The end of a number tells more than its beginning with an ellipsis: it comes before the second line, and before the sign.
    const forBrief = shown.mark || need <= width || item.brief === undefined ? 0 : textWidth(item.brief) + padOfTwo + 2 * line
    const brief = forBrief > 0 && forBrief <= width
    const fits = !shown.mark && (need <= width || brief)
    // In a mark there is no room for a sign: it stands before the name.
    const iconBeside = icon !== undefined && (shown.mark || width < short)
    const taken = iconBeside ? iconRoom : 0
    const reaches = (...texts: string[]): boolean => {
      const all = texts.filter((text) => text !== '').join('  ')
      return all !== '' && textWidth(all) + taken <= room
    }
    const long = reaches(fits ? '' : name, extra)
    // Not both: what is wrong comes before the name, and the name before the date it had.
    const extraOnly = !long && extra !== '' && (wrong === true || fits || name === '') && reaches(extra)
    const nameOnly = !long && !extraOnly && !fits && name !== '' && reaches(name)
    // Only before the first of its line: between two of them it would be read as the name of the other.
    const first = shown.after.length === 0 && !places.some((other) => other.shown !== shown && other.track === track && other.at <= at) && !away.some((stretch) => (stretch.track ?? track) === track && stretch.at < at)
    const ahead = first && speaks(place) && !long && !extraOnly && !nameOnly && !fits && name !== '' && (shown.mark || width < least) && textWidth(name) + taken <= at * px - behind - (shown.mark ? 8 : 0)
    // What is wrong and has no room to be said shows its sign: in the place of the lock, or on an empty bar.
    const sign = wrong === true && !long && !extraOnly && (icon !== undefined || (!fits && !shown.mark && width >= short && width < least)) ? 'triangle-exclamation-point' : icon
    const inside = brief ? item.brief! : fits || (!long && !nameOnly && !shown.mark && width >= least) ? name : ''
    return {
      id: shown.id, shown, at, size, track,
      icon: (iconBeside && taken > room && !ahead) || (brief && forBrief + iconRoomOfTwo > width) ? undefined : sign,
      iconBeside,
      inside,
      brief,
      detail: inside === '' || brief ? '' : item.detail ?? '',
      beside: (long && !fits) || nameOnly || ahead ? name : '',
      ahead,
      extra: long || extraOnly ? extra : '',
      thin: !shown.mark && width < (solid.has(item.state) ? 2 * bare : bare),
      cutStart: shown.start < axis.from,
      cutEnd: shown.end > axis.to,
    }
  })
}
