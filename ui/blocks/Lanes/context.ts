// context: what every row of one Lanes shares. Provided once, so that a row is drawn anew only when its own
// bars change: with a hundred rows a drag then costs as much as with five.
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { MenuItem } from '../../Menu/Menu.vue'
import type { Axis } from './axis'
import type { UseRow } from './far'
import type { LaneItem, LaneRow, Place, Shown } from './lanes'
import type { Measure } from './measure'
import type { Moving } from './moving'
import type { Conflict, Load } from './rules'
import type { Ties } from './ties'
import type { Calendar } from './time'
import type { LaneWords } from './words'

export interface LanesContext {
  /** Whether a row is far out of sight and leaves out its bars. */
  useRow: UseRow
  axis: ComputedRef<Axis>
  calendar: ComputedRef<Calendar>
  measure: Measure
  words: LaneWords
  moving: Moving
  ties: Ties
  /** Where it stands in the data, not in the hand. */
  itemOf: (id: string) => Shown | undefined
  /** Its name; beside a thing of the same name (the steps of one order) the name of its row. */
  nameOf: (id: string, beside?: string) => string
  /** What waits for it. */
  waiting: ComputedRef<ReadonlyMap<string, readonly string[]>>
  conflicts: ComputedRef<ReadonlyMap<string, Conflict>>
  loadText: (load: number, capacity?: number) => string
  /** "5 working days to spare before Inspection", or nothing. */
  spareText: (id: string) => string
  menuOf: (item: Shown) => MenuItem[]
  columns: () => readonly { key: string; label: string }[]
  /** The page opens something for a bar. */
  opens: () => boolean
  /** A press on a row's name does something. */
  opensRows: () => boolean
  /** How long, in ms, a bar waits before it glides to its new place; undefined: it is there at once. */
  glide: (id: string) => number | undefined
  goTo: (place: Place, how?: 'focus' | 'scroll') => void
  fold: (row: string, open: boolean) => void
  open: (item: LaneItem, row: LaneRow) => void
  openRow: (row: LaneRow) => void
  /** The page has something to say about a full day. */
  opensLoads: () => boolean
  openLoad: (row: LaneRow, load: Load, anchor: HTMLElement) => void
  retry: (row: string) => void
  /** The bar at the pointer or with the focus. */
  near: Ref<string | undefined>
}
export const lanesKey: InjectionKey<LanesContext> = Symbol('lanes')
