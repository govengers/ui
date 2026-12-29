// What somebody writes on the issue that is open: the next word, and its title and text while they are
// changed. The buttons stand in the head of the page and at the foot of the pane, the fields between
// them; an answer that needs a word (sending it back, declining it) finds it here and asks for it here. Then
// the word is that answer, however it is sent: by Enter in the field as well as by the Button.
import { inject, provide, reactive, type InjectionKey } from 'vue'
import type { Acceptance } from '../server/reads'

/** An answer that waits for its word. */
export interface Pending {
  /** Why the word is needed, said at its field. */
  asks: string
  /** The call it sends. */
  action: string
  /** Rejects when the server refuses. */
  send: (word: string) => Promise<unknown>
}
export interface Talk {
  word: string
  /** What the next word is for; undefined: it is a comment. */
  pending: Pending | undefined
  /** What a report that is open is accepted with (AcceptFields). */
  given: Acceptance | undefined
  /** The field somebody opened to change; null while title and text are read. */
  editing: 'title' | 'text' | null
  /** Puts the caret into the field for the word. */
  ask: (pending?: Pending) => void
  /** The field itself, while it is there. */
  field: { focus: () => void } | undefined
}

const key: InjectionKey<Talk> = Symbol('talk')

export function provideTalk(): Talk {
  const talk: Talk = reactive({
    word: '', pending: undefined, given: undefined, editing: null, field: undefined,
    ask(pending) {
      talk.pending = pending
      talk.field?.focus()
    },
  })
  provide(key, talk)
  return talk
}

export function useTalk(): Talk {
  const talk = inject(key, undefined)
  if (talk === undefined) throw new Error('useTalk() found none: call provideTalk() in the page')
  return talk
}
