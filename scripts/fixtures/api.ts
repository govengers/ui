// A stand-in for the generated src/api/ of a target (template-check, D61, D74): this file, types.ts and
// filters.ts, checked there, not here (tsconfig excludes scripts/fixtures: `./runtime` exists only in the
// target). The declarations the starter shell and its pages name, in the shape livewire's generator writes
// them. A real project generates these files from its registry; the server declares these reads and calls.
import type * as filters from './filters'
import * as runtime from './runtime'
import type * as types from './types'

export interface ItemParameters {
  id: string
}

export interface NotificationsListQuery extends runtime.ListQuery<runtime.SearchableFilterDocument<unknown>, 'createdAt' | '-createdAt'> {}

export interface FeedbackListQuery extends runtime.ListQuery<filters.FeedbackFilter, filters.FeedbackSortTerm> {}

export interface FeedbackDistinctQuery {
  filter?: filters.FeedbackFilter
  filterId?: string
  field: filters.FeedbackDistinctField
}

export const live = {
  notifications: runtime.liveRead<NotificationsListQuery, runtime.ListResponse<types.Notification>>({ target: 'notifications', path: '/notifications', pathParameters: [], list: true }),
  notificationCount: runtime.liveRead<runtime.NoParameters, types.NotificationCount>({ target: 'notificationCount', path: '/notifications/count', pathParameters: [], list: false }),
  feedback: runtime.liveRead<FeedbackListQuery, runtime.ListResponse<types.Feedback>>({ target: 'feedback', path: '/feedback', pathParameters: [], list: true }),
  'feedback.item': runtime.liveRead<ItemParameters, types.Feedback>({ target: 'feedback.item', path: '/feedback/{id}', pathParameters: ['id'], list: false }),
  'feedback.distinct': runtime.liveRead<FeedbackDistinctQuery, runtime.DistinctValue[]>({ target: 'feedback.distinct', path: '/feedback/distinct', pathParameters: [], list: false }),
} as const

export const calls = {
  markNotificationRead: runtime.mutation<ItemParameters, undefined, types.Notification>({ name: 'markNotificationRead', method: 'POST', path: '/notifications/{id}/read', pathParameters: ['id'], body: false, content: true, effect: { kind: 'upserts', target: 'notifications' } }),
  markAllNotificationsRead: runtime.mutation<runtime.NoParameters, undefined, types.NotificationCount>({ name: 'markAllNotificationsRead', method: 'POST', path: '/notifications/read', pathParameters: [], body: false, content: true }),
  createFeedback: runtime.mutation<runtime.NoParameters, types.CreateFeedback, types.FeedbackReceipt>({ name: 'createFeedback', method: 'POST', path: '/feedback', pathParameters: [], body: true, content: true }),
  updateFeedback: runtime.mutation<ItemParameters, types.UpdateFeedback, types.Feedback>({ name: 'updateFeedback', method: 'PATCH', path: '/feedback/{id}', pathParameters: ['id'], body: true, content: true, effect: { kind: 'upserts', target: 'feedback' } }),
} as const
