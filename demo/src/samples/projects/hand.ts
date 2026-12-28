// What somebody holds in the hand, for a heading that says what would follow from it. Put down, it stays
// said until the server has answered and the read has it: otherwise the old sentence would come back for a
// moment between the two.
import { ref, shallowRef, watch, type ShallowRef } from 'vue'

export interface Hand<Held> {
  inHand: Readonly<ShallowRef<Held | undefined>>
  /** For `@preview` of Lanes and LoadGrid: undefined when it was put down. */
  hold(held: Held | undefined): void
  /** Around the call that saves what was put down. */
  save<Answer>(call: () => Promise<Answer>): Promise<Answer>
}
/** Longer than the read needs to follow the answer, in ms. */
const follows = 1000

export function useHand<Held>(read: () => unknown): Hand<Held> {
  const inHand = shallowRef<Held>()
  const saving = ref(0)
  async function save<Answer>(call: () => Promise<Answer>): Promise<Answer> {
    const mine = inHand.value
    let came = (): void => undefined
    const news = new Promise<void>((resolve) => { came = resolve })
    const stop = watch(read, came)
    saving.value += 1
    try {
      const answer = await call()
      const timer = setTimeout(came, follows)
      void news.then(() => clearTimeout(timer))
      if (answer !== undefined) await news
      return answer
    } finally {
      stop()
      saving.value -= 1
      // Something else may be in the hand by now.
      if (inHand.value === mine) inHand.value = undefined
    }
  }
  return { inHand, save, hold: (held) => { if (held !== undefined || saving.value === 0) inHand.value = held } }
}
