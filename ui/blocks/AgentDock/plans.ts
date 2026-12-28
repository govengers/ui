// The plan the user started from a message (D25): Show me walks its stops with Next and Back while
// the user acts, Do it hands it to the AgentCursor. One runs at a time; how a driven plan ended
// stays known, so its message can say so.
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import type { DrivePlan } from '../../agent/types'
import { guideStops, type GuideStop } from './dock'
import type { PlanProgress } from './steps'

export interface PlansOptions {
  navigate: (path: string) => void
  /** A plan starts or the last one ended. */
  running: (running: boolean) => void
}

export function usePlans(options: PlansOptions) {
  const guide = shallowRef<{ stops: GuideStop[]; index: number } | null>(null)
  const stop = computed(() => guide.value?.stops[guide.value.index])
  let guidePath: string | undefined

  function showMe(plan: DrivePlan) {
    driving.value = null
    guidePath = undefined
    guide.value = { stops: guideStops(plan), index: 0 }
    visit()
  }

  function move(by: number) {
    if (!guide.value) return
    const index = guide.value.index + by
    guide.value = index < guide.value.stops.length ? { ...guide.value, index: Math.max(0, index) } : null
    visit()
  }

  function visit() {
    const path = stop.value?.path
    if (path === undefined || path === guidePath) return
    guidePath = path
    options.navigate(path)
  }

  const driving = shallowRef<DrivePlan | null>(null)
  const cursor = useTemplateRef<{ stop(): void }>('cursor')
  /** Where the driven plan stands, or stood when it ended, and the message it came from. */
  const progress = shallowRef<PlanProgress & { id: string }>()

  function doIt(id: string, plan: DrivePlan) {
    if (driving.value !== null && progress.value?.id === id) return // it runs already; a push may have built the plan anew
    guide.value = null
    driving.value = plan
    progress.value = { id, index: 0, state: 'running' }
  }

  function step(index: number) {
    if (progress.value) progress.value = { ...progress.value, index }
  }

  function ended(state: 'done' | 'stopped' | 'failed') {
    driving.value = null
    if (progress.value) progress.value = { ...progress.value, state }
  }

  function takeOver() {
    if (driving.value) cursor.value?.stop()
    guide.value = null
  }

  const running = computed(() => guide.value !== null || driving.value !== null)
  watch(running, options.running)
  // Closing the dock ends its plan: without this the shell would keep the next dock collapsed.
  onBeforeUnmount(() => {
    if (running.value) options.running(false)
  })

  return { guide, stop, showMe, move, driving, progress, doIt, step, ended, takeOver }
}
