// The writes an agent message asks the user for (D111). The server stored them; what the dock shows
// is what runs on approval.
export interface AgentWrite {
  /** An imperative with its object, for the user: 'Delete order 1042'. */
  title: string
  /** The exact values that will be written. */
  details?: { label: string; value: string }[] | undefined
  /** Deletes or cannot be undone: the Approve button is red. */
  danger?: boolean | undefined
}

export interface AgentApproval {
  /** Every write the message waits for; one answer covers them all. */
  writes: AgentWrite[]
  status: 'pending' | 'approved' | 'declined'
  /** Who approved it. */
  by?: string | undefined
  decidedAt?: string | undefined
  /** Why an approved write failed, in words for the user. */
  error?: string | undefined
}

/** The titles of what the message asks for, as one line. */
export function titles(approval: AgentApproval): string {
  return approval.writes.map(write => write.title).join(', ')
}
