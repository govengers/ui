// The one step that comes next for an issue, the same on every view: take it in, begin, hand over,
// approve, or open it again.
import type { Issue, Status } from '../model'

export interface Step {
  /** The key of its word under `projects.issue`. */
  word: 'takeIn' | 'start' | 'review' | 'approve' | 'reopen'
  /** The call it sends. */
  action: 'updateIssue' | 'approveReview'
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
    // Into the backlog; who gives it a cycle at the same time takes it in with that (server/change.ts).
    case 'triage': return { word: 'takeIn', action: 'updateIssue', to: 'backlog' }
  }
}
