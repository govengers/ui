// Words of a TokenField or a ValuePicker of several before they are values: a new one that the server
// makes, one that was taken before the list was there, a pasted list that is looked up. They are shown at
// once, and the text is free for the next word.
import { onScopeDispose, shallowRef, type Ref } from 'vue'
import { foldName, type ListOption } from '../listbox'
import type { OptionCreate } from './options'

export interface Coming { key: string; label: string }

/** The value that `make` answers for a word that is on its way: there is nothing to take yet. */
export const unmade = ' unmade'

/** `missed`: the words nobody knows or that could not be made, and why. */
export function useComing(done: (found: ListOption[]) => void, missed: (words: string[], why: unknown) => void): {
  coming: Readonly<Ref<readonly Coming[]>>
  bring: (words: readonly string[], ask: (word: string, signal: AbortSignal) => Promise<ListOption | undefined>) => Promise<void>
  /** For the `create` of a list that does not wait for it: what the page knows at once, else `unmade`. */
  make: (word: string, create: OptionCreate) => ListOption | Promise<ListOption>
  /** They were meant for a value that is no longer there: whatever is still answered changes nothing. */
  forget: () => void
} {
  const coming = shallowRef<readonly Coming[]>([])
  let count = 0
  let controller = new AbortController()
  let before = Promise.resolve()
  const forget = (): void => {
    controller.abort()
    controller = new AbortController()
    coming.value = []
    // What comes next does not wait for them.
    before = Promise.resolve()
  }
  onScopeDispose(forget)
  /** They become values in the order they were written, whatever the server answers first. */
  async function bring(words: readonly string[], ask: (word: string, signal: AbortSignal) => Promise<ListOption | undefined>): Promise<void> {
    const { signal } = controller
    const own = words.map((label) => ({ key: `coming-${count++}`, label }))
    coming.value = [...coming.value, ...own]
    const earlier = before
    const asked = Promise.allSettled(words.map((word) => ask(word, signal)))
    before = asked.then(() => earlier)
    const answers = await asked
    await earlier
    if (signal.aborted) return
    coming.value = coming.value.filter((each) => !own.includes(each))
    const found = answers.flatMap((answer) => (answer.status === 'fulfilled' && answer.value ? [answer.value] : []))
    if (found.length > 0) done(found)
    const lost = words.filter((_, at) => answers[at]!.status === 'rejected' || !(answers[at] as PromiseFulfilledResult<unknown>).value)
    if (lost.length > 0) missed(lost, answers.find((answer) => answer.status === 'rejected')?.reason)
  }
  return {
    coming,
    forget,
    bring,
    make(word, create) {
      if (coming.value.some(({ label }) => foldName(label) === foldName(word))) return { value: unmade, label: word }
      const made = create(word)
      if (!(made instanceof Promise)) return made
      void bring([word], () => made)
      return { value: unmade, label: word }
    },
  }
}
