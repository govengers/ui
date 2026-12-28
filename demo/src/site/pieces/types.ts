import type { Component } from 'vue'
import type { PageExample, Piece } from '../../../../scripts/pieces/data'

export type { Attribute, CopyStep, Entry, PageExample, PageProp, Piece, Target } from '../../../../scripts/pieces/data'

/** An example with the component that shows it. */
export interface LiveExample extends PageExample { load: () => Promise<{ default: Component }> }
/** What `virtual:piece/<path>` holds: everything on the page of a piece. */
export interface PageModule { piece: Omit<Piece, 'examples'>; examples: LiveExample[] }
