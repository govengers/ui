// context: what every cell of one LoadGrid shares. Provided once, so that a cell is drawn anew only when
// its own things change.
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { LoadItem, LoadMove } from './load'

export interface LoadContext {
  /** The amount a strip is as long as. */
  reach: ComputedRef<number>
  /** An amount as text, with its unit where `unit`. */
  say: (amount: number, unit?: boolean) => string
  /** All of it in one sentence, for who cannot see how long it is. */
  sentence: (item: LoadItem) => string
  /** What makes it movable; nothing for one that is held. */
  bind: (id: string) => Record<string, unknown>
  movable: (item: LoadItem) => boolean
  press: (item: LoadItem, anchor: HTMLElement) => void
  /** The one tab stop. */
  stop: ComputedRef<string | undefined>
  /** In the hand, and how it was lifted. */
  lifted: ComputedRef<{ id: string; by: 'pointer' | 'keyboard'; amount: number; refused: boolean; move: LoadMove } | undefined>
  selected: () => string | undefined
  marked: () => ReadonlySet<string> | undefined
  open: Ref<string | undefined>
}
export const loadKey: InjectionKey<LoadContext> = Symbol('load')
