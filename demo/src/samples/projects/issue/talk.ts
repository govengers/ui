// What somebody writes on the issue that is open: the next word, and its title and text while they are
// changed. The buttons stand in the head of the page and at the foot of the pane, the fields between
// them; an answer that needs a word (sending it back, declining it) finds it here and asks for it here.
import { inject, provide, reactive, type InjectionKey } from 'vue'

export interface Talk {
  word: string
  /** Why the word is needed, said at its field. */
  missing: string
  /** The field somebody opened to change; null while title and text are read. */
  editing: 'title' | 'text' | null
  /** Puts the caret into the field for the word and says what is missing. */
  ask: (what?: string) => void
  /** The field itself, while it is there. */
  field: { focus: () => void } | undefined
}

const key: InjectionKey<Talk> = Symbol('talk')

export function provideTalk(): Talk {
  const talk: Talk = reactive({
    word: '', missing: '', editing: null, field: undefined,
    ask(what = '') {
      talk.missing = what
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
