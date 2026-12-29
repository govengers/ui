declare module 'virtual:catalog' {
  import type { Elsewhere, LookColours, Piece } from './catalog-types'
  /** Every piece, page and pattern, in the order of the groups. */
  export const pieces: Piece[]
  export const elsewhere: Elsewhere[]
  /** By the id of the sample application: the components it imports, the most used first. */
  export const madeWith: Record<string, string[]>
  /** By the name of the preset; a look derived from a brand is not in it. */
  export const lookColours: Record<string, LookColours>
}
