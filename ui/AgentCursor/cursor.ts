// The drive engine (D25, D27): runs a DrivePlan step by step through injected effects, so the
// step logic is testable without a DOM. AgentCursor.vue supplies the effects (pointer, real
// clicks, typed input) and renders what the engine points at.
import type { Failure, Refusal } from '../agent/refusal'
import { selectorOf, type DrivePlan, type DriveStep, type DriveTarget, type PlacedStep } from '../agent/types'

/** What a click on an element would do, read from the element itself, not from how the plan names it (D108). */
export interface Clicked {
  /** The action of the control that gets the click: the nearest `data-action`. */
  action: string | undefined
  /** The click submits a form. */
  submits: boolean
  /** The element belongs to the agent's own UI (`data-agent-ui`). */
  own: boolean
}

type Answer = Refusal | undefined

/** What the engine does to the screen; `Element` is a DOM element in the app, anything in a test. */
export interface DriveEffects<Element> {
  /** The element a target points at; the app passes resolveTarget (the first a person can reach). */
  query(target: DriveTarget): Element | null
  inspect(element: Element): Clicked
  /** Why it takes no press, or no typing, at this moment. */
  blocked(element: Element, typing: boolean): Answer
  sleep(ms: number): Promise<void>
  /** Scrolls the element into view and moves the pointer and the ring to it; resolves once they are there. */
  point(element: Element, step: PlacedStep): Promise<void>
  /** The step's target is not there or not ready; the search goes on. */
  searching(step: PlacedStep): void
  /** Presses it, unless `live` says that the person took over meanwhile, and waits for what the page makes of it. Answers what kept it from being done. */
  click(element: Element, live: () => boolean): Promise<Answer>
  /** The value is written letter by letter; false: at once, like a date or a tick. */
  spelled(element: Element): boolean
  /** Shows the part of the text that is written so far. */
  spell(element: Element, text: string): void
  /** Presses the keys of the step one after the other, and waits for what it says comes of them. */
  strike(element: Element, step: Extract<DriveStep, { kind: 'keys' }>, live: () => boolean): Promise<Answer>
  /** Gives the control its whole value and reads it back; no further once `live` says no. */
  fill(element: Element, value: string, live: () => boolean): Promise<Answer>
  /** Pushes the route; resolves once the new page had a frame to render. */
  navigate(path: string): Promise<void>
  /** Waits for the user: 'go' from the bubble's button; when they clicked the element themselves, what tells the page's answer to that. */
  pause(element: Element, step: PlacedStep): Promise<'go' | (() => Promise<Failure | undefined>)>
  /** Remembers which control of which record it is, and tells it again: also when the page has drawn it anew, and not when another record has come under it. */
  mark(element: Element): (now: Element) => boolean
  /** The action as the page bound it (findAction in the app); undefined when no page bound it. */
  bound(action: string): { mutating?: boolean | undefined } | undefined
}

export interface DriveOptions {
  /** 1 is human pace; 2 twice as fast. */
  speed?: number | undefined
  /** Mutating actions whose click may run without a pause (DESIGN.md, D27). */
  unattended?: readonly string[] | undefined
  /** How long a missing or disabled target is looked for before the plan fails, in ms. */
  retry?: number | undefined
  /** The same for a `wait` step, which counts on something that takes a while. */
  patience?: number | undefined
  onStep?: ((index: number) => void) | undefined
}

export type DriveOutcome =
  | { kind: 'done' }
  | { kind: 'stopped'; step: number }
  | { kind: 'error'; step: number; failure: Failure }

export interface Driver {
  /** Runs the plan from step `from`; a run in progress is stopped first. */
  run(plan: DrivePlan, from?: number): Promise<DriveOutcome>
  /** Stops at once, also inside a move, a typed word or a pause. */
  stop(): void
}

/** Human pace at speed 1, in ms (D25). A long text takes `text` at most; `said` is one letter of a sentence that is read. */
export const pace = { char: 40, text: 2000, click: 500, read: 1500, poll: 100, said: 30 }

const halted = Symbol('halted')
type Halted = typeof halted

/**
 * A click on an action pauses on its button unless the page bound the action and
 * declared it not mutating, or DESIGN.md lets it run unattended. An action nobody bound or that says
 * nothing about it counts as mutating: what the cursor cannot know about, it does not submit. A submit without an action
 * has no name anybody could have declared, so it always pauses.
 */
export function needsPause(clicked: Clicked, bound: DriveEffects<unknown>['bound'], unattended: readonly string[] = []): boolean {
  if (clicked.action === undefined) return clicked.submits
  if (unattended.includes(clicked.action)) return false
  return bound(clicked.action)?.mutating !== false
}

/** What a hand writes one after the other: letters, or a few at a time in a long text. */
export function strokes(text: string): string[] {
  const letters = [...text]
  const size = Math.max(1, Math.ceil(letters.length / (pace.text / pace.char)))
  return Array.from({ length: Math.ceil(letters.length / size) }, (_, at) => letters.slice(0, (at + 1) * size).join(''))
}

export function createDriver<Element>(effects: DriveEffects<Element>, options: DriveOptions = {}): Driver {
  const speed = options.speed ?? 1
  let halt = (): void => {}
  let halting = new Promise<Halted>(() => {})
  let run = 0

  /** The promise's value, or `halted` as soon as stop() is called. */
  const guard = <T>(promise: Promise<T>): Promise<T | Halted> => Promise.race([promise, halting])
  const wait = (ms: number) => guard(effects.sleep(ms / speed))

  /** What a step says stands for as long as it takes to read, and a click comes after it: until then it can be stopped. */
  const reading = (step: DriveStep): number => (step.say?.length ?? 0) * pace.said

  /** Says no from the moment this run is stopped: what waits inside an effect asks it before it acts. */
  function live(): () => boolean {
    const current = run
    return () => current === run
  }

  /** The step's element once it is there and takes what the step does to it, or why it never did. */
  async function find(step: PlacedStep): Promise<{ element: Element } | Failure | Halted> {
    const patience = step.kind === 'wait' ? options.patience ?? 15_000 : options.retry ?? 2000
    for (let waited = 0; ; waited += pace.poll) {
      const element = effects.query(step.target)
      const acts = step.kind === 'click' || step.kind === 'fill'
      // Acting on the dock would let a plan send, approve or press Go in the user's place.
      if (element !== null && acts && effects.inspect(element).own) return { why: 'own', name: selectorOf(step.target) }
      const refusal = element !== null && acts ? effects.blocked(element, step.kind === 'fill') : undefined
      if (element !== null && refusal === undefined) return { element }
      // A button that is not enabled yet may still be; a field nobody can type into stays one.
      if (waited >= patience || (refusal !== undefined && refusal.why !== 'disabled')) return refusal ?? { why: 'missing', name: selectorOf(step.target) }
      effects.searching(step)
      if ((await guard(effects.sleep(pace.poll))) === halted) return halted
    }
  }

  /** One step: undefined when it went through, `halted`, or why not. `again`: how often its button has slipped away. */
  async function perform(step: DriveStep, again = 0): Promise<undefined | Halted | Failure> {
    if (step.kind === 'navigate') return (await guard(effects.navigate(step.path))) === halted ? halted : undefined
    const found = await find(step)
    if (found === halted || !('element' in found)) return found
    const { element } = found
    if ((await guard(effects.point(element, step))) === halted) return halted
    switch (step.kind) {
      case 'wait':
        return undefined
      case 'spotlight':
        return (await wait(Math.max(pace.read, reading(step)))) === halted ? halted : undefined
      case 'fill': {
        const letters = effects.spelled(element) ? strokes(step.value) : []
        if (letters.length > 0) {
          for (const text of letters.slice(0, -1)) {
            effects.spell(element, text)
            if ((await wait(pace.char)) === halted) return halted
          }
        } else if ((await wait(pace.click)) === halted) return halted
        const refusal = await guard(effects.fill(element, step.value, live()))
        if (refusal !== undefined) return refusal
        return (await wait(Math.max(pace.char, reading(step) - letters.length * pace.char))) === halted ? halted : undefined
      }
      case 'pause': {
        const answer = await guard(effects.pause(element, step))
        return answer === halted ? halted : answer === 'go' ? undefined : guard(answer())
      }
      case 'keys': {
        // Nobody can have declared what keys do: it asks, and the person may as well do it themselves.
        const answer = await guard(effects.pause(element, step))
        if (answer === halted) return halted
        return guard(answer === 'go' ? effects.strike(element, step, live()) : answer())
      }
      case 'click': {
        const asks = needsPause(effects.inspect(element), effects.bound, options.unattended)
        const isIt = effects.mark(element)
        const answer = await (asks ? guard(effects.pause(element, step)) : wait(Math.max(pace.click, reading(step))))
        if (answer === halted) return halted
        if (typeof answer === 'function') return guard(answer()) // the user clicked it themselves
        // A list that moved: what is pressed is what the ring stood at. A Yes was about that one only.
        const now = effects.query(step.target)
        if (now !== null && isIt(now)) return guard(effects.click(now, live()))
        return asks || again > 2 ? { why: 'moved', name: selectorOf(step.target) } : perform(step, again + 1)
      }
    }
  }

  /**
   * Taken up again: where to begin so that the step's target is there. A dialog the person closed in
   * between is opened again by the click that opened it, another page by the step that went there.
   */
  function entry(steps: readonly DriveStep[], from: number): number {
    const step = steps[from]
    if (from === 0 || !step || step.kind === 'navigate' || effects.query(step.target) !== null) return from
    for (let index = from - 1; index >= 0; index -= 1) {
      const before = steps[index]!
      if (before.kind === 'navigate' || (before.kind === 'click' && effects.query(before.target) !== null)) return index
    }
    return from
  }

  return {
    async run(plan, from = 0) {
      halt()
      const current = ++run
      halting = new Promise<Halted>(resolve => { halt = () => resolve(halted) })
      for (let index = entry(plan.steps, from); index < plan.steps.length; index += 1) {
        if (current !== run) return { kind: 'stopped', step: index }
        options.onStep?.(index)
        const result = await perform(plan.steps[index]!).catch((reason: unknown): Failure => {
          // Whatever a page throws at it: the person is told, and nothing stays hanging over the page.
          console.error(reason)
          return { why: 'broke', name: '' }
        })
        if (result === halted || current !== run) return { kind: 'stopped', step: index }
        if (result !== undefined) return { kind: 'error', step: index, failure: result }
      }
      return { kind: 'done' }
    },
    stop() {
      run += 1
      halt()
    },
  }
}
