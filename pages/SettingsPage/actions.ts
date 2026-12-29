// What the settings can do, for the agent (D24, D48): names equal the livewire call names.
// SettingsPage.vue binds the first two while it is mounted, DeleteWorkspace.vue the third.
import type { AgentAction } from '../../ui/agent/types'

export const updateSettings: AgentAction = {
  name: 'updateSettings',
  description: 'Changes the workspace for everybody: company name, support email, time zone, language of mails and new members. Send only the fields to change.',
  params: {
    companyName: 'The company name shown in the app and in mails',
    supportEmail: 'Where customers write to',
    timezone: 'IANA time zone, e.g. Europe/Berlin',
    language: 'Language of mails and of new members: en or de',
  },
  page: 'settings.general',
  mutating: true,
}

export const updateMe: AgentAction = {
  name: 'updateMe',
  description: 'Changes the signed-in person: the name, and which mails they get. Send only the fields to change.',
  params: {
    name: 'The name the others see',
    mailOrders: 'true or false: a mail for every new order',
    mailPaid: 'true or false: a mail when a payment came in',
    mailLate: 'true or false: a mail when a payment is late',
    mailWeekly: 'true or false: the week in figures, on Mondays',
  },
  page: 'settings.general',
  mutating: true,
}

export const deleteWorkspace: AgentAction = {
  name: 'deleteWorkspace',
  description: 'Deletes the whole workspace for good. Only asks the question; the person types the name of the company and confirms.',
  page: 'settings.general',
  mutating: true,
}

export const actions: AgentAction[] = [updateSettings, updateMe, deleteWorkspace]
