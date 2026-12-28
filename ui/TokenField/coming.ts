// Words that stand in a TokenField before they are its values: a new one that the server makes, a
// pasted list that it looks up. They are tokens at once, and the text is free for the next word.
import { onScopeDispose, shallowRef, type Ref } from 'vue'
import type { ListOption } from '../listbox'

export interface Coming { key: string; label: string }

/** `missed`: the words nobody knows or that could not be made, and why. */
export function useComing(done: (found: ListOption[]) => void, missed: (words: string[], why: unknown) => void): {
  coming: Readonly<Ref<readonly Coming[]>>
  bring: (words: readonly string[], ask: (word: string, signal: AbortSignal) => Promise<ListOption | undefined>) => Promise<void>
  /** They were meant for a value that is no longer there: whatever is still answered changes nothing. */
  forget: () => void
} {
  const coming = shallowRef<readonly Coming[]>([])
  let count = 0
  let controller = new AbortController()
  const forget = (): void => {
    controller.abort()
    controller = new AbortController()
    coming.value = []
  }
  onScopeDispose(forget)
  return {
    coming,
    forget,
    /** They become values together, in the order they were written, when the last answer is there. */
    async bring(words, ask) {
      const { signal } = controller
      const own = words.map((label) => ({ key: `coming-${count++}`, label }))
      coming.value = [...coming.value, ...own]
      const answers = await Promise.allSettled(words.map((word) => ask(word, signal)))
      if (signal.aborted) return
      coming.value = coming.value.filter((each) => !own.includes(each))
      done(answers.flatMap((answer) => (answer.status === 'fulfilled' && answer.value ? [answer.value] : [])))
      const lost = words.filter((_, at) => answers[at]!.status === 'rejected' || !(answers[at] as PromiseFulfilledResult<unknown>).value)
      if (lost.length > 0) missed(lost, answers.find((answer) => answer.status === 'rejected')?.reason)
    },
  }
}
