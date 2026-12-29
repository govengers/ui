// What stands beside what in a width, how wide each part is, and what the parts say to their heads.
// All sizes in rem, so they grow with the text.
import type { InjectionKey } from 'vue'

export type PaneName = 'list' | 'main' | 'side'
/** wide: all side by side. medium: one of them lies over the main one. narrow: one at a time. */
export type Room = 'wide' | 'medium' | 'narrow'

export interface MainPane {
  /** Its name: on the way back to it, and for assistive technology. */
  label: string
  /** The least it needs; what is beside it gives way, and below it the panes stop standing side by side. */
  min?: number | undefined
  /** Of what it shows: with another value it starts at its top again. */
  of?: string | number | null | undefined
  /** No padding and no scrolling: what stands in it brings both, like a MessageList. */
  bare?: boolean | undefined
}
export interface SizedPane extends Omit<MainPane, 'min'> {
  /** How wide it is until somebody drags it, and the limits of that. */
  size?: number | undefined
  min?: number | undefined
  max?: number | undefined
  /** People can put it away and get it back. */
  folds?: boolean | undefined
}
export interface SidePane extends SizedPane {
  /** It comes with something that is open and is closed for good, like a thread: `@close`. */
  closes?: boolean | undefined
  /** The page has a button of its own for it, which calls `open('side')`: the main one gets none, and no head for it. On a phone, where the page may be covered, it does. */
  called?: 'page' | undefined
}

export interface Measure { size: number; min: number; max: number }
export type Side = Exclude<PaneName, 'main'>
export const mainMin = 28
const usual: Record<Side, Measure> = { list: { size: 20, min: 14, max: 32 }, side: { size: 22, min: 16, max: 36 } }

export function measureOf(name: Side, pane: SizedPane): Measure {
  const { size = usual[name].size, min = Math.min(usual[name].min, size), max = Math.max(usual[name].max, size) } = pane
  return { size, min, max }
}

/**
 * Measured by the sizes they begin with, never by what somebody dragged, so that dragging changes nothing
 * of what stands beside what. Before one lies over the main one all have their size; before one is alone
 * the last two are down to their least.
 */
export function roomOf(width: number, main: number, panes: { [name in Side]?: Pick<Measure, 'size' | 'min'> | undefined }, over: Side): Room {
  // Not measured yet, or not laid out.
  if (width <= 0) return 'wide'
  const beside = panes[over === 'side' ? 'list' : 'side']
  const least = main + (beside?.min ?? 0)
  const covers = panes[over]
  if (!covers) return width >= least ? 'wide' : 'narrow'
  return width >= main + (beside?.size ?? 0) + covers.size ? 'wide' : width >= least ? 'medium' : 'narrow'
}

/** How wide the ones beside the main one are: as wanted, within their limits, and so that it keeps its least. The last gives way first. */
export function widthsOf(width: number, main: number, beside: readonly (Omit<Measure, 'size'> & { name: Side; want: number })[]): Record<Side, number> {
  const widths: Record<Side, number> = { list: 0, side: 0 }
  for (const { name, want, min, max } of beside) widths[name] = Math.min(max, Math.max(min, want))
  let over = width <= 0 ? 0 : widths.list + widths.side + main - width
  for (const { name, min } of [...beside].reverse()) {
    if (over <= 0) break
    const less = Math.min(over, widths[name] - min)
    widths[name] -= less
    over -= less
  }
  return widths
}

/** What a head has besides its own: the ways to the others. */
export interface Ways {
  /** Back to this one, which it took the place of. */
  back?: PaneName | undefined
  /** Gets the list back. */
  list?: boolean | undefined
  /** Goes to the side one. */
  side?: boolean | undefined
  close?: boolean | undefined
  fold?: boolean | undefined
}
export interface PanesContext {
  labelOf: (name: PaneName) => string
  waysOf: (name: PaneName) => Ways
  open: (name: PaneName) => void
  close: (name: PaneName) => void
}
export const panesKey: InjectionKey<PanesContext> = Symbol('panes')
/** Which pane a head stands in, and that it is there. */
export const paneKey: InjectionKey<{ name: PaneName; head: () => () => void }> = Symbol('pane')
