// What Lathwork can do from a sentence on every view, each by the name of its call, so that an assistant and the
// server mean the same. They go through commands.ts like a press: with the toast, the way back and a refusal in
// words. What only one view can do, that view binds itself (Timeline.vue, Cycle.vue).
import { useAgentAction } from '../../../../ui/agent/registry'
import type { Commands, IssuePatch } from './commands'
import type { OpenNewIssue } from './newIssue'

export function useActions({ updateIssue, planIssue }: Commands, create: OpenNewIssue): void {
  const page = 'everywhere'
  useAgentAction({ name: 'createIssue', page, description: 'Opens the form for a new issue', mutating: false }, () => create())
  useAgentAction({
    name: 'updateIssue', page, description: 'Changes an issue: who has it, how far it is, which cycle it is in',
    params: { id: 'The issue, FW-214', status: 'todo, doing, review or done', assignee: 'The id of the person', priority: 'urgent, high, medium, low or none', cycle: 'The number of the cycle', estimate: 'Working days', due: 'A day, 2027-02-12' },
  }, ({ id, ...patch }) => updateIssue({ id: String(id), title: '' }, patch as IssuePatch))
  useAgentAction({
    name: 'planIssue', page, description: 'Plans an issue for a person in a week',
    params: { id: 'The issue, FW-219', person: 'The id of the person', week: 'The Monday of the week, 2027-02-08' },
  }, ({ id, person, week }) => planIssue({ id: String(id), assignee: null, week: null }, String(person), String(week)))
}
