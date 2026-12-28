// undo: everything that can be reversed happens at once and can be taken back; asking first is for the
// rest. A change brings its way back with it. The last one is offered in a toast, all of them answer to
// Ctrl or Cmd and Z, one press per change however many rows it moved.
import { computed, inject, nextTick, onScopeDispose, provide, shallowReactive, type ComputedRef, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from './changed'
import { rememberFocus } from './focus'
import { topOpening } from './modal'
import { useShortcuts } from './shortcuts'
import { errorText, isTemporary } from './submit'
import { dismiss, toast, toasts } from './Toast/toast'

export interface Change<T> {
  /** What happened, as the toast says it: "6 receipts archived". */
  text: string
  /** What it says once that was taken back: "6 receipts restored". Without it: Undone: “6 receipts archived”. */
  undone?: string | undefined
  /** What it says when it was refused: "6 receipts could not be archived". Without it: Not done: “6 receipts archived”. The reason stands below. */
  failed?: string | undefined
  /** Does it; also again after it was taken back, so it must not lead anywhere or close anything. */
  do: () => T
  /** Takes it back, with what `do` answered: the ids it created, the rows as they were. */
  undo: (result: Awaited<T>) => unknown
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

type Side = 'done' | 'undone'

/** A change: on its way, done, or taken back. */
interface Step {
  text: string
  undone: string | undefined
  /** Where it stands. Undefined while it is on its way for the first time. */
  at: Side | undefined
  /** Where it will stand once every press so far was worked off. That is what the next press goes by. */
  side: Side
  /** The number of the last press that moved it. The highest is the last thing that was done, whatever arrives first. */
  turn: number
  /** The opening of the dialog it was done in. */
  within: object | null
  /** Settles when it arrived for the first time, or was refused. */
  came: Promise<unknown>
  /** So much of it stands, when not all of it could be done. */
  part: { n: number; all: number } | undefined
  /** Does it again. With an answer only a part of it could be done. */
  forward: () => Promise<Partly | undefined>
  back: () => Promise<unknown>
}

/** Long enough to read and reach it; the keys work after it, too. In ms. */
const offered = 10_000
/** Nobody goes back further; the way back holds on to the rows as they were. */
const kept = 50

const undoKey: InjectionKey<Undo> = Symbol('undo')

/** Once, in the application's root component: one history for everything below it, and its keys. */
export function provideUndo(): Undo {
  const { t } = useI18n()
  const steps = shallowReactive<Step[]>([])
  let queue: Promise<void> = Promise.resolve()
  let turns = 0
  /** How many changes went through. */
  let landed = 0
  let shown: number | undefined
  /** Another one with every `clear()`: what began before it belongs to a history that is forgotten. */
  let age = {}
  let gone = false

  /** One at a time: an offer that was overtaken would take back something else than it says. */
  function say(message: string, offer?: { label: string; run: () => unknown }, failed?: { detail: string | undefined }): void {
    if (gone) return
    const action = offer && { label: offer.label, run: () => void offer.run() }
    shown = toast({ key: 'undo', message, action, ...(failed ? { ...failed, variant: 'danger' } : { duration: offered }) })
  }
  /** With another try where that can help. A text that comes with the answer is not there yet: then the reason stands alone. */
  function sayFailed(message: string, failure: unknown, again?: () => unknown): void {
    const reason = errorText(failure, t)
    const offer = again && isTemporary(failure) ? { label: t('ui.retry'), run: again } : undefined
    if (message === '') say(reason, offer, { detail: undefined })
    else say(message, offer, { detail: reason })
  }
  const offerUndo = (step: Step): void => say(step.text, { label: t('ui.undo'), run: () => send(step, 'undone') })
  const offerRedo = (step: Step): void => say(step.undone ?? t('ui.undone', { change: step.text }), { label: t('ui.redo'), run: () => send(step, 'done') })
  /** A part of it stands and could not be taken back: that is a step like any other, or nobody could reach it again. */
  const nameOf = (step: Step): string => (step.part ? t('ui.changePartly', { ...step.part, change: step.text }) : step.text)
  const sayPartly = (step: Step, reason: unknown): void => say(nameOf(step), { label: t('ui.undo'), run: () => send(step, 'undone') }, { detail: errorText(reason, t) })

  async function change<T>(wanted: Change<T>): Promise<boolean> {
    // The row that was archived takes the pressed button with it.
    const back = rememberFocus()
    const began = age
    let result!: Awaited<T>
    const step: Step = shallowReactive({
      text: '',
      undone: undefined,
      at: undefined,
      side: 'done',
      turn: ++turns,
      within: topOpening.value,
      came: Promise.resolve(),
      part: undefined,
      async forward() {
        let partly: Partly | undefined
        try {
          result = await attempt(wanted.do)
        } catch (failure) {
          if (!(failure instanceof Partly)) throw failure
          partly = failure
          result = partly.left as Awaited<T>
        }
        // It may name what the answer brought: the number of the new order.
        Object.assign(step, { text: wanted.text, undone: wanted.undone, part: partly && { n: partly.left.length, all: partly.all } })
        return partly
      },
      back: () => attempt(() => wanted.undo(result)),
    })
    const going = step.forward()
    step.came = going.catch(() => drop(steps, step))
    steps.push(step)
    let partly: Partly | undefined
    try {
      partly = await going
    } catch (failure) {
      if (wanted.onFailure === 'throw') throw failure
      drop(steps, step)
      // After `clear()` nothing of before is done again.
      sayFailed(wanted.failed ?? (wanted.text && t('ui.changeFailed', { change: wanted.text })), failure, began === age ? () => change(wanted) : undefined)
      return false
    } finally {
      void nextTick(back)
    }
    if (began === age) {
      step.at = 'done'
      landed += 1
      // Something new was done: what was taken back before belongs to a past that did not happen.
      for (const other of steps.filter(({ at }) => at === 'undone')) drop(steps, other)
      const old = steps.filter(({ at }) => at === 'done').sort((one, other) => one.turn - other.turn)
      if (old.length > kept) drop(steps, old[0]!)
      if (partly) sayPartly(step, partly.reason)
      // One that took longer than what was done after it: the offer on the screen stays the one the keys mean.
      else if (last('done') === step || !toasts.some(({ id }) => id === shown)) offerUndo(step)
    }
    if (partly && wanted.onFailure === 'throw') throw partly.reason
    return !partly
  }

  /** The last one that stands on this side, or will: what a press means. Under a dialog only what was done in it: nobody sees what happens on the page behind. */
  function last(side: Side, there = false): Step | undefined {
    const top = topOpening.value
    return steps.filter((step) => step.side === side && (!there || step.at === side) && (top === null || step.within === top)).sort((one, other) => one.turn - other.turn).at(-1)
  }

  /** Presses are worked off one after the other: three of them are three steps. Which one each of them means is settled in the press. */
  function send(step: Step | undefined, to: Side): Promise<void> {
    if (!step || step.side === to || !steps.includes(step)) return Promise.resolve()
    const [began, before, turn] = [age, landed, step.turn]
    Object.assign(step, { side: to, turn: ++turns })
    return (queue = queue.then(async () => {
      await step.came
      // Refused on its way: it is gone, and with it what this press was for. The step before it stays.
      if (began === age && step.at !== to && steps.includes(step)) await move(step, to, turn, before)
    }))
  }
  /** `turn` is what it had before the press, `before` how many changes had gone through then. */
  async function move(step: Step, to: Side, turn: number, before: number): Promise<void> {
    const began = age
    let partly: Partly | undefined
    try {
      if (to === 'done') partly = await step.forward()
      else await step.back()
    } catch (failure) {
      const reason = failure instanceof Partly ? failure.reason : failure
      const change = step.text
      const message = failure instanceof Partly ? t('ui.undoPartly', { n: failure.all - failure.left.length, all: failure.all, change }) : t(to === 'done' ? 'ui.redoFailed' : 'ui.undoFailed', { change })
      // The server said no and would say it again; the steps before this one are still good.
      if (!isTemporary(reason)) drop(steps, step)
      else if (step.side === to) Object.assign(step, { side: step.at, turn })
      return sayFailed(message, reason, began === age ? () => send(step, to) : undefined)
    }
    if (began !== age) return
    step.at = to
    if (to === 'done') {
      // Something new came while it was on its way, and took it from the list.
      if (!steps.includes(step)) steps.push(step)
      return partly ? sayPartly(step, partly.reason) : offerUndo(step)
    }
    // Overtaken by a new change on the way back: there is no way forward from here, and its own offer stands.
    if (landed !== before) return drop(steps, step)
    if (!step.part) return offerRedo(step)
    // Done again it would do all of it, and that never happened.
    drop(steps, step)
    say(t('ui.undonePartly', { change: step.text }))
  }
  const undo = (): Promise<void> => send(last('done'), 'undone')
  const redo = (): Promise<void> => send(last('undone'), 'done')

  function clear(): void {
    age = {}
    steps.length = 0
    // One that never answers holds nobody up any more.
    queue = Promise.resolve()
    if (shown !== undefined) dismiss(shown)
    shown = undefined
  }

  useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
    { keys: 'mod+z', label: t('ui.undo'), run: undo, when: last('done') !== undefined },
    { keys: ['mod+shift+z', 'ctrl+y'], label: t('ui.redo'), run: redo, when: last('undone') !== undefined },
  ], { overModals: true })
  onScopeDispose(() => {
    gone = true
    clear()
  })

  const history: Undo = { change, undo, redo, undoable: computed(() => { const step = last('done', true); return step && nameOf(step) }), redoable: computed(() => last('undone', true)?.text), clear }
  provide(undoKey, history)
  return history
}

/** The history of the application this component stands in. */
export function useUndo(): Undo {
  const history = inject(undoKey, undefined)
  if (!history) throw new Error('useUndo() found no history: call provideUndo() in the setup of the application\'s root component')
  return history
}

function drop<One>(steps: One[], step: One): void {
  const at = steps.indexOf(step)
  if (at >= 0) steps.splice(at, 1)
}

/** Runs it in the press itself, so that a change on the page shows at once; a throw becomes a rejection. */
async function attempt<T>(run: () => T): Promise<Awaited<T>> {
  return await own(run)
}

/** Only a part of `together` went through: there, some that went through could not be taken back after a refusal; back, some were refused. `left` are those that stand. */
class Partly extends Error {
  constructor(readonly reason: unknown, readonly left: unknown[], readonly all: number) { super('done in part') }
}

/**
 * One change for many: `...together(rows, archive, restore)`. All of them happen or none: when one is
 * refused, the others are taken back. Where that fails as well (the connection went in the middle), the
 * toast says how many stand, and its Undo takes those back. The way back goes in the opposite order. One that
 * is refused there does not hold up the others; without an answer it stops, and the next try goes on there.
 */
export function together<Item, T>(items: readonly Item[], act: (item: Item) => T, takeBack: (item: Item, result: Awaited<T>) => unknown): { do: () => Promise<Done<Item, T>[]>; undo: (done: Done<Item, T>[]) => Promise<void> } {
  // Those of now: the list they come from, often what is ticked, holds others when it is done again.
  const these = [...items]
  return {
    undo: async (done) => {
      const all = done.length
      const failures: unknown[] = []
      for (const one of [...done].reverse()) {
        try {
          await takeBack(one.item, one.result)
          drop(done, one)
        } catch (failure) {
          failures.unshift(failure)
          if (isTemporary(failure)) break
        }
      }
      if (failures.length > 0) throw done.length < all ? new Partly(failures[0], done, all) : failures[0]
    },
    do: async () => {
      const answers = await Promise.allSettled(these.map(async (item) => ({ item, result: await act(item) })))
      const done = answers.flatMap((answer) => (answer.status === 'fulfilled' ? [answer.value] : []))
      const refused = answers.find((answer) => answer.status === 'rejected')
      if (!refused) return done
      // Every one of them, also after one that does not go back.
      const left: Done<Item, T>[] = []
      for (const one of [...done].reverse()) {
        try { await takeBack(one.item, one.result) } catch { left.unshift(one) }
      }
      throw left.length > 0 ? new Partly(refused.reason, left, these.length) : refused.reason
    },
  }
}
interface Done<Item, T> { item: Item; result: Awaited<T> }
