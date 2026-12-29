// context: what every cell of one LoadGrid shares. Provided once, so that a cell is drawn anew only when
// its own things change.
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { LoadItem, LoadPlace } from './load'

export interface LoadContext {
  /** The amount a strip is as long as. */
  reach: ComputedRef<number>
  /** About how long one is, in px. */
  strip: Ref<number>
  /** An amount as text, with its unit where `unit`. */
  say: (amount: number, unit?: boolean) => string
  /** What a thing takes, or that nobody has said it yet. */
  sayOf: (item: LoadItem) => string
  /** "Lena Aldermann, This week". */
  placeName: (place: LoadPlace) => string
  /** All of it in one sentence, for who cannot see how long it is. */
  sentence: (item: LoadItem) => string
  /** What makes it movable; nothing for one that is held. */
  bind: (item: LoadItem) => Record<string, unknown>
  movable: (item: LoadItem) => boolean
  press: (item: LoadItem, event?: MouseEvent) => void
  /** Lists what stands in a cell, by name: for what is too short to have one. */
  list: (row: string, period: string, anchor: HTMLElement) => void
  /** The one tab stop. */
  stop: ComputedRef<string | undefined>
  /** In the hand, and how it was lifted. */
  lifted: ComputedRef<{ id: string; by: 'pointer' | 'keyboard'; refused: boolean } | undefined>
  selected: () => string | undefined
  marked: () => ReadonlySet<string> | undefined
  open: Ref<string | undefined>
}
export const loadKey: InjectionKey<LoadContext> = Symbol('load')
