// What a Board gives its columns and cards: one object that never changes, so that a card is drawn
// again only when something about that card did.
import type { ComputedRef, Ref, ShallowRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { Drag } from '../../drag'
import type { MenuEntry } from '../../Menu/menu'
import type { BoardColumn, CardFacts, Target } from './board'

export interface BoardContext<Item> {
  uid: string
  drag: Drag<Target>
  nameOf: (item: Item) => string
  linkOf: (item: Item) => RouteLocationRaw | undefined
  factsOf: (item: Item) => CardFacts | undefined
  /** The menu of a card, made when somebody comes near it. */
  menuOf: (item: Item) => MenuEntry[]
  /** The card that is open beside the board. */
  current: ComputedRef<string | undefined>
  /** The card whose menu was opened on it with the right button. */
  marked: ComputedRef<string | undefined>
  /** The one card per column that Tab stops at; the arrows go to the others. */
  stops: Ref<ReadonlySet<string>> | ShallowRef<ReadonlySet<string>>
  sumOf: (items: Item[], column: BoardColumn) => string | undefined
  /** Makes a card at the top of a column; undefined: this board makes none. */
  create: ComputedRef<((title: string, column: BoardColumn) => Promise<void>) | undefined>
  createLabel: ComputedRef<string>
}
