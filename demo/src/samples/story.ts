// The guided minute of a sample: one step at a time points at something, says what to do there, and
// goes on when it was done. Pure state and steps; StoryRunner.vue draws it.
import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue'
import type { Router } from 'vue-router'
import { resolveTarget, type DrivePlan } from '../../../ui/agent/types'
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
  start(): Promise<void>
  /** Ends the step: does what it asks for when the person did not (Go), then the next one begins. */
  go(): Promise<void>
  /** The person did it themselves. */
  next(): Promise<void>
  stop(): void
}

const pause = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds))

export function createStory(story: Story, { router, clock, patience = 6000 }: { router: Pick<Router, 'push' | 'currentRoute'>; clock: Pick<Clock, 'now' | 'set'>; patience?: number }): StoryRun {
  const current = shallowRef<RunningStep>()
  const done = shallowRef(false)
  const lost = shallowRef(false)
  let turn = 0

  async function enter(index: number): Promise<void> {
    const mine = ++turn
    const step = story.steps[index]
    lost.value = false
    if (step === undefined) {
      current.value = undefined
      done.value = true
      return
    }
    if (step.clock !== undefined) clock.set(Math.max(new Date(step.clock).getTime(), clock.now()))
    if (step.path !== undefined && step.path !== router.currentRoute.value.fullPath) await router.push(step.path)
    const { say, ...rest } = step
    const show = (): void => void (current.value = { ...rest, text: typeof say === 'string' ? say : say(), number: index + 1, total: story.steps.length })
    if (step.wait) show()
    // What the step before caused is on its way: the bubble waits for its target.
    const until = performance.now() + patience
    while (resolveTarget(step.target)?.isConnected !== true && performance.now() < until) await pause(50)
    if (mine !== turn) return
    lost.value = resolveTarget(step.target) === null
    if (step.wait && !lost.value) return enter(index + 1)
    show()
  }
  const next = (): Promise<void> => (current.value === undefined ? Promise.resolve() : enter(current.value.number))

  return {
    current, done, lost, next,
    running: computed(() => current.value !== undefined),
    start() {
      done.value = false
      return enter(0)
    },
    async go() {
      const step = current.value
      if (step === undefined || step.wait) return
      const target = step.look ? null : resolveTarget(step.target)
      if (target !== null) act(target, step.value)
      // The runner hears the click or the change like the person's own and goes on; a step that only looks goes on here.
      if (target === null) await next()
    },
    stop() {
      turn += 1
      current.value = undefined
    },
  }
}

function act(target: HTMLElement, value: string | undefined): void {
  const field = target.matches('input, textarea, select') ? target : target.querySelector<HTMLElement>('input, textarea, select')
  if (value === undefined || field === null) return target.click()
  // Vue listens to input and change; the value goes in as typing does, past the property a framework may have wrapped.
  const kind = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : field instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
  Object.getOwnPropertyDescriptor(kind.prototype, 'value')!.set!.call(field, value)
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

/** The story as the plan the Tour piece runs. */
export function planOf(story: Story): DrivePlan {
  return {
    goal: story.goal,
    steps: story.steps.flatMap((step) => {
      const say = typeof step.say === 'string' ? step.say : step.say()
      return [
        ...(step.path === undefined ? [] : [{ kind: 'navigate' as const, path: step.path }]),
        step.wait ? { kind: 'wait' as const, target: step.target, say } : step.look ? { kind: 'spotlight' as const, target: step.target, say } : step.value === undefined ? { kind: 'click' as const, target: step.target, say } : { kind: 'fill' as const, target: step.target, value: step.value, say },
      ]
    }),
  }
}
