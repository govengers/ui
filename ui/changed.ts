// changed: shows a person what their own action did to a value elsewhere on the page: the quantity is
// typed here, the total changes there. A value that changes because somebody else did something, or
// because it was only just loaded, stays quiet: a page that lights up by itself is noise.
import { nextTick, onScopeDispose, readonly, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/** How long a change is shown, in ms. */
const shown = 1500
/** After a call was answered, what it changed may still be on its way as a push, in ms. */
const onItsWay = 500
/** A call that hangs, or a long upload, does not claim everything that happens meanwhile, in ms. */
const longest = 10_000

/** The acts that still run. */
const acts = new Set<symbol>()

/**
 * Marks what the person did: every value that changes in `act`, or until the promise it returns was
 * answered (10 s at most), is their change. `useSubmit` and `useUndo` do it for their calls.
 */
export function own<T>(act: () => T): T {
  const mark = Symbol()
  acts.add(mark)
  const end = (): void => void acts.delete(mark)
  let result: T
  try {
    result = act()
  } catch (failure) {
    end()
    throw failure
  }
  if (result instanceof Promise) {
    const later = (): void => void setTimeout(end, onItsWay)
    setTimeout(end, longest)
    result.then(later, later)
  } else void nextTick(end) // Watchers run with the next flush; it still belongs to the act.
  return result
}

/** Whether what changes at this moment is the person's own doing: for a list that lets it in at once. */
export const isOwn = (): boolean => acts.size > 0

/** Forgets what is still under way: a test does it, so that a call of the one before is not the person's. */
export const disown = (): void => acts.clear()

export type Comparable = string | number | bigint | boolean | null | undefined

export interface Changed<T> {
  /** For the class: `:class="{ 'ui-changed': changed }"`. False for one frame when it changes again, so that the class plays again. */
  changed: Readonly<Ref<boolean>>
  /** What it was before the person began, as long as that is shown: for "+2 items". Undefined otherwise. */
  before: Readonly<Ref<T | undefined>>
}

/** Watches one value and is true for a moment after the person's own act changed it. */
export function useChanged<T extends Comparable>(value: MaybeRefOrGetter<T>): Changed<T> {
  const changed = ref(false)
  const before = shallowRef<T>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let frame = 0
  let began: T | undefined

  function stop(): void {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    timer = undefined
    changed.value = false
    before.value = undefined
  }

  watch(() => toValue(value), (after, previous) => {
    // Somebody else's: what is still shown would now be wrong.
    if (!isOwn()) return stop()
    if (timer === undefined) began = previous
    // Changed there and back: the change shows, but there is no difference.
    before.value = Object.is(began, after) ? undefined : began
    clearTimeout(timer)
    timer = setTimeout(stop, shown)
    if (!changed.value) changed.value = true
    else {
      changed.value = false
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => (changed.value = true))
    }
  })
  onScopeDispose(stop)
  return { changed: readonly(changed), before }
}
