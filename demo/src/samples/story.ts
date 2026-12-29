// The guided minute of a sample: one step at a time points at something, says what to do there, and
// goes on when it was done. Pure state and steps; StoryRunner.vue draws it.
import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue'
import type { Router } from 'vue-router'
import { strike } from '../../../ui/agent/act'
import { came, resolveTarget, type DrivePlan, type DriveStep, type DriveTarget } from '../../../ui/agent/types'
import { setClock } from '../../../ui/now'
import type { Clock } from '../fake/clock'
import type { Story, StoryStep } from './sample'

export interface RunningStep extends Omit<StoryStep, 'say'> {
  /** The sentence as it stands at this moment. */
  text: string
  number: number
  total: number
}

export interface StoryRun {
  readonly current: Readonly<ShallowRef<RunningStep | undefined>>
  readonly running: ComputedRef<boolean>
  /** The last step was done. */
  readonly done: Readonly<ShallowRef<boolean>>
  /** The step's target did not come: the view is not in the state the step counts on. */
  readonly lost: Readonly<ShallowRef<boolean>>
  /** The Tour block leads through the steps: the story only begins, and ends when the Tour says so. */
  readonly led: boolean
  start(): Promise<void>
  /** Ends the step: does what it asks for when the person did not (Go), then the next one begins. */
  go(): Promise<void>
  /** The person did it themselves. */
  next(): Promise<void>
  stop(): void
  /** Those that are told: chosen when it began, whatever `when` says later, on another page. */
  readonly steps: readonly StoryStep[]
  /** The last step was done elsewhere: in the Tour block, which counts its steps itself. */
  finish(): void
}

/** The steps that are told here and now. */
const stepsOf = (story: Story): StoryStep[] => story.steps.filter(({ when }) => when?.() ?? true)

const pause = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds))

export interface StoryOptions {
  router: Pick<Router, 'push' | 'currentRoute'>
  clock: Pick<Clock, 'now' | 'set'>
  patience?: number
  /** There is a Tour block. It does not know a clock: a story that sets one goes through its steps itself. */
  tour?: boolean
}

export function createStory(story: Story, { router, clock, patience = 6000, tour = false }: StoryOptions): StoryRun {
  const led = tour && story.steps.every((step) => step.clock === undefined)
  const current = shallowRef<RunningStep>()
  const done = shallowRef(false)
  const lost = shallowRef(false)
  let turn = 0
  let steps: readonly StoryStep[] = []

  async function enter(index: number): Promise<void> {
    const mine = ++turn
    const step = steps[index]
    lost.value = false
    if (step === undefined) {
      current.value = undefined
      done.value = true
      return
    }
    if (step.clock !== undefined) {
      clock.set(Math.max(new Date(step.clock).getTime(), clock.now()))
      // "in 18 min" in every piece hears of the jump now, not at the next full minute.
      setClock()
    }
    if (step.path !== undefined && step.path !== router.currentRoute.value.fullPath) await router.push(step.path)
    const { say, ...rest } = step
    const show = (): void => void (current.value = { ...rest, text: typeof say === 'string' ? say : say(), number: index + 1, total: steps.length })
    if (step.wait) show()
    // What the step before caused is on its way: the bubble waits for its target.
    const until = performance.now() + patience
    while (resolveTarget(step.target)?.isConnected !== true && performance.now() < until) await pause(50)
    if (mine !== turn) return
    lost.value = resolveTarget(step.target) === null
    // Two that go on would open the next page under each other.
    if (led) return show()
    if (step.wait && !lost.value) return enter(index + 1)
    show()
    if (lost.value) void arrive(step, mine, index)
    if (step.until) void follow(step.until, mine, index)
  }
  /** It comes after all, on a slow machine or line: the step says what it was meant to say. */
  async function arrive({ target, wait }: StoryStep, mine: number, index: number): Promise<void> {
    while (mine === turn && resolveTarget(target) === null) await pause(200)
    if (mine !== turn) return
    lost.value = false
    if (wait) await enter(index + 1)
  }
  /** Done by hand, by keys or by Go: the story comes after it. */
  async function follow(until: DriveTarget, mine: number, index: number): Promise<void> {
    while (mine === turn && !came(until)) await pause(50)
    if (mine === turn) await enter(index + 1)
  }
  function stop(): void {
    turn += 1
    current.value = undefined
  }
  const next = (): Promise<void> => (current.value === undefined ? Promise.resolve() : enter(current.value.number))

  return {
    current, done, lost, led, next,
    get steps() { return steps },
    running: computed(() => current.value !== undefined),
    start() {
      done.value = false
      steps = stepsOf(story)
      return enter(0)
    },
    async go() {
      const step = current.value
      if (step === undefined || step.wait) return
      const target = step.look ? null : resolveTarget(step.target)
      if (step.until && step.keys && target !== null) return void await strike(target, step.keys, step.until, undefined, undefined, step.from)
      if (target !== null) act(target, step.value)
      // The runner hears the click or the change like the person's own and goes on; a step that only looks goes on here.
      if (target === null) await next()
    },
    stop,
    finish() {
      stop()
      done.value = true
    },
  }
}

function act(target: HTMLElement, value: string | undefined): void {
  const field = target.matches('input, textarea, select') ? target : target.querySelector<HTMLElement>('input, textarea, select')
  if (value === undefined || field === null) return target.click()
  if (field instanceof HTMLInputElement && field.type === 'checkbox') return field.checked === (value === 'yes') ? void field.dispatchEvent(new Event('change', { bubbles: true })) : field.click()
  // Vue listens to input and change; the value goes in as typing does, past the property a framework may have wrapped.
  const kind = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : field instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
  Object.getOwnPropertyDescriptor(kind.prototype, 'value')!.set!.call(field, value)
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

/** The story as the plan the Tour piece runs. */
export function planOf(story: Story, steps: readonly StoryStep[] = stepsOf(story)): DrivePlan {
  return {
    goal: story.goal,
    steps: steps.flatMap((step): DriveStep[] => [...(step.path === undefined ? [] : [{ kind: 'navigate' as const, path: step.path }]), stepOf(step)]),
  }
}

function stepOf({ target, say: words, wait, look, until, keys, from, clear, value }: StoryStep): DriveStep {
  const say = typeof words === 'string' ? words : words()
  if (wait) return { kind: 'wait', target, say }
  if (look) return { kind: 'spotlight', target, say }
  if (until && keys) return { kind: 'keys', target, keys, until, ...(from ? { from } : {}), ...(clear ? { clear } : {}), say }
  return value === undefined ? { kind: 'click', target, say, ...(until ? { until } : {}) } : { kind: 'fill', target, value, say }
}
