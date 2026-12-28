// What MosaicDashboard can do, for the agent (D24, D48): the work of the day that stands in its large tile.
// MosaicDashboard.vue binds the handler with useAgentAction while it is mounted.
import type { AgentAction } from '../../ui/agent/types'

export const shipOrders: AgentAction = {
  name: 'shipOrders',
  description: 'Marks paid orders as shipped. Use when the user says that parcels have left; all of them or none goes through.',
  params: { ids: 'The order ids, comma-separated' },
  page: 'home.dashboard',
  mutating: true,
}

export const actions: AgentAction[] = [shipOrders]
