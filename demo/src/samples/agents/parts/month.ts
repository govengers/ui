// What this month has cost so far, the same for every view that says it: as long as the provider has not
// reported today, all of them end with yesterday.
import { computed, type ComputedRef } from 'vue'
import { costsOf, type AgentCosts, type Costs } from '../rules/costs'
import { useStore } from '../store'
import { useWords } from './words'

export interface Month { costs: ComputedRef<Costs>; of(agent: string): AgentCosts | undefined }
export function useMonth(): Month {
  const { state, late } = useStore()
  const { now } = useWords()
  const costs = computed(() => costsOf(state.value, now.value.getTime(), late.value))
  return { costs, of: (agent) => costs.value.agents.find((each) => each.agent.id === agent) }
}
