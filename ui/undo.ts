// undo: everything that can be reversed happens at once and can be taken back; asking first is for the
// rest. A change brings its way back with it. The last one is offered in a toast, all of them answer to
// Ctrl or Cmd and Z, one press per change however many rows it moved.
import { computed, inject, nextTick, onScopeDispose, provide, shallowReactive, watch, type ComputedRef, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from './changed'
import { rememberFocus } from './focus'
import { topOpening } from './modal'
import { useShortcuts } from './shortcuts'
import { errorText, isTemporary } from './submit'
import { dismiss, toast, toasts, type ToastItem, type ToastOptions } from './Toast/toast'

export interface Change<T> {
  /** What happened, as the toast says it: "6 receipts archived". */
  text: string
  /** What it says once that was taken back: "6 receipts restored". Without it: Undone: “6 receipts archived”. */
  undone?: string | undefined
  /** Words of `text` that lead to what was changed, where it has left the screen: the folder it was filed in. */
  link?: ToastOptions['link']
  /** What it says when it was refused: "6 receipts could not be archived". Without it: Not done: “6 receipts archived”. The reason stands below. */
  failed?: string | undefined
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

type Side = 'done' | 'undone'

/** A change: on its way, done, or taken back. */
interface Step {
  /** Its own for good, and higher than that of all before it. */
  number: number
  text: string
  link: ToastOptions['link']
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
  over: () => boolean
}

/** Long enough to read and reach it; the keys work after it, too. In ms. */
const offered = 10_000
/** Nobody goes back further; the way back holds on to the rows as they were. */
const kept = 50

const undoKey: InjectionKey<Undo> = Symbol('undo')

/** Changes and presses, in their order. */
let turns = 0

/** What stood in a text field when somebody typed in it last. */
const typed = new WeakMap<EventTarget, string>()
const onInput = ({ target }: Event): void => { if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) typed.set(target, target.value) }
/**
 * Whether the browser has nothing to take back in the control with the focus: a list to choose from has no such history, and
 * neither has an empty field, unless somebody emptied it. The one a scanner writes into has the focus all day and is emptied by the page.
 */
function blank(): boolean {
  const held = document.activeElement
  if (held instanceof HTMLSelectElement) return true
  return (held instanceof HTMLInputElement || held instanceof HTMLTextAreaElement) && held.value === '' && typed.get(held) !== ''
}

/** Once, in the application's root component: one history for everything below it, and its keys. */
export function provideUndo(): Undo {
  const { t } = useI18n()
  const steps = shallowReactive<Step[]>([])
  let queue: Promise<void> = Promise.resolve()
  /** The number of the newest change that went through. */
  let newest = 0
  /** Another one with every `clear()`: what began before it belongs to a history that is forgotten. */
  let age = new AbortController()
  let gone = false

  /** What went through, with the way back: one toast at a time, or an offer that was overtaken would take back something else than it says. */
  let offer: { step: Step; item: ToastItem | undefined } | undefined
  /** What did not, one toast each: it stays until it is read, whatever goes through after it. */
  const refusals = new Map<Step, ToastItem>()
  function put(options: ToastOptions): ToastItem | undefined {
    if (gone) return undefined
    const mine = toast(options)
    return toasts.find(({ id }) => id === mine)
  }
  /** Only while it still says what was put there. */
  const take = (item: ToastItem | undefined): void => { if (item && toasts.includes(item)) dismiss(item.id) }
  const press = (label: string, run: () => unknown): ToastOptions['action'] => ({ label: t(label), run: () => void run() })

  function say(step: Step, message: string, action?: ToastOptions['action'], link?: ToastOptions['link']): void {
    take(refusals.get(step))
    refusals.delete(step)
    offer = { step, item: put({ key: 'undo', message, link, action, duration: offered }) }
  }
  function sayFailed(step: Step, message: string, reason: string, action?: ToastOptions['action']): void {
    if (offer?.step === step) take(offer.item)
    for (const [of, { id }] of refusals) if (!toasts.some((shown) => shown.id === id)) refusals.delete(of)
    // A text that comes with the answer is not there yet: then the reason stands alone.
    const item = put({ key: `undo-${step.number}`, variant: 'danger', action, ...(message === '' ? { message: reason } : { message, detail: reason }) })
    if (item) refusals.set(step, item)
  }
  /** It is no step any more, so what was said about it with another try in it goes, too: nothing would come of that press. */
  function forget(step: Step): void {
    drop(steps, step)
    take(refusals.get(step))
    refusals.delete(step)
  }
  const offerUndo = (step: Step): void => say(step, step.text, press('ui.undo', () => send(step, 'undone')), step.link)
  /** What was done after it stands on the screen already, and is what the keys mean: that offer stays. */
  const offerIfLast = (step: Step): void => {
    if (last('done') === step || offer?.step === step || !offer?.item || !toasts.includes(offer.item)) offerUndo(step)
  }
  const offerRedo = (step: Step): void => say(step, step.undone ?? t('ui.undone', { change: quoted(step.text) }), press('ui.redo', () => send(step, 'done')))
  /** A part of it stands and could not be taken back: that is a step like any other, or nobody could reach it again. */
  const nameOf = (step: Step): string => (step.part ? t('ui.changePartly', { ...step.part, change: quoted(step.text) }) : step.text)
  const sayPartly = (step: Step, reason: unknown): void => sayFailed(step, nameOf(step), errorText(reason, t), press('ui.undo', () => send(step, 'undone')))

  async function change<T>(wanted: Change<T>): Promise<boolean> {
    // The row that was archived takes the pressed button with it.
    const back = rememberFocus()
    const began = age
    const { signal } = began
    let result!: Awaited<T>
    const number = ++turns
    const step: Step = shallowReactive({
      number,
      text: wanted.text,
      link: wanted.link,
      undone: wanted.undone,
      at: undefined,
      side: 'done',
      turn: number,
      within: topOpening.value,
      came: Promise.resolve(),
      part: undefined,
      async forward() {
        let partly: Partly | undefined
        try {
          result = await attempt(wanted.do, signal)
        } catch (failure) {
          if (!(failure instanceof Partly)) throw failure
          partly = failure
          result = partly.left as Awaited<T>
        }
        // It may name what the answer brought: the number of the new order.
        Object.assign(step, { text: wanted.text, link: wanted.link, undone: wanted.undone, part: partly && { n: partly.left.length, all: partly.all } })
        return partly
      },
      async back() {
        await attempt(() => wanted.undo(result), signal)
        // Nothing of what followed from it is so any more: "2 orders are late now".
        step.text = wanted.text
      },
      over: wanted.over ?? (() => false),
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
      sayFailed(step, wanted.failed ?? (wanted.text && t('ui.changeFailed', { change: quoted(wanted.text) })), errorText(failure, t), began === age && isTemporary(failure) ? press('ui.retry', () => change(wanted)) : undefined)
      return false
    } finally {
      void nextTick(back)
    }
    if (began === age) {
      step.at = 'done'
      newest = Math.max(newest, number)
      // Something new was done: what was taken back before belongs to a past that did not happen.
      // Not one that was asked for again before this was through: that press counts.
      for (const other of steps.filter(({ at, side, turn }) => at === 'undone' && side === 'undone' && turn < number)) forget(other)
      const old = steps.filter(({ at }) => at === 'done').sort((one, other) => one.turn - other.turn)
      if (old.length > kept) forget(old[0]!)
      if (partly) sayPartly(step, partly.reason)
      // Taken back already, before it was there: then it says so in a moment.
      else if (step.side === 'done') offerIfLast(step)
    }
    if (partly && wanted.onFailure === 'throw') throw partly.reason
    return !partly
  }

  /** The last one that stands on this side, or will: what a press means. Under a dialog only what was done in it: nobody sees what happens on the page behind. */
  function last(side: Side): Step | undefined {
    const top = topOpening.value
    return steps.filter((step) => step.side === side && (top === null || step.within === top)).sort((one, other) => one.turn - other.turn).at(-1)
  }

  /** Presses are worked off one after the other: three of them are three steps. Which one each of them means is settled in the press. */
  function send(step: Step | undefined, to: Side): Promise<void> {
    if (!step || step.side === to || !steps.includes(step)) return Promise.resolve()
    const [began, before, turn] = [age, step.turn, ++turns]
    Object.assign(step, { side: to, turn })
    return (queue = queue.then(async () => {
      await step.came
      // Refused on its way: it is gone, and with it what this press was for. The step before it stays.
      if (began === age && step.at !== to && steps.includes(step)) await move(step, to, turn, before)
    }))
  }
  /** `turn` is the number of the press, `before` what the step had until then. */
  async function move(step: Step, to: Side, turn: number, before: number): Promise<void> {
    const began = age
    let partly: Partly | undefined
    try {
      if (to === 'done') partly = await step.forward()
      else await step.back()
    } catch (failure) {
      const reason = failure instanceof Partly ? failure.reason : failure
      const change = quoted(step.text)
      const message = failure instanceof Partly ? t('ui.undoPartly', { n: failure.all - failure.left.length, all: failure.all, change }) : t(to === 'done' ? 'ui.redoFailed' : 'ui.undoFailed', { change })
      // The server said no and would say it again; the steps before this one are still good.
      if (!isTemporary(reason)) drop(steps, step)
      // Unless it was pressed again meanwhile: then that press says where it goes.
      else if (step.turn === turn) Object.assign(step, { side: step.at, turn: before })
      return sayFailed(step, message, errorText(reason, t), began === age && isTemporary(reason) ? press('ui.retry', () => send(step, to)) : undefined)
    }
    if (began !== age) return
    step.at = to
    if (to === 'done') return partly ? sayPartly(step, partly.reason) : offerIfLast(step)
    const overtaken = newest > turn
    if (step.part) {
      // Done again it would do all of it, and that never happened.
      drop(steps, step)
      if (!overtaken) say(step, t('ui.undonePartly', { change: quoted(step.text) }))
      return
    }
    // Asked for again already: that press goes on with it.
    if (step.side === 'done') return
    // Overtaken by a new change on the way back: there is no way forward from here, and its own offer stands.
    if (overtaken) return drop(steps, step)
    offerRedo(step)
  }
  // One that is on its way back moves the record itself: it is not over, it is being taken back.
  watch(() => steps.filter((step) => step.at === 'done' && step.side === 'done' && step.over()), (over) => {
    for (const step of over) {
      forget(step)
      if (offer?.step === step) take(offer.item)
    }
  })

  const undo = (): Promise<void> => send(last('done'), 'undone')
  const redo = (): Promise<void> => send(last('undone'), 'done')

  function clear(): void {
    age.abort()
    age = new AbortController()
    steps.length = 0
    // One that never answers holds nobody up any more.
    queue = Promise.resolve()
    for (const item of [offer?.item, ...refusals.values()]) take(item)
    offer = undefined
    refusals.clear()
  }

  useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
    { keys: 'mod+z', label: t('ui.undo'), run: undo, when: last('done') !== undefined },
    { keys: ['mod+shift+z', 'ctrl+y'], label: t('ui.redo'), run: redo, when: last('undone') !== undefined },
  ], { overModals: true })
  useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
    { keys: 'mod+z', label: t('ui.undo'), run: undo, when: blank() && last('done') !== undefined, inFields: true },
    { keys: ['mod+shift+z', 'ctrl+y'], label: t('ui.redo'), run: redo, when: blank() && last('undone') !== undefined, inFields: true },
  ], { overModals: true, listed: false })
  document.addEventListener('input', onInput, true)
  onScopeDispose(() => {
    document.removeEventListener('input', onInput, true)
    gone = true
    clear()
  })

  const history: Undo = { change, undo, redo, undoable: computed(() => { const step = last('done'); return (step && nameOf(step)) || undefined }), redoable: computed(() => last('undone')?.text || undefined), clear }
  provide(undoKey, history)
  return history
}

/** The history of the application this component stands in. */
export function useUndo(): Undo {
  const history = inject(undoKey, undefined)
  if (!history) throw new Error('useUndo() found no history: call provideUndo() in the setup of the application\'s root component')
  return history
}

/** For between the marks of a message: a name in it that has marks of its own gets single ones, Undone: “‘Season posters A2’ deleted”. */
const quoted = (text: string): string => text.replace(/“([^“”]*)”/g, '‘$1’').replace(/„([^„“]*)“/g, '‚$1‘')

function drop<One>(steps: One[], step: One): void {
  const at = steps.indexOf(step)
  if (at >= 0) steps.splice(at, 1)
}

/** Aborted when the history is cleared that asked for what is called at this moment: `together` asks it before each of its calls. */
let forgotten: AbortSignal | undefined

/** Runs it in the press itself, so that a change on the page shows at once; a throw becomes a rejection. */
async function attempt<T>(run: () => T, signal: AbortSignal): Promise<Awaited<T>> {
  return await own(() => {
    forgotten = signal
    try { return run() } finally { forgotten = undefined }
  })
}

/** Only a part of `together` went through: there, some that went through could not be taken back after a refusal; back, some were refused. `left` are those that stand. */
class Partly extends Error {
  readonly reason: unknown
  readonly left: unknown[]
  readonly all: number
  constructor(reason: unknown, left: unknown[], all: number) {
    super('done in part')
    this.reason = reason
    this.left = left
    this.all = all
  }
}

/**
 * One change for many: `...together(rows, archive, restore)`. All of them happen or none: when one is
 * refused, the others are taken back. Where that fails as well (the connection went in the middle), the
 * toast says how many stand, and its Undo takes those back. The way back goes in the opposite order. One that
 * is refused there does not hold up the others; without an answer it stops, and the next try goes on there.
 * `act` gets a key for its call: a call without an answer may have arrived all the same, and Retry sends it with the
 * same one, so that a server that knows it answers what it had done, and the way back is known.
 */
export function together<Item, T>(items: readonly Item[], act: (item: Item, key: string) => T, takeBack: (item: Item, result: Awaited<T>) => unknown): { do: () => Promise<Done<Item, T>[]>; undo: (done: Done<Item, T>[]) => Promise<void> } {
  // Those of now: the list they come from, often what is ticked, holds others when it is done again.
  const these = [...items]
  /** So many stood after the last `do`. */
  let stood = these.length
  /** The key of each call that was sent and has no answer. */
  const unanswered = new Map<Item, string>()
  async function once(item: Item): Promise<Done<Item, T>> {
    const key = unanswered.get(item) ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
    unanswered.set(item, key)
    try {
      const result = await act(item, key)
      unanswered.delete(item)
      return { item, result }
    } catch (failure) {
      if (!isTemporary(failure)) unanswered.delete(item)
      throw failure
    }
  }
  return {
    undo: async (done) => {
      const over = forgotten
      const failures: unknown[] = []
      for (const one of [...done].reverse()) {
        // Somebody else may be signed in by now: nothing goes back in their name.
        if (over?.aborted) break
        try {
          await takeBack(one.item, one.result)
          drop(done, one)
        } catch (failure) {
          failures.unshift(failure)
          if (isTemporary(failure)) break
        }
      }
      // Of all that were to go back, also those of an earlier try.
      if (failures.length > 0) throw done.length < stood ? new Partly(failures[0], done, stood) : failures[0]
    },
    do: async () => {
      const over = forgotten
      const answers = await Promise.allSettled(these.map(once))
      const done = answers.flatMap((answer) => (answer.status === 'fulfilled' ? [answer.value] : []))
      const refused = answers.find((answer) => answer.status === 'rejected')
      stood = done.length
      if (!refused) return done
      // Every one of them, also after one that does not go back.
      const left: Done<Item, T>[] = []
      for (const one of [...done].reverse()) {
        if (over?.aborted) left.unshift(one)
        else try { await takeBack(one.item, one.result) } catch { left.unshift(one) }
      }
      stood = left.length
      throw left.length > 0 ? new Partly(refused.reason, left, these.length) : refused.reason
    },
  }
}
interface Done<Item, T> { item: Item; result: Awaited<T> }
