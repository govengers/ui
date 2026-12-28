// drawn: how one bar is drawn: where it stands, and whether its name has room on it, beside it, or none.
// Pure; the widths of texts come from outside.
import type { IconName } from '../../Icon/icons'
import type { Axis } from './axis'
import type { Shown } from './lanes'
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
  /** Under the name on the bar, never beside it. */
  detail: string
  /** Behind the bar. */
  beside: string
  /** After the name behind the bar, or alone there: what is wrong, or where it was. */
  extra: string
  /** Too narrow for a border on both sides. */
  thin: boolean
  /** It goes on outside of the range. */
  cutStart: boolean
  cutEnd: boolean
}

/** Px at both ends of a text on a bar, beside it, and an icon with its gap. */
const pad = 18
const behind = 10
const iconRoom = 20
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
  /** What stands behind the bar for a reason: a conflict, the old date. */
  extraOf: (item: Shown) => string
}

/** The place of something on the axis. A mark for a day stands in the middle of it. */
export function stand(item: Pick<Shown, 'start' | 'end' | 'mark' | 'days' | 'early'>, axis: Axis): { at: number; size: number } {
  if (item.mark) return { at: item.early ? axis.at(item.start) + 0.5 : item.days ? axis.at(item.end - 1) - 0.5 : axis.at(item.start), size: 0 }
  const at = axis.at(item.start)
  return { at, size: axis.at(item.end) - at }
}

export function drawnOf({ items, trackOf, axis, px, rowLabel, rowFixed = false, away = [], textWidth, extraOf }: DrawOptions): Drawn[] {
  const places = items.filter((shown) => (shown.end > axis.from || (shown.early && shown.end === axis.from)) && shown.start < axis.to).map((shown) => ({ shown, ...stand(shown, axis), track: trackOf.get(shown.id) ?? 0 }))
  return places.map(({ shown, at, size, track }) => {
    const { item } = shown
    const name = item.text ?? (item.label === rowLabel ? '' : item.label)
    const extra = item.problem ?? extraOf(shown)
    const icon = item.problem === undefined ? (item.fixed && !rowFixed ? 'lock' : item.icon ?? stateIcon[item.state ?? 'planned']) : 'triangle-exclamation-point'
    const width = size * px
    const end = at + size
    // Up to the next one on its line; a mark on top of a bar has none.
    const next = Math.min(axis.units, ...places.filter((other) => other.shown !== shown && other.track === track && other.at + other.size > end).map((other) => Math.max(other.at - (other.shown.after.length > 0 ? arrow / px : 0), end)), ...away.filter((stretch) => (stretch.track ?? track) === track && stretch.at + stretch.size > end).map((stretch) => Math.max(stretch.at, end)))
    const room = (next - end) * px - behind - (shown.mark ? 8 : 0)
    const need = (name === '' ? 0 : textWidth(name)) + (icon ? iconRoom : 0) + pad
    const fits = !shown.mark && need <= width
    const behindIt = [fits ? '' : name, extra].filter((text) => text !== '')
    const iconBeside = icon !== undefined && !shown.mark && width < iconRoom + 6
    const taken = iconBeside ? iconRoom : 0
    const long = behindIt.length > 0 && textWidth(behindIt.join('  ')) + taken <= room
    const inside = fits || (!long && !shown.mark && width >= least) ? name : ''
    const extraOnly = !long && extra !== '' && textWidth(extra) + taken <= room
    return {
      id: shown.id, shown, at, size, track,
      icon: shown.mark || (iconBeside && taken > room) ? undefined : icon,
      iconBeside,
      inside,
      detail: inside === '' ? '' : item.detail ?? '',
      beside: long && !fits ? name : '',
      extra: long || extraOnly ? extra : '',
      thin: !shown.mark && width < 12,
      cutStart: shown.start < axis.from,
      cutEnd: shown.end > axis.to,
    }
  })
}
