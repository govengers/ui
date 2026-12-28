// Words that stand in a TokenField before they are its values: a new one that the server makes, a
// pasted list that it looks up. They are tokens at once, and the text is free for the next word.
import { shallowRef, type Ref } from 'vue'
import type { ListOption } from '../listbox'

export interface Coming { key: string; label: string }

/** `missed`: the words nobody knows or that could not be made, and why. */
export function useComing(done: (found: ListOption[]) => void, missed: (words: string[], why: unknown) => void): { coming: Readonly<Ref<readonly Coming[]>>; bring: (words: readonly string[], ask: (word: string) => Promise<ListOption | undefined>) => Promise<void> } {
  const coming = shallowRef<readonly Coming[]>([])
  let count = 0
  return {
    coming,
    /** They become values together, in the order they were written, when the last answer is there. */
    async bring(words, ask) {
      const own = words.map((label) => ({ key: `coming-${count++}`, label }))
      coming.value = [...coming.value, ...own]
      const answers = await Promise.allSettled(words.map(ask))
      coming.value = coming.value.filter((each) => !own.includes(each))
      done(answers.flatMap((answer) => (answer.status === 'fulfilled' && answer.value ? [answer.value] : [])))
      const lost = words.filter((_, at) => answers[at]!.status === 'rejected' || !(answers[at] as PromiseFulfilledResult<unknown>).value)
      if (lost.length > 0) missed(lost, answers.find((answer) => answer.status === 'rejected')?.reason)
    },
  }
}
