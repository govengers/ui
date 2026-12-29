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
  /** What stood there when the pointer took hold. */
  let held: Value | undefined
  /** What stood there before the first move since it last rested, and what the page has made of the last one. */
  let before: string | undefined
  let stood: string | undefined
  /** Where both thumbs lay then, if on one place: whichever was hit, the way it is drawn says which one is meant. */
  let joint: number | undefined
  let key = false
  let waits = false

  /** From here on it is this value that is moved, and that a scroll gives back. */
  function grasp(): void {
    held = now()
    before = undefined
    stood = String(held)
    const [from, to] = values()
    joint = from === to ? from : undefined
  }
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
    const stands = String(now())
    // Nothing to save: it is where it was, or somebody else has set it meanwhile.
    if (before !== undefined && stands !== before && stands === stood) rest(now())
    before = stood = undefined
  }

  return {
    /** A pointer goes down. */
    take: grasp,
    async moved(index: number, event: Event): Promise<void> {
      // Set from elsewhere since the last move: that is what counts from here on.
      if (stood !== undefined && stood !== String(now())) grasp()
      before ??= String(now())
      stood = undefined
      move(read(index, event))
      await nextTick()
      stood = String(now())
      settle()
    },
    /** In the next task: Firefox moves the thumb once more after the pointer went up. */
    release(): void {
      setTimeout(() => (joint = undefined))
    },
    /** The browser has made a scroll of it: what it moved goes back, unless somebody else has set another value meanwhile. */
    takeBack(): void {
      joint = undefined
      if (held !== undefined && before !== undefined && stood === String(now())) move(held)
      before = stood = undefined
    },
    press(): void {
      key = true
    },
    /** A word under the track is pressed: the nearer thumb goes to exactly that value and rests there. */
    async pick(value: number): Promise<number> {
      const all = values()
      const index = all.length === 1 || value - all[0]! < all[1]! - value ? 0 : 1
      const was = String(now())
      if (all[index] === value) return index
      move((all.length === 1 ? value : index === 0 ? [value, all[1]] : [all[0], value]) as unknown as Value)
      await nextTick()
      if (String(now()) !== was) rest(now())
      return index
    },
    letGo,
    /** The browser says `change` for every step of a key that is held down: it rests when the key is let go. */
    rest(): void {
      waits = true
      if (!key) void letGo()
    },
  }
}
