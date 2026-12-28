// The shapes of `virtual:catalog` (demo/plugins/catalog.ts).
import type { Group } from '../../../scripts/cards'

export interface Piece {
  name: string
  /** Its page: `/ui/Button`, `/ui/blocks/Board`, `/ui/format`, `/pages/ListPage`, `/patterns/building-a-form`. */
  to: string
  group: Group
  /** What it is, in at most 110 characters. */
  line: string
  /** Other words people say for it. */
  intent: string[]
  /** Reads live data over livewire. */
  live: boolean
}

/** Something people look for that is not in the collection. */
export interface Elsewhere {
  words: string[]
  /** What to take instead. */
  use: string
  /** The pieces that sentence names. */
  pieces: string[]
}

/** Values for CSS, each a `light-dark()` pair. */
export interface LookColours { /** The corners of its small picture, to the scale of its cards. */ round: string; ground: string; surface: string; line: string; ink: string; muted: string; accent: string; nav: string; current: string; here: string; chrome: string }
