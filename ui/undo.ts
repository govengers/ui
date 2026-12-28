// undo: everything that can be reversed happens at once and can be taken back; asking first is for the
// rest. A change brings its way back with it. The last one is offered in a toast, all of them answer to
// Ctrl or Cmd and Z, one press per change however many rows it moved.
import { computed, inject, nextTick, onScopeDispose, provide, shallowReactive, shallowRef, watch, type ComputedRef, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from './changed'
import { rememberFocus } from './focus'
import { topModal } from './modal'
import { useShortcuts } from './shortcuts'
import { errorText, isTemporary } from './submit'
import { dismiss, toast } from './Toast/toast'

export interface Change<T> {
  /** What happened, as the toast says it: "6 receipts archived". */
  text: string
  /** Does it; also again after it was taken back, so it must not lead anywhere or close anything. */
  do: () => T
  /** Takes it back, with what `do` answered: the ids it created, the rows as they were. */
  undo: (result: Awaited<T>) => unknown
  /** True once it can no longer be taken back, because what it changed has moved on: the confirmed order was paid. Then its offer goes, and the keys pass over it. */
  over?: (() => boolean) | undefined
  /** When `do` fails: `toast` (default) says what was not done and why, and offers another try; `throw` hands it to the caller, as inside `useSubmit`. */
  onFailure?: 'toast' | 'throw' | undefined
}

export interface Undo {
  /** Does something that can be taken back. True when it went through. */
  change: <T>(change: Change<T>) => Promise<boolean>
  undo: () => Promise<void>
  redo: () => Promise<void>
  /** The text of what `undo` would take back, or undefined: for a button and its name. */
  undoable: ComputedRef<string | undefined>
  redoable: ComputedRef<string | undefined>
  /** Forgets all of it: what came before can no longer be taken back (a month was closed, somebody signed out). */
  clear: () => void
}

/** A change that went through, with what it answered. */
interface Step { text: string; forward: () => unknown; back: () => unknown; over: () => boolean; modal: HTMLElement | null }

/** Long enough to read and reach it; the keys work after it, too. In ms. */
const offered = 10_000
/** Nobody goes back further; the way back holds on to the rows as they were. */
const kept = 50

const undoKey: InjectionKey<Undo> = Symbol('undo')

/** Once, in the application's root component: one history for everything below it, and its keys. */
export function provideUndo(): Undo {
  const { t } = useI18n()
  const done = shallowReactive<Step[]>([])
  const undone = shallowReactive<Step[]>([])
  const running = new Set<Promise<unknown>>()
  let queue: Promise<void> = Promise.resolve()
  let changes = 0
  let shown: number | undefined
  /** The change the toast that stands there is about. */
  let about: Step | undefined
  let gone = false

  /** One at a time: an offer that was overtaken would take back something else than it says. */
  function say(message: string, offer?: { label: string; run: () => unknown }, failed = false): void {
    if (gone) return
    about = undefined
    const action = offer && { label: offer.label, run: () => void offer.run() }
    shown = toast({ key: 'undo', message, action, ...(failed ? { variant: 'danger' } : { duration: offered }) })
  }
  /** With another try where that can help. */
  function sayFailed(message: string, failure: unknown, again: () => unknown): void {
    say(message, isTemporary(failure) ? { label: t('ui.retry'), run: again } : undefined, true)
  }
  function offerUndo(step: Step): void {
    say(step.text, { label: t('ui.undo'), run: () => move('back', step) })
    about = step
  }
  const offerRedo = (step: Step): void => say(t('ui.undone', { change: step.text }), { label: t('ui.redo'), run: () => move('forward', step) })

  async function change<T>(wanted: Change<T>): Promise<boolean> {
    const modal = topModal.value
    // The row that was archived takes the pressed button with it.
    const back = rememberFocus()
    const call = attempt(wanted.do)
    running.add(call)
    let result: Awaited<T>
    try {
      result = await call
    } catch (failure) {
      if (wanted.onFailure === 'throw') throw failure
      const reason = errorText(failure, t)
      // A text that comes with the answer is not there yet: then the reason stands alone.
      sayFailed(wanted.text === '' ? reason : t('ui.changeFailed', { change: wanted.text, reason }), failure, () => change(wanted))
      return false
    } finally {
      running.delete(call)
      void nextTick(back)
    }
    const step: Step = {
      // Read each time it is said: a text that comes with an answer is another one when it is taken back or done again.
      get text() {
        return wanted.text
      },
      forward: async () => void (result = await attempt(wanted.do)),
      back: () => attempt(() => wanted.undo(result)),
      over: wanted.over ?? (() => false),
      modal,
    }
    changes += 1
    done.push(step)
    if (done.length > kept) done.shift()
    // Something new was done: what was taken back before belongs to a past that did not happen.
    undone.length = 0
    offerUndo(step)
    return true
  }

  const moving = shallowRef<Step>()
  /**
   * The last step of one pile goes its way and lands on the other. Three presses are three steps, one after the other. An offer
   * names its step: that one goes, whatever was begun since, or nothing when it is gone.
   */
  function move(way: 'back' | 'forward', named?: Step): Promise<void> {
    const [from, to] = way === 'back' ? [done, undone] : [undone, done]
    const job = async (): Promise<void> => {
      // A change that is still on its way is the last one as soon as it arrives.
      if (!named) await Promise.allSettled(running)
      const step = named ?? from.at(-1)
      if (!step || !from.includes(step)) return
      const before = changes
      moving.value = step
      try {
        await step[way]()
      } catch (failure) {
        // The server said no and would say it again; the steps before this one are still good.
        if (!isTemporary(failure)) drop(from, step)
        const message = t(way === 'back' ? 'ui.undoFailed' : 'ui.redoFailed', { change: step.text, reason: errorText(failure, t) })
        return sayFailed(message, failure, () => move(way, step))
      } finally {
        moving.value = undefined
      }
      drop(from, step)
      // Overtaken by a new change on the way back: there is no way forward from here, and its own offer stands.
      if (way === 'back' && changes !== before) return
      to.push(step)
      if (way === 'back') offerRedo(step)
      else offerUndo(step)
    }
    return (queue = queue.then(job))
  }
  const undo = (): Promise<void> => move('back')
  const redo = (): Promise<void> => move('forward')

  function takeAway(): void {
    if (shown !== undefined) dismiss(shown)
    shown = about = undefined
  }
  function clear(): void {
    done.length = 0
    undone.length = 0
    takeAway()
  }
  // One that is on its way back moves the record itself: it is not over, it is being taken back.
  watch(() => done.filter((step) => step !== moving.value && step.over()), (over) => {
    for (const step of over) drop(done, step)
    if (about && over.includes(about)) takeAway()
  })

  /** Under a dialog only what was done in it: nobody sees what happens on the page behind. */
  const inSight = (step: Step | undefined): boolean => step !== undefined && (topModal.value === null || step.modal === topModal.value)
  useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
    { keys: 'mod+z', label: t('ui.undo'), run: undo, when: running.size > 0 || inSight(done.at(-1)) },
    { keys: ['mod+shift+z', 'ctrl+y'], label: t('ui.redo'), run: redo, when: inSight(undone.at(-1)) },
  ], { overModals: true })
  onScopeDispose(() => {
    gone = true
    clear()
  })

  const history: Undo = { change, undo, redo, undoable: computed(() => done.at(-1)?.text), redoable: computed(() => undone.at(-1)?.text), clear }
  provide(undoKey, history)
  return history
}

/** The history of the application this component stands in. */
export function useUndo(): Undo {
  const history = inject(undoKey, undefined)
  if (!history) throw new Error('useUndo() found no history: call provideUndo() in the setup of the application\'s root component')
  return history
}

function drop(steps: Step[], step: Step): void {
  const at = steps.indexOf(step)
  if (at >= 0) steps.splice(at, 1)
}

/** Runs it in the press itself, so that a change on the page shows at once; a throw becomes a rejection. */
async function attempt<T>(run: () => T): Promise<Awaited<T>> {
  return await own(run)
}

/**
 * One change for many: `...together(rows, archive, restore)`. All of them happen or none: when one is
 * refused, the others are taken back. The way back goes in the opposite order, and after a failure on
 * the way it goes on where it stopped.
 */
export function together<Item, T>(items: readonly Item[], act: (item: Item) => T, takeBack: (item: Item, result: Awaited<T>) => unknown): { do: () => Promise<Done<Item, T>[]>; undo: (done: Done<Item, T>[]) => Promise<void> } {
  const undo = async (done: Done<Item, T>[]): Promise<void> => {
    for (let last = done.at(-1); last; last = done.at(-1)) {
      await takeBack(last.item, last.result)
      done.pop()
    }
  }
  return {
    undo,
    do: async () => {
      const answers = await Promise.allSettled(items.map(async (item) => ({ item, result: await act(item) })))
      const done = answers.flatMap((answer) => (answer.status === 'fulfilled' ? [answer.value] : []))
      const refused = answers.find((answer) => answer.status === 'rejected')
      if (refused) {
        // What it said counts, also when that fails: the page shows what is left.
        await undo(done).catch(() => undefined)
        throw refused.reason
      }
      return done
    },
  }
}
interface Done<Item, T> { item: Item; result: Awaited<T> }
