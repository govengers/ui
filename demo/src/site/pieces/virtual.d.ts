// The modules scripts/pieces/plugin.ts makes from the cards, the demos and the code.
type ExampleModule = () => Promise<{ default: import('vue').Component }>

declare module 'virtual:pieces' {
  export const pieces: import('../../../../scripts/pieces/data').Entry[]
  /** The groups that have a piece, in the order of the site. */
  export const groups: import('../../../../scripts/cards').Group[]
  export const missing: import('../../../../scripts/not-here').Missing[]
}

declare module 'virtual:previews' {
  /** The first example of a piece, by the address of the piece. */
  export const previews: Record<string, ExampleModule>
  export const pages: Record<string, () => Promise<import('./types').PageModule>>
}

declare module 'virtual:sources' {
  /** The code of a file, coloured, by its path in the repository. */
  export const sources: Record<string, () => Promise<{ html: string }>>
}
