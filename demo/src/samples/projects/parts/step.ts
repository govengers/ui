// The one step that comes next for an issue, the same on every view: accept it, begin, hand over,
// approve, or open it again.
import type { Issue, Status } from '../model'

export interface Step {
  /** The key of its word under `projects.issue`. */
  word: 'accept' | 'start' | 'review' | 'approve' | 'reopen'
  /** The call it sends. */
  action: 'updateIssue' | 'approveReview' | 'acceptIssue'
  /** The status it leads to. */
  to: Status
}

export function nextStep({ status, reviewer }: Pick<Issue, 'status' | 'reviewer'>, person: string | undefined): Step | undefined {
  switch (status) {
    case 'backlog':
    case 'todo': return { word: 'start', action: 'updateIssue', to: 'doing' }
    case 'doing': return { word: 'review', action: 'updateIssue', to: 'review' }
    case 'review': return reviewer === person ? { word: 'approve', action: 'approveReview', to: 'done' } : undefined
    case 'done':
    case 'cancelled': return { word: 'reopen', action: 'updateIssue', to: 'todo' }
    case 'triage': return { word: 'accept', action: 'acceptIssue', to: 'todo' }
  }
}
