// What the customer detail page can do, for the agent (D24, D48): names equal the livewire call
// names. DetailPage.vue binds a handler to each with useAgentAction while it is mounted; all act
// on the customer the page shows.
import type { AgentAction } from '../../ui/agent/types'

export const updateCustomer: AgentAction = {
  name: 'updateCustomer',
  description: 'Changes fields of the customer on this page; send only the fields that change. With status onHold or churned, reason says why.',
  params: { name: 'Company name', contact: 'Who to ask for', email: 'Contact email', country: 'ISO 3166 country code, e.g. DE', status: 'active, onHold or churned', reason: 'Why they are on hold or have left', note: 'What everybody has to know' },
  page: 'customers.detail',
  mutating: true,
}

export const addCustomerNote: AgentAction = {
  name: 'addCustomerNote',
  description: 'Writes a note into the activity of the customer on this page: what came of a call, a visit or a mail.',
  params: { text: 'The note, in full sentences' },
  page: 'customers.detail',
  mutating: true,
}

export const deleteCustomer: AgentAction = {
  name: 'deleteCustomer',
  description: 'Deletes the customer on this page for good, with all orders, and returns to the list. Use only when the user asks for it.',
  page: 'customers.detail',
  mutating: true,
}

export const actions: AgentAction[] = [updateCustomer, addCustomerNote, deleteCustomer]
