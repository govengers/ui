// What the dashboard can do, for the agent (D24, D48): only what a job in the background offers. Its figures
// and lines are links to the list pages, whose actions.ts declare the rest.
import type { AgentAction } from '../../ui/agent/types'

export const actions: AgentAction[] = [
  { name: 'cancelJob', description: 'Stops a job that is waiting or running. What it has done is lost, and it does not run again.', page: 'home.dashboard', mutating: true },
  { name: 'retryJob', description: 'Runs a job again that failed, from the beginning.', page: 'home.dashboard', mutating: true },
]
