// undo: everything that can be reversed happens at once and can be taken back; asking first is for the
// rest. A change brings its way back with it. The last one is offered in a toast, all of them answer to
// Ctrl or Cmd and Z, one press per change however many rows it moved.
import { computed, inject, nextTick, onScopeDispose, provide, shallowReactive, type ComputedRef, type InjectionKey } from 'vue'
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
  /** What it says once that was taken back: "6 receipts restored". Without it: Undone: “6 receipts archived”. */
  undone?: string | undefined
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

/** A change that went through. */
interface Step {
  text: string
  undone: string | undefined
  /** The number of its press: a later change is not what an earlier press meant. */
  turn: number
  modal: HTMLElement | null
  /** Does it again. With an answer only a part of it could be done. */
  forward: () => Promise<Partly | undefined>
  back: () => Promise<unknown>
}
/** A change on its way. */
interface Running {
  turn: number
  modal: HTMLElement | null
  /** Its step, or undefined when it was refused. */
  step: Promise<Step | undefined>
  /** A press has asked for it back already. */
  claimed: boolean
}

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
  const running = shallowReactive<Running[]>([])
  let queue: Promise<void> = Promise.resolve()
  let turns = 0
  /** How many went through. */
  let came = 0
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
  function sayFailed(key: string, change: string, failure: unknown, again?: () => unknown): void {
    const reason = errorText(failure, t)
    const offer = again && isTemporary(failure) ? { label: t('ui.retry'), run: again } : undefined
    if (change === '') say(reason, offer, { detail: undefined })
    else say(t(key, { change }), offer, { detail: reason })
  }
  const offerUndo = (step: Step): void => say(step.text, { label: t('ui.undo'), run: () => takeBack(step) })
  const offerRedo = (step: Step): void => say(step.undone ?? t('ui.undone', { change: step.text }), { label: t('ui.redo'), run: () => doAgain(step) })
  /** A part of it stands and could not be taken back: that is a step like any other, or nobody could reach it again. */
  const sayPartly = (step: Step, { done: { length: n }, all, reason }: Partly): void => say(t('ui.changePartly', { n, all, change: step.text }), { label: t('ui.undo'), run: () => takeBack(step) }, { detail: errorText(reason, t) })

  function add(step: Step): void {
    came += 1
    done.push(step)
    if (done.length > kept) done.shift()
  }

  async function change<T>(wanted: Change<T>): Promise<boolean> {
    // The row that was archived takes the pressed button with it.
    const back = rememberFocus()
    const began = age
    let result!: Awaited<T>
    const step: Step = {
      text: '',
      undone: undefined,
      turn: ++turns,
      modal: topModal.value,
      async forward() {
        let partly: Partly | undefined
        try {
          result = await attempt(wanted.do)
        } catch (failure) {
          if (!(failure instanceof Partly)) throw failure
          partly = failure
          result = partly.done as Awaited<T>
        }
        // It may name what the answer brought: the number of the new order.
        Object.assign(step, { text: wanted.text, undone: wanted.undone })
        return partly
      },
      back: () => attempt(() => wanted.undo(result)),
    }
    const going = step.forward()
    const entry: Running = { turn: step.turn, modal: step.modal, step: going.then(() => step, () => undefined), claimed: false }
    running.push(entry)
    let partly: Partly | undefined
    try {
      partly = await going
    } catch (failure) {
      if (wanted.onFailure === 'throw') throw failure
      sayFailed('ui.changeFailed', wanted.text, failure, () => change(wanted))
      return false
    } finally {
      drop(running, entry)
      void nextTick(back)
    }
    if (began === age) {
      add(step)
      // Something new was done: what was taken back before belongs to a past that did not happen.
      undone.length = 0
      if (partly) sayPartly(step, partly)
      else offerUndo(step)
    }
    if (partly && wanted.onFailure === 'throw') throw partly.reason
    return !partly
  }

  /** Under a dialog only what was done in it: nobody sees what happens on the page behind. */
  const inSight = ({ modal }: { modal: HTMLElement | null }, top: HTMLElement | null): boolean => top === null || modal === top

  /** Presses are worked off one after the other: three of them are three steps. */
  function next(job: () => unknown): Promise<void> {
    const began = age
    return (queue = queue.then(async () => { if (began === age) await job() }))
  }
  /** The step goes its way and lands on the other pile. `last` finds it when its turn has come. */
  async function move(way: 'back' | 'forward', step: Step | undefined): Promise<void> {
    const [from, to] = way === 'back' ? [done, undone] : [undone, done]
    if (!step || !from.includes(step)) return
    const [before, began] = [came, age]
    const again = way === 'back' ? takeBack : doAgain
    let partly: Partly | undefined | void
    try {
      partly = way === 'back' ? void (await step.back()) : await step.forward()
    } catch (failure) {
      // The server said no and would say it again; the steps before this one are still good.
      if (!isTemporary(failure)) drop(from, step)
      return sayFailed(way === 'back' ? 'ui.undoFailed' : 'ui.redoFailed', step.text, failure, began === age ? () => again(step) : undefined)
    }
    if (began !== age) return
    drop(from, step)
    // Overtaken by a new change on the way back: there is no way forward from here, and its own offer stands.
    if (way === 'back' && came !== before) return
    to.push(step)
    if (partly) sayPartly(step, partly)
    else if (way === 'back') offerRedo(step)
    else offerUndo(step)
  }
  /** These two do what a toast offers: this very step, whatever was done since. */
  const takeBack = (step: Step): Promise<void> => next(() => move('back', step))
  const doAgain = (step: Step): Promise<void> => next(() => move('forward', step))

  function undo(): Promise<void> {
    const [top, until] = [topModal.value, turns]
    // One that is still on its way is the last one, and meant as soon as it arrives. When it is refused
    // it is gone, and with it what this press was for: the step before it stays.
    const meant = running.filter((one) => !one.claimed && inSight(one, top)).at(-1)
    if (meant) meant.claimed = true
    return next(async () => move('back', meant ? await meant.step : done.filter((step) => step.turn <= until && inSight(step, top)).at(-1)))
  }
  function redo(): Promise<void> {
    const top = topModal.value
    return next(() => move('forward', undone.filter((step) => inSight(step, top)).at(-1)))
  }

  function clear(): void {
    age = {}
    done.length = 0
    undone.length = 0
    if (shown !== undefined) dismiss(shown)
    shown = undefined
  }

  const near = (steps: readonly { modal: HTMLElement | null }[]): boolean => steps.some((step) => inSight(step, topModal.value))
  useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
    { keys: 'mod+z', label: t('ui.undo'), run: undo, when: near(running) || near(done) },
    { keys: ['mod+shift+z', 'ctrl+y'], label: t('ui.redo'), run: redo, when: near(undone) },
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

function drop<One>(steps: One[], step: One): void {
  const at = steps.indexOf(step)
  if (at >= 0) steps.splice(at, 1)
}

/** Runs it in the press itself, so that a change on the page shows at once; a throw becomes a rejection. */
async function attempt<T>(run: () => T): Promise<Awaited<T>> {
  return await own(run)
}

/** `together` was refused, and of what had gone through some could not be taken back either. */
class Partly extends Error {
  constructor(readonly reason: unknown, readonly done: unknown[], readonly all: number) { super('done in part') }
}

/**
 * One change for many: `...together(rows, archive, restore)`. All of them happen or none: when one is
 * refused, the others are taken back. Where that fails as well (the connection went in the middle), the
 * toast says how many stand, and its Undo takes those back. The way back goes in the opposite order, and
 * after a failure on the way it goes on where it stopped.
 */
export function together<Item, T>(items: readonly Item[], act: (item: Item) => T, takeBack: (item: Item, result: Awaited<T>) => unknown): { do: () => Promise<Done<Item, T>[]>; undo: (done: Done<Item, T>[]) => Promise<void> } {
  // Those of now: the list they come from, often what is ticked, holds others when it is done again.
  const these = [...items]
  return {
    undo: async (done) => {
      for (let last = done.at(-1); last; last = done.at(-1)) {
        await takeBack(last.item, last.result)
        done.pop()
      }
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
