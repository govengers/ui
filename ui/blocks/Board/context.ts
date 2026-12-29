// What a Board gives its columns and cards: one object that never changes, so that a card is drawn
// again only when something about that card did.
import type { ComputedRef, Ref, ShallowRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { Drag } from '../../drag'
import type { MenuEntry } from '../../Menu/menu'
import type { BoardColumn, CardFacts, Target } from './board'
import type { NewCards } from './newcards'

export interface BoardContext<Item> {
  uid: string
  drag: Drag<Target>
  /** What stands on the card. */
  nameOf: (item: Item) => string
  /** The same with its number, where two have one title: what is said of it, and the names of its controls. */
  calledOf: (item: Item) => string
  linkOf: (item: Item) => RouteLocationRaw | undefined
  factsOf: (item: Item) => CardFacts | undefined
  /** The cards have numbers: a new one has none yet, and its room for one. */
  numbered: ComputedRef<boolean>
  /** The menu of a card, made when somebody comes near it. */
  menuOf: (item: Item) => MenuEntry[]
  /** The card that is open beside the board. */
  current: ComputedRef<string | undefined>
  /** The card whose menu was opened on it with the right button. */
  marked: ComputedRef<string | undefined>
  /** The one card per column that Tab stops at; the arrows go to the others. */
  stops: Ref<ReadonlySet<string>> | ShallowRef<ReadonlySet<string>>
  sumOf: (items: Item[], column: BoardColumn) => string | undefined
  /** Cards can be made here: every column has a plus. */
  creates: ComputedRef<boolean>
  fresh: NewCards
  createLabel: ComputedRef<string>
}
