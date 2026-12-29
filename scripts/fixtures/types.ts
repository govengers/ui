// The records beside api.ts, as livewire's generator writes them: see there.
export type FeedbackType = 'bug' | 'idea' | 'question'
export type FeedbackSeverity = 'low' | 'medium' | 'high' | 'critical'
export type FeedbackStatus = 'new' | 'planned' | 'done' | 'declined'

export interface Feedback {
  id: string
  type: FeedbackType
  text: string
  about: string | null
  severity: FeedbackSeverity | null
  /** These three are left out of a list. */
  environment?: unknown
  entries?: unknown[] | null
  screenshot?: string | null
  status: FeedbackStatus
  priority: number
  note: string
  doneIn: string
  page: string | null
  createdBy: string
  createdByName: string
  createdAt: string
  updatedAt: string
}

export interface CreateFeedback {
  type: FeedbackType
  text: string
  about?: string | null
  severity: FeedbackSeverity | null
  environment: unknown
  entries: unknown[] | null
  screenshot: string | null
}

export interface UpdateFeedback {
  status?: FeedbackStatus
  priority?: number
  note?: string
  doneIn?: string
}

export interface FeedbackReceipt {
  id: string
  createdAt: string
}

export interface Notification {
  id: string
  title: string
  body: string | null
  route: string | null
  createdAt: string
  readAt: string | null
}

export interface NotificationCount {
  unread: number
}
