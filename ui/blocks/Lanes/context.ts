// context: what every row of one Lanes shares. Provided once, so that a row is drawn anew only when its own
// bars change: with a hundred rows a drag then costs as much as with five.
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { MenuItem } from '../../Menu/Menu.vue'
import type { Axis } from './axis'
import type { UseRow } from './far'
import type { Glides } from './glides'
import type { LaneColumn, LaneItem, LaneRow, Line, Place, Shown } from './lanes'
import type { Measure } from './measure'
import type { Moving } from './moving'
import type { Conflict } from './rules'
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
  /** Its name for a menu; where others are called the same also its row and its dates. */
  calledFor: (shown: Shown) => string
  /** What waits for it. */
  waiting: ComputedRef<ReadonlyMap<string, readonly string[]>>
  /** Of each that begins too early, the worst first. */
  conflicts: ComputedRef<ReadonlyMap<string, readonly Conflict[]>>
  loadText: (load: number, capacity?: number) => string
  /** "5 working days to spare before Inspection", or nothing. */
  spareText: (id: string, held?: boolean) => string
  menuOf: (item: Shown) => MenuItem[]
  columns: () => readonly LaneColumn[]
  /** The bars a row adds up: its own, or those of the rows in it. */
  summed: (row: LaneRow) => readonly Shown[]
  /** What stands in a column behind the time. */
  valueOf: (line: Line, column: LaneColumn) => { text: string; wrong?: boolean; share?: number | undefined }
  /** The page opens something for a bar. */
  opens: () => boolean
  /** A press on a row's name does something. */
  opensRows: () => boolean
  /** How long, in ms, a bar waits before it glides to its new place; undefined: it is there at once. */
  glide: (id: string) => number | undefined
  /** Those on their way, and how far they still have to go. */
  glides: Glides
  goTo: (place: Place, how?: 'focus' | 'scroll') => void
  fold: (row: string, open: boolean) => void
  open: (item: LaneItem, row: LaneRow) => void
  openRow: (row: LaneRow) => void
  /** The page has something to say about a full day. */
  opensLoads: () => boolean
  openLoad: (row: LaneRow, at: number, anchor: HTMLElement) => void
  retry: (row: string) => void
  /** The bar at the pointer or with the focus. */
  near: Ref<string | undefined>
}
export const lanesKey: InjectionKey<LanesContext> = Symbol('lanes')
