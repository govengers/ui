// What goes along with a message that has not gone out: the passage it is about, a run, a source. The Composer keeps its
// words, this what they are about. Or the words come back alone, and mean something else.
import { ref, watch, type Ref } from 'vue'
import type { ComposerChip } from '../../../../../ui/blocks/Composer/composer'
import type { State } from '../model'
import { find } from '../rules/tables'

/** What was typed to a conversation or a document that is not there would come back in the next one that gets its number. */
export function dropStrays(state: State): void {
  for (const key of Object.keys(sessionStorage)) {
    const id = /tillerway\.([TD]-\d+)/.exec(key)?.[1]
    if (id !== undefined && find(state, 'threads', id) === undefined && find(state, 'docs', id) === undefined) sessionStorage.removeItem(key)
  }
}
/** The chips of the draft under this key; what is not there any more (`still`) does not come back. The component has a `:key` of its conversation. */
export function useAlong(key: string, still: (chip: ComposerChip) => boolean = () => true): Ref<readonly ComposerChip[]> {
  const at = `${key}.along`
  const kept = JSON.parse(sessionStorage.getItem(at) ?? '[]') as ComposerChip[]
  const chips = ref<readonly ComposerChip[]>(kept.filter(still))
  watch(chips, (now) => {
    if (now.length === 0) sessionStorage.removeItem(at)
    else sessionStorage.setItem(at, JSON.stringify(now))
  })
  return chips
}
