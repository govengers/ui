// What the directory can do, for the agent (D24, D48): names equal the livewire call names.
// NewCustomer.vue binds the handler with useAgentAction while the page is there.
import type { AgentAction } from '../../ui/agent/types'

export const createCustomer: AgentAction = {
  name: 'createCustomer',
  description: 'Creates a customer. Use when the user wants to add a new customer account.',
  params: { name: 'Company name', email: 'Contact email', contact: 'Who to ask for', city: 'Town', country: 'ISO 3166 country code, e.g. DE' },
  page: 'customers.directory',
  mutating: true,
}

export const actions: AgentAction[] = [createCustomer]
