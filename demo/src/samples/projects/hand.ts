// What somebody holds in the hand, for a heading that says what would follow from it. Put down, it stays
// said until the server has answered and the read has it: otherwise the old sentence would come back for a
// moment between the two. Several may be on their way, and the next one can be in the hand meanwhile.
import { computed, shallowRef, watch, type ComputedRef } from 'vue'

export interface Hand<Thing> {
  /** What is in the hand before what is on its way, the newest first: of two for the same thing the first one counts. */
  inHand: ComputedRef<readonly Thing[] | undefined>
  /** For `@preview` of Lanes and LoadGrid: undefined when it was put down. */
  hold(things: readonly Thing[] | undefined): void
  /** Around the call that saves what was put down. */
  save<Answer>(call: () => Promise<Answer>): Promise<Answer>
}
/** Longer than the read needs to follow the answer, in ms. */
const follows = 1000

export function useHand<Thing>(read: () => unknown): Hand<Thing> {
  const held = shallowRef<readonly Thing[]>()
  const underway = shallowRef<readonly (readonly Thing[])[]>([])
  const inHand = computed(() => (held.value === undefined && underway.value.length === 0 ? undefined : [held.value ?? [], ...underway.value].flat()))
  async function save<Answer>(call: () => Promise<Answer>): Promise<Answer> {
    const mine = [...held.value ?? []]
    held.value = undefined
    underway.value = [mine, ...underway.value]
    let came = (): void => undefined
    const news = new Promise<void>((resolve) => { came = resolve })
    const stop = watch(read, came)
    try {
      const answer = await call()
      const timer = setTimeout(came, follows)
      void news.then(() => clearTimeout(timer))
      if (answer !== undefined) await news
      return answer
    } finally {
      stop()
      underway.value = underway.value.filter((each) => each !== mine)
    }
  }
  return { inHand, save, hold: (things) => { held.value = things } }
}
