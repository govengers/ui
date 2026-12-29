// The clock of a step that runs: how much of its time is used, and when it is done if it goes on like
// this. A pause does not count.
import { computed, type ComputedRef } from 'vue'
import { useNow } from '../../../../../ui/now'
import { round } from '../rules/plan'
import type { Making, MakingStep } from '../world/hall'

const hour = 3_600_000
export interface Station {
  /** Hours of work used, everybody at it counted. */
  used: ComputedRef<number>
  /** ISO; undefined before the first piece is made, and while it stands still. */
  doneAt: ComputedRef<string | undefined>
}
export function useStation(making: () => Making | undefined, step: () => MakingStep | undefined): Station {
  const at = computed(() => making()?.running ?? null)
  const now = useNow('minute', () => at.value !== null && at.value.paused === null)
  /** Ms at work. */
  const worked = computed(() => {
    if (at.value === null) return 0
    const until = at.value.paused === null ? now.value.getTime() : Date.parse(at.value.paused.at)
    return Math.max(0, until - Date.parse(at.value.since) - at.value.rested)
  })
  return {
    used: computed(() => Math.round((worked.value / hour) * (step()?.stations ?? 1) * 10) / 10),
    doneAt: computed(() => {
      const made = step()?.made ?? 0
      const left = (making()?.row.quantity ?? 0) - made
      if (made === 0 || left === 0 || worked.value === 0 || at.value?.paused !== null) return undefined
      return new Date(now.value.getTime() + round((worked.value / made) * left)).toISOString()
    }),
  }
}
