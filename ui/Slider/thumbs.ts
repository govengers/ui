// thumbs: what a pointer or a key does to the one or two range inputs of a Slider, where the browser
// alone is not enough: one thumb stops at the other, two on one place can be drawn apart either way, a
// swipe that became a scroll takes nothing with it, and a key that is held down rests once.
import { nextTick } from 'vue'

type Range = number | readonly [number, number]

export interface Thumbs<Value extends Range> {
  /** The model. */
  now: () => Value
  /** Its one or two numbers, the lower one first. */
  values: () => readonly number[]
  /** It moves. */
  move: (value: Value) => void
  /** It rests. */
  rest: (value: Value) => void
  /** Puts the inputs where the model is. */
  settle: () => void
}

export function useThumbs<Value extends Range>({ now, values, move, rest, settle }: Thumbs<Value>) {
  /** What stood there when the pointer took hold, and what the person has made of it since. */
  let held: Value | undefined
  let made: Value | undefined
  /** Where both thumbs lay then, if on one place: whichever was hit, the way it is drawn says which one is meant. */
  let joint: number | undefined
  let key = false
  let waits = false

  /** What the input of this thumb says. */
  function read(index: number, { target }: Event): Value {
    const value = (target as HTMLInputElement).valueAsNumber
    const all = values()
    if (all.length === 1) return value as Value
    if (joint !== undefined) return [Math.min(value, joint), Math.max(value, joint)] as unknown as Value
    const other = all[1 - index]!
    return (index === 0 ? [Math.min(value, other), other] : [other, Math.max(value, other)]) as unknown as Value
  }
  /** It rests where the model is, once the page has had its turn. */
  async function letGo(): Promise<void> {
    key = false
    if (!waits) return
    waits = false
    await nextTick()
    rest(now())
  }

  return {
    /** A pointer goes down. */
    take(): void {
      held = now()
      made = undefined
      const [from, to] = values()
      joint = from === to ? from : undefined
    },
    async moved(index: number, event: Event): Promise<void> {
      made = read(index, event)
      move(made)
      await nextTick()
      settle()
    },
    /** In the next task: Firefox moves the thumb once more after the pointer went up. */
    release(): void {
      setTimeout(() => (joint = undefined))
    },
    /** The browser has made a scroll of it: what it moved goes back, unless somebody else has set another value meanwhile. */
    takeBack(): void {
      joint = undefined
      if (held !== undefined && made !== undefined && String(made) === String(now())) move(held)
    },
    press(): void {
      key = true
    },
    letGo,
    /** The browser says `change` for every step of a key that is held down: it rests when the key is let go. */
    rest(): void {
      waits = true
      if (!key) void letGo()
    },
  }
}
