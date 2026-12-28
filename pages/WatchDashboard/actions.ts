// What WatchDashboard can do, for the agent (D24, D48): names equal the livewire call names.
// needs.ts binds a handler to each with useAgentAction while the page is there.
import type { AgentAction } from '../../ui/agent/types'

const page = 'home.dashboard'

export const payOrders: AgentAction = {
  name: 'payOrders', page, mutating: true,
  description: 'Marks orders as paid. Use when the money for them has come in.',
  params: { ids: 'The ids of the orders' },
}

export const shipOrders: AgentAction = {
  name: 'shipOrders', page, mutating: true,
  description: 'Marks paid orders as shipped. Use when the parcel has left.',
  params: { ids: 'The ids of the orders' },
}

export const confirmOrder: AgentAction = {
  name: 'confirmOrder', page, mutating: true,
  description: 'Confirms the draft of an order, which is then due for payment.',
  params: { id: 'The order id' },
}

export const retryJob: AgentAction = {
  name: 'retryJob', page, mutating: true,
  description: 'Runs a job again that has stopped with an error.',
  params: { id: 'The job id' },
}

export const actions: AgentAction[] = [payOrders, shipOrders, confirmOrder, retryJob]
