// What the bar and the application say to each other. The application runs in a document of its own
// inside the frame: only so do its media queries, its phone layout and its sticky heads answer to
// the width the bar gives it. The application owns the state, the bar asks and shows what is told.
import type { Theme } from '../../../ui/theme'
import type { Density, Showing } from './sample'

/** The application tells: after every change, the first time when it stands on the screen. */
export interface Told {
  kind: 'told'
  /** Its address, without the bar's keys. */
  path: string
  title: string
  look: string
  /** The look that was asked for last and did not arrive. */
  missed?: string | undefined
  theme: Theme
  density: Density
  show: Showing
  /** `none`: this sample has no story. */
  story: 'none' | 'ready' | 'running'
}

/** The bar asks. */
export interface Asked {
  kind: 'asked'
  look?: string
  theme?: Theme
  density?: Density
  show?: Showing
  story?: 'start' | 'stop'
  startOver?: true
  /** Another view of the application, in place: no new document and no step back in the browser's history. */
  path?: string
  /** Tokens on top of the look, as a stylesheet; empty takes them away. */
  tokens?: string
}

/** Hears the other document only: same origin, that window. The answer stops it. */
export function hear<Message extends Told | Asked>(kind: Message['kind'], other: () => Window | null | undefined, run: (message: Message) => void): () => void {
  const listen = (event: MessageEvent<unknown>): void => {
    if (event.origin !== location.origin || event.source !== other()) return
    const message = event.data as Partial<Message> | null
    if (typeof message === 'object' && message?.kind === kind) run(message as Message)
  }
  window.addEventListener('message', listen)
  return () => window.removeEventListener('message', listen)
}

export function say(other: Window | null | undefined, message: Told | Asked): void {
  other?.postMessage(message, location.origin)
}
