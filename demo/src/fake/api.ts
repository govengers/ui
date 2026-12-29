// The demo's API, in the shape livewire's generator writes api.ts and filters.ts (D14, D40, D73):
// typed descriptors (reads, live, calls, uploads, downloads), the filter types and the thin
// REST functions, served by the fake engine. Block demos import from here the way a page
// imports `@/api/api`; blocks themselves import only `@/api/runtime` and `@/api/vue` and take
// these descriptors as props (D5).

import * as runtime from '../api/runtime'
import type { ApiKey, Currency, Customer, CustomerEvent, CustomerFacets, CustomerFigures, CustomerStatus, CustomersSum, DayEvent, Feedback, FeedbackSeverity, FeedbackStatus, FeedbackType, FileItem, FileStatus, Job, JobErrorClass, JobStatus, Message, MessageRole, Needs, Notification, Order, OrderStatus, OrdersMonthSoFar, OrdersSum, OrdersWaiting, PriceListItem, RevenueByCustomer, RevenueYear, Sales, Settings, Task, TaskStatus, User, UserRole } from './data'

export type { ApiKey, Currency, Customer, CustomerChange, CustomerEvent, CustomerFacets, CustomerFigures, CustomerStatus, CustomersSum, DayEvent, Feedback, FeedbackSeverity, FeedbackStatus, FeedbackType, FileItem, FileStatus, Job, JobErrorClass, JobStatus, Message, MessageRole, Need, NeedGroup, Needs, Notification, Order, OrderLine, OrderStatus, OrdersMonthSoFar, OrdersSum, OrdersWaiting, PriceListItem, RevenueByCustomer, RevenueMonth, RevenueYear, Sales, SalesWeek, Settings, Task, TaskStatus, User, UserRole } from './data'

// The generic list and filter types live in the runtime; filters.ts re-exports them (livewire D78).
export type { FilterDocument, FilterNode, ListQuery, SearchableFilterDocument, SortTerm, TimeValue } from '../api/runtime'
import type { ListQuery, SearchableFilterDocument, SortTerm, TimeValue } from '../api/runtime'

type TextCondition<Field extends string> =
  | { field: Field; op: 'eq' | 'ne' | 'contains' | 'startsWith'; value: string }
  | { field: Field; op: 'in' | 'notIn'; value: readonly string[] }
  | { field: Field; op: 'isNull'; value: boolean }
type EnumCondition<Field extends string, Value extends string> =
  | { field: Field; op: 'eq' | 'ne'; value: Value }
  | { field: Field; op: 'in' | 'notIn'; value: readonly Value[] }
  | { field: Field; op: 'isNull'; value: boolean }
type NumberCondition<Field extends string> =
  | { field: Field; op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte'; value: number }
  | { field: Field; op: 'in' | 'notIn'; value: readonly number[] }
  | { field: Field; op: 'isNull'; value: boolean }
type FlagCondition<Field extends string> = { field: Field; op: 'eq' | 'ne' | 'isNull'; value: boolean }
type TimeCondition<Field extends string> =
  | { field: Field; op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte'; value: TimeValue }
  | { field: Field; op: 'in' | 'notIn'; value: readonly TimeValue[] }
  | { field: Field; op: 'isNull'; value: boolean }
type TagsCondition<Field extends string> =
  | { field: Field; op: 'has'; value: string }
  | { field: Field; op: 'hasAny' | 'hasAll'; value: readonly string[] }
  | { field: Field; op: 'isEmpty'; value: boolean }

export type CustomersCondition =
  | TextCondition<'id' | 'name' | 'email' | 'contact' | 'city' | 'country' | 'owner'>
  | EnumCondition<'status', CustomerStatus>
  | TagsCondition<'tags'>
  | NumberCondition<'revenue' | 'waiting'>
  | FlagCondition<'late'>
  | TimeCondition<'createdAt' | 'lastOrderAt' | 'activeAt'>
export type CustomersFilter = SearchableFilterDocument<CustomersCondition>
export type CustomersSortTerm = SortTerm<'id' | 'name' | 'email' | 'contact' | 'city' | 'status' | 'country' | 'revenue' | 'waiting' | 'late' | 'lastOrderAt' | 'activeAt' | 'createdAt' | 'owner'>
export type CustomersDistinctField = 'id' | 'name' | 'email' | 'city' | 'status' | 'country' | 'revenue' | 'createdAt' | 'owner'

export type OrdersCondition =
  | TextCondition<'id' | 'customerId' | 'customerName' | 'number' | 'country'>
  | EnumCondition<'status', OrderStatus>
  | EnumCondition<'currency', Currency>
  | FlagCondition<'late' | 'held'>
  | NumberCondition<'total'>
  | TimeCondition<'createdAt' | 'dueAt' | 'paidAt' | 'shippedAt'>
export type OrdersFilter = SearchableFilterDocument<OrdersCondition>
export type OrdersSortTerm = SortTerm<'id' | 'number' | 'customerName' | 'country' | 'status' | 'total' | 'currency' | 'late' | 'createdAt' | 'dueAt' | 'paidAt' | 'shippedAt'>
export type OrdersDistinctField = 'id' | 'customerId' | 'customerName' | 'number' | 'country' | 'status' | 'late'

export type UsersCondition = TextCondition<'id' | 'name' | 'email'> | EnumCondition<'role', UserRole>
export type UsersFilter = SearchableFilterDocument<UsersCondition>
export type UsersSortTerm = SortTerm<'id' | 'name' | 'email' | 'role'>

export type JobsCondition =
  | TextCondition<'id' | 'queue' | 'kind'>
  | EnumCondition<'status', JobStatus>
  | EnumCondition<'errorClass', JobErrorClass>
  | NumberCondition<'attempt'>
  | TimeCondition<'createdAt' | 'finishedAt'>
export type JobsFilter = SearchableFilterDocument<JobsCondition>
export type JobsSortTerm = SortTerm<'id' | 'queue' | 'kind' | 'status' | 'attempt' | 'createdAt' | 'finishedAt'>

export type FilesCondition =
  | TextCondition<'id' | 'name' | 'type' | 'customerId'>
  | EnumCondition<'status', FileStatus>
  | NumberCondition<'size'>
  | TimeCondition<'createdAt'>
export type FilesFilter = SearchableFilterDocument<FilesCondition>
export type FilesSortTerm = SortTerm<'id' | 'name' | 'type' | 'size' | 'status' | 'createdAt'>

export type ConversationCondition = TextCondition<'id' | 'text'> | EnumCondition<'role', MessageRole> | TimeCondition<'createdAt'>
export type ConversationFilter = SearchableFilterDocument<ConversationCondition>
export type ConversationSortTerm = SortTerm<'id' | 'role' | 'createdAt'>

export type TasksCondition =
  | TextCondition<'id' | 'title' | 'assignee'>
  | EnumCondition<'status', TaskStatus>
  | NumberCondition<'position'>
  | TagsCondition<'labels'>
  | TimeCondition<'createdAt'>
export type TasksFilter = SearchableFilterDocument<TasksCondition>
export type TasksSortTerm = SortTerm<'id' | 'title' | 'status' | 'position' | 'assignee' | 'createdAt'>
export type ApiKeysCondition = TextCondition<'id' | 'name'> | TimeCondition<'createdAt'>
export type ApiKeysFilter = SearchableFilterDocument<ApiKeysCondition>
export type NotificationsCondition = TextCondition<'id' | 'title'> | TimeCondition<'readAt' | 'createdAt'>
export type NotificationsFilter = SearchableFilterDocument<NotificationsCondition>
export type NotificationsSortTerm = SortTerm<'id' | 'title' | 'readAt' | 'createdAt'>

export type FeedbackCondition =
  | TextCondition<'id' | 'text' | 'about' | 'page' | 'doneIn' | 'createdBy' | 'createdByName'>
  | EnumCondition<'type', FeedbackType>
  | EnumCondition<'severity', FeedbackSeverity>
  | EnumCondition<'status', FeedbackStatus>
  | NumberCondition<'priority'>
  | TimeCondition<'createdAt' | 'updatedAt'>
export type FeedbackFilter = SearchableFilterDocument<FeedbackCondition>
export type FeedbackSortTerm = SortTerm<'id' | 'type' | 'severity' | 'status' | 'priority' | 'createdAt' | 'updatedAt'>
export type FeedbackDistinctField = 'type' | 'severity' | 'status' | 'createdByName'

/** The filter document of every target a stored filter may name (D13). */
export interface FilterDocuments {
  feedback: FeedbackFilter
  customers: CustomersFilter
  orders: OrdersFilter
  users: UsersFilter
  jobs: JobsFilter
  files: FilesFilter
  conversation: ConversationFilter
  tasks: TasksFilter
  apiKeys: ApiKeysFilter
  notifications: NotificationsFilter
}

export type CustomersListQuery = ListQuery<CustomersFilter, CustomersSortTerm>
/** Orders page by cursor (D38): `after` is the `next` of the page before. */
export interface OrdersListQuery extends ListQuery<OrdersFilter, OrdersSortTerm> {
  after?: string
}
export type UsersListQuery = ListQuery<UsersFilter, UsersSortTerm>
export type JobsListQuery = ListQuery<JobsFilter, JobsSortTerm>
export type FilesListQuery = ListQuery<FilesFilter, FilesSortTerm>
export type ConversationListQuery = ListQuery<ConversationFilter, ConversationSortTerm>
export type TasksListQuery = ListQuery<TasksFilter, TasksSortTerm>

export type FeedbackListQuery = ListQuery<FeedbackFilter, FeedbackSortTerm>
export interface FeedbackDistinctQuery {
  filter?: FeedbackFilter
  filterId?: string
  field: FeedbackDistinctField
}

export type NotificationsListQuery = ListQuery<NotificationsFilter, NotificationsSortTerm>

/** The signed-in user's unread notifications, counted by the server (an object read beside the list). */
export interface NotificationCount {
  unread: number
  /** Those that wait for this user's answer, read or not. */
  needsYou: number
}

export interface ItemParameters {
  id: string
}

export interface CustomersDistinctQuery {
  filter?: CustomersFilter
  filterId?: string
  field: CustomersDistinctField
}

export interface OrdersDistinctQuery {
  filter?: OrdersFilter
  filterId?: string
  field: OrdersDistinctField
}

/** The filter of the list the sums stand under. */
export interface CustomersSumQuery {
  filter?: CustomersFilter
  filterId?: string
}

/** The filter of the list the sum stands under. */
export interface OrdersSumQuery {
  filter?: OrdersFilter
  filterId?: string
}

/** The parameters of a presence read: the record, by its id (D37). */
export interface PresenceParameters {
  key: string
}

export interface CustomerFacetsParameters {
  filter?: CustomersFilter
  filterId?: string
}

/** A page of a customer's history, the newest first; `total` is how much there is of it. */
export interface CustomerHistoryQuery extends ItemParameters {
  limit?: string
}

/** `owner: 'me'`: only what waits for the reader. `limit`: so many of each group, 25 without it. */
export interface NeedsQuery {
  owner?: 'me'
  limit?: number
}

/** The billing details: only the finance team may read them, so the demo always answers 403 forbidden. */
export interface Billing {
  plan: string
  seats: number
}

/** Every read: its socket target (D46), REST route and kind. */
export const reads = {
  customers: runtime.liveRead<CustomersListQuery, runtime.ListResponse<Customer>>({ target: 'customers', path: '/customers', pathParameters: [], list: true }),
  'customers.item': runtime.liveRead<ItemParameters, Customer>({ target: 'customers.item', path: '/customers/{id}', pathParameters: ['id'], list: false }),
  'customers.distinct': runtime.liveRead<CustomersDistinctQuery, runtime.DistinctValue[]>({ target: 'customers.distinct', path: '/customers/distinct', pathParameters: [], list: false }),
  'customers.presence': runtime.liveRead<PresenceParameters, runtime.ListResponse<runtime.PresenceItem>>({ target: 'customers.presence', path: '/customers/presence', pathParameters: [], list: true }),
  customerFacets: runtime.liveRead<CustomerFacetsParameters, CustomerFacets>({ target: 'customers.facets', path: '/customers/facets', pathParameters: [], list: false }),
  customerFigures: runtime.liveRead<ItemParameters, CustomerFigures>({ target: 'customerFigures', path: '/customers/{id}/figures', pathParameters: ['id'], list: false }),
  customerHistory: runtime.liveRead<CustomerHistoryQuery, { items: CustomerEvent[]; total: number }>({ target: 'customerHistory', path: '/customers/{id}/history', pathParameters: ['id'], list: false }),
  articles: runtime.liveRead<runtime.NoParameters, PriceListItem[]>({ target: 'articles', path: '/articles', pathParameters: [], list: false }),
  orders: runtime.liveRead<OrdersListQuery, runtime.ListResponse<Order>>({ target: 'orders', path: '/orders', pathParameters: [], list: true }),
  'orders.item': runtime.liveRead<ItemParameters, Order>({ target: 'orders.item', path: '/orders/{id}', pathParameters: ['id'], list: false }),
  'orders.distinct': runtime.liveRead<OrdersDistinctQuery, runtime.DistinctValue[]>({ target: 'orders.distinct', path: '/orders/distinct', pathParameters: [], list: false }),
  ordersPerMonth: runtime.liveRead<runtime.NoParameters, OrdersMonthSoFar[]>({ target: 'ordersPerMonth', path: '/orders/per-month', pathParameters: [], list: false }),
  ordersWaiting: runtime.liveRead<runtime.NoParameters, OrdersWaiting>({ target: 'ordersWaiting', path: '/orders/waiting', pathParameters: [], list: false }),
  customersSum: runtime.liveRead<CustomersSumQuery, CustomersSum>({ target: 'customersSum', path: '/customers/sum', pathParameters: [], list: false }),
  ordersSum: runtime.liveRead<OrdersSumQuery, OrdersSum>({ target: 'ordersSum', path: '/orders/sum', pathParameters: [], list: false }),
  revenueYear: runtime.liveRead<runtime.NoParameters, RevenueYear>({ target: 'revenueYear', path: '/revenue/year', pathParameters: [], list: false }),
  revenueByCustomer: runtime.liveRead<{ limit?: number }, RevenueByCustomer>({ target: 'revenueByCustomer', path: '/revenue/by-customer', pathParameters: [], list: false }),
  needs: runtime.liveRead<NeedsQuery, Needs>({ target: 'needs', path: '/needs', pathParameters: [], list: false }),
  lastDay: runtime.liveRead<runtime.NoParameters, DayEvent[]>({ target: 'lastDay', path: '/last-day', pathParameters: [], list: false }),
  sales: runtime.liveRead<runtime.NoParameters, Sales>({ target: 'sales', path: '/orders/sales', pathParameters: [], list: false }),
  me: runtime.liveRead<runtime.NoParameters, User>({ target: 'me', path: '/me', pathParameters: [], list: false }),
  users: runtime.liveRead<UsersListQuery, runtime.ListResponse<User>>({ target: 'users', path: '/users', pathParameters: [], list: true }),
  'users.item': runtime.liveRead<ItemParameters, User>({ target: 'users.item', path: '/users/{id}', pathParameters: ['id'], list: false }),
  jobs: runtime.liveRead<JobsListQuery, runtime.ListResponse<Job>>({ target: 'jobs', path: '/jobs', pathParameters: [], list: true }),
  'jobs.item': runtime.liveRead<ItemParameters, Job>({ target: 'jobs.item', path: '/jobs/{id}', pathParameters: ['id'], list: false }),
  files: runtime.liveRead<FilesListQuery, runtime.ListResponse<FileItem>>({ target: 'files', path: '/files', pathParameters: [], list: true }),
  conversation: runtime.liveRead<ConversationListQuery, runtime.ListResponse<Message>>({ target: 'conversation', path: '/conversation', pathParameters: [], list: true }),
  tasks: runtime.liveRead<TasksListQuery, runtime.ListResponse<Task>>({ target: 'tasks', path: '/tasks', pathParameters: [], list: true }),
  'tasks.item': runtime.liveRead<ItemParameters, Task>({ target: 'tasks.item', path: '/tasks/{id}', pathParameters: ['id'], list: false }),
  apiKeys: runtime.liveRead<runtime.NoParameters, runtime.ListResponse<ApiKey>>({ target: 'apiKeys', path: '/api-keys', pathParameters: [], list: true }),
  notifications: runtime.liveRead<NotificationsListQuery, runtime.ListResponse<Notification>>({ target: 'notifications', path: '/notifications', pathParameters: [], list: true }),
  notificationCount: runtime.liveRead<runtime.NoParameters, NotificationCount>({ target: 'notificationCount', path: '/notifications/count', pathParameters: [], list: false }),
  feedback: runtime.liveRead<FeedbackListQuery, runtime.ListResponse<Feedback>>({ target: 'feedback', path: '/feedback', pathParameters: [], list: true }),
  'feedback.item': runtime.liveRead<ItemParameters, Feedback>({ target: 'feedback.item', path: '/feedback/{id}', pathParameters: ['id'], list: false }),
  'feedback.distinct': runtime.liveRead<FeedbackDistinctQuery, runtime.DistinctValue[]>({ target: 'feedback.distinct', path: '/feedback/distinct', pathParameters: [], list: false }),
  settings: runtime.liveRead<runtime.NoParameters, Settings>({ target: 'settings', path: '/settings', pathParameters: [], list: false }),
  billing: runtime.liveRead<runtime.NoParameters, Billing>({ target: 'billing', path: '/billing', pathParameters: [], list: false }),
} as const

/** The reads a socket can subscribe to: every read here is live. */
export const live = reads

export interface CreateCustomer {
  id?: string
  name: string
  email: string
  contact?: string
  phone?: string
  street?: string
  postalCode?: string
  city?: string
  country?: string
  status?: CustomerStatus
  tags?: string[]
  note?: string
  /** With a status that is not active: why. */
  reason?: string
  owner?: string
  /** The address of a picture of their place; null for none. */
  picture?: string | null
}
export type UpdateCustomer = Partial<Omit<CreateCustomer, 'id'>>

export interface CreateOrder {
  id?: string
  customerId: string
  /** The article number and how many; name, price and VAT come from the price list. */
  lines: { article: string; quantity: number }[]
}

/** The orders a bulk step moves on: all of them, or none when one is not at that step any more (409). */
export interface OrderIDs {
  ids: string[]
}

/** What a call that changed rows answers beside its own: hand it to `undo` to take the change back. */
export interface Undo {
  undo: string
}

export type UpdateSettings = Partial<Omit<Settings, 'id'>>
/** What people change about themselves; the address and the role are not among it. */
export type UpdateMe = Partial<Omit<User, 'id' | 'email' | 'role'>>

export interface StartJob {
  kind: string
}

/** The dock mode a message is sent in (D25); background runs server side and sends none. */
export type AgentMode = 'chat' | 'guide' | 'drive'

export interface CreateApiKey {
  name: string
  scopes: string[]
  expiresAt: string | null
}

/** The create answer: the key's row plus its secret, the only time the secret is sent. */
export type CreatedApiKey = ApiKey & { secret: string }

export interface SendMessage {
  id?: string
  text: string
  mode?: AgentMode
  /** What the question is about: the ids of the chips that went along. */
  about?: readonly string[]
}

/** The user's answer to the writes an agent message waits for: only the answer, never the values (D111). */
export interface DecideWrites {
  confirm: boolean
}

export interface CreateTask {
  id?: string
  title: string
  status?: TaskStatus
}

/** Where a card goes: its column and its rank among the column's cards (Board). */
export interface MoveTask {
  status: TaskStatus
  position: number
}

/** A feedback report (FeedbackCapture): the block's FeedbackReport is this body. */
export interface CreateFeedback {
  type: FeedbackType
  text: string
  severity: FeedbackSeverity | null
  environment: object | null
  entries: object[]
  screenshot: string | null
  about?: string | undefined
}

export interface FeedbackReceipt {
  id: string
  createdAt: string
}

/** What an administrator decides about a report, only what changes. A `doneIn` stands with `done` alone: with another status the server empties it. */
export interface UpdateFeedback {
  status?: FeedbackStatus
  priority?: number
  note?: string
  doneIn?: string
}

/** Every mutation, for LiveConnection.call (the socket, with its optimistic effect, D36) and Client.call. */
export const calls = {
  createCustomer: runtime.mutation<runtime.NoParameters, CreateCustomer, Customer>({ name: 'createCustomer', method: 'POST', path: '/customers', pathParameters: [], body: true, content: true, effect: { kind: 'upserts', target: 'customers' }, clientID: 7 }),
  updateCustomer: runtime.mutation<ItemParameters, UpdateCustomer, Customer & Undo>({ name: 'updateCustomer', method: 'PATCH', path: '/customers/{id}', pathParameters: ['id'], body: true, content: true, effect: { kind: 'upserts', target: 'customers' } }),
  deleteCustomer: runtime.mutation<ItemParameters, undefined, void>({ name: 'deleteCustomer', method: 'DELETE', path: '/customers/{id}', pathParameters: ['id'], body: false, content: false, effect: { kind: 'removes', target: 'customers' } }),
  addCustomerNote: runtime.mutation<ItemParameters, { text: string }, Undo>({ name: 'addCustomerNote', method: 'POST', path: '/customers/{id}/notes', pathParameters: ['id'], body: true, content: true }),
  createOrder: runtime.mutation<runtime.NoParameters, CreateOrder, Order>({ name: 'createOrder', method: 'POST', path: '/orders', pathParameters: [], body: true, content: true, effect: { kind: 'upserts', target: 'orders', omit: ['lines'] }, clientID: 7 }),
  confirmOrder: runtime.mutation<ItemParameters, undefined, Order & Undo>({ name: 'confirmOrder', method: 'POST', path: '/orders/{id}/confirm', pathParameters: ['id'], body: false, content: true, effect: { kind: 'upserts', target: 'orders', omit: ['lines'] } }),
  payOrders: runtime.mutation<runtime.NoParameters, OrderIDs, { orders: number } & Undo>({ name: 'payOrders', method: 'POST', path: '/orders/pay', pathParameters: [], body: true, content: true }),
  shipOrders: runtime.mutation<runtime.NoParameters, OrderIDs, { orders: number } & Undo>({ name: 'shipOrders', method: 'POST', path: '/orders/ship', pathParameters: [], body: true, content: true }),
  cancelOrder: runtime.mutation<ItemParameters, { reason: string }, Order & Undo>({ name: 'cancelOrder', method: 'POST', path: '/orders/{id}/cancel', pathParameters: ['id'], body: true, content: true, effect: { kind: 'upserts', target: 'orders', omit: ['lines'] } }),
  // Every call that changed rows answers with an `undo` token; this takes the change back and answers the redo's.
  undo: runtime.mutation<runtime.NoParameters, Undo, Undo>({ name: 'undo', method: 'POST', path: '/undo', pathParameters: [], body: true, content: true }),
  updateSettings: runtime.mutation<runtime.NoParameters, UpdateSettings, Settings>({ name: 'updateSettings', method: 'PATCH', path: '/settings', pathParameters: [], body: true, content: true }),
  updateMe: runtime.mutation<runtime.NoParameters, UpdateMe, User>({ name: 'updateMe', method: 'PATCH', path: '/me', pathParameters: [], body: true, content: true }),
  deleteWorkspace: runtime.mutation<runtime.NoParameters, undefined, void>({ name: 'deleteWorkspace', method: 'DELETE', path: '/workspace', pathParameters: [], body: false, content: false }),
  startJob: runtime.mutation<runtime.NoParameters, StartJob, Job>({ name: 'startJob', method: 'POST', path: '/jobs', pathParameters: [], body: true, content: true, effect: { kind: 'upserts', target: 'jobs' } }),
  // As govengers/jobs' livewireadapter declares them: the job's view answers, upserted into the list.
  cancelJob: runtime.mutation<ItemParameters, undefined, Job>({ name: 'cancelJob', method: 'POST', path: '/jobs/{id}/cancel', pathParameters: ['id'], body: false, content: true, effect: { kind: 'upserts', target: 'jobs' } }),
  retryJob: runtime.mutation<ItemParameters, undefined, Job>({ name: 'retryJob', method: 'POST', path: '/jobs/{id}/retry', pathParameters: ['id'], body: false, content: true, effect: { kind: 'upserts', target: 'jobs' } }),
  // No upserts effect: the answer carries the secret, which must not enter a live list; the push brings the row.
  createApiKey: runtime.mutation<runtime.NoParameters, CreateApiKey, CreatedApiKey>({ name: 'createApiKey', method: 'POST', path: '/api-keys', pathParameters: [], body: true, content: true }),
  revokeApiKey: runtime.mutation<ItemParameters, undefined, void>({ name: 'revokeApiKey', method: 'DELETE', path: '/api-keys/{id}', pathParameters: ['id'], body: false, content: false, effect: { kind: 'removes', target: 'apiKeys' } }),
  sendMessage: runtime.mutation<runtime.NoParameters, SendMessage, Message>({ name: 'sendMessage', method: 'POST', path: '/conversation', pathParameters: [], body: true, content: true, effect: { kind: 'upserts', target: 'conversation' }, clientID: 7 }),
  decideWrites: runtime.mutation<ItemParameters, DecideWrites, void>({ name: 'decideWrites', method: 'POST', path: '/conversation/{id}/decision', pathParameters: ['id'], body: true, content: false }),
  createTask: runtime.mutation<runtime.NoParameters, CreateTask, Task>({ name: 'createTask', method: 'POST', path: '/tasks', pathParameters: [], body: true, content: true, effect: { kind: 'upserts', target: 'tasks' }, clientID: 7 }),
  moveTask: runtime.mutation<ItemParameters, MoveTask, Task>({ name: 'moveTask', method: 'PATCH', path: '/tasks/{id}/move', pathParameters: ['id'], body: true, content: true, effect: { kind: 'upserts', target: 'tasks' } }),
  markNotificationRead: runtime.mutation<ItemParameters, undefined, Notification>({ name: 'markNotificationRead', method: 'POST', path: '/notifications/{id}/read', pathParameters: ['id'], body: false, content: true, effect: { kind: 'upserts', target: 'notifications' } }),
  markNotificationUnread: runtime.mutation<ItemParameters, undefined, Notification>({ name: 'markNotificationUnread', method: 'DELETE', path: '/notifications/{id}/read', pathParameters: ['id'], body: false, content: true, effect: { kind: 'upserts', target: 'notifications' } }),
  createFeedback: runtime.mutation<runtime.NoParameters, CreateFeedback, FeedbackReceipt>({ name: 'createFeedback', method: 'POST', path: '/feedback', pathParameters: [], body: true, content: true }),
  updateFeedback: runtime.mutation<ItemParameters, UpdateFeedback, Feedback>({ name: 'updateFeedback', method: 'PATCH', path: '/feedback/{id}', pathParameters: ['id'], body: true, content: true, effect: { kind: 'upserts', target: 'feedback' } }),
  markAllNotificationsRead: runtime.mutation<runtime.NoParameters, undefined, NotificationCount>({ name: 'markAllNotificationsRead', method: 'POST', path: '/notifications/read', pathParameters: [], body: false, content: true }),
} as const

export type UploadContentType = 'application/pdf' | 'image/png' | 'image/jpeg' | 'text/plain' | 'text/csv'

export interface UploadFileParameters {
  /** The file name of a raw body; a multipart body names its part. */
  name?: string
  customerId?: string
}

/** Every upload (D17), REST only. */
export const uploads = {
  uploadFile: runtime.upload<UploadFileParameters, FileItem, UploadContentType>({ name: 'uploadFile', path: '/files', pathParameters: [], contentTypes: ['application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'text/csv'] }),
} as const

export interface CustomersExportQuery {
  filter?: CustomersFilter
  filterId?: string
  sort?: readonly CustomersSortTerm[]
  format?: 'csv'
}

export interface OrdersExportQuery {
  filter?: OrdersFilter
  filterId?: string
  sort?: readonly OrdersSortTerm[]
  format?: 'csv'
}

/** Every export (D35), REST only. */
export const downloads = {
  customers: runtime.exportTarget<CustomersExportQuery>({ target: 'customers', path: '/customers/export' }),
  orders: runtime.exportTarget<OrdersExportQuery>({ target: 'orders', path: '/orders/export' }),
} as const

/** GET /api/v1/customers (socket target 'customers'). */
export function getCustomers(client: runtime.Client, parameters: CustomersListQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ListResponse<Customer>> {
  return client.read(reads.customers, parameters, options)
}

/** GET /api/v1/customers/{id} (socket target 'customers.item'). */
export function getCustomersItem(client: runtime.Client, parameters: ItemParameters, options?: runtime.RequestOptions): Promise<Customer> {
  return client.read(reads['customers.item'], parameters, options)
}

/** GET /api/v1/customers/distinct (socket target 'customers.distinct'). */
export function getCustomersDistinct(client: runtime.Client, parameters: CustomersDistinctQuery, options?: runtime.RequestOptions): Promise<runtime.DistinctValue[]> {
  return client.read(reads['customers.distinct'], parameters, options)
}

/** GET /api/v1/customers/presence (socket target 'customers.presence'). */
export function getCustomersPresence(client: runtime.Client, parameters: PresenceParameters, options?: runtime.RequestOptions): Promise<runtime.ListResponse<runtime.PresenceItem>> {
  return client.read(reads['customers.presence'], parameters, options)
}

/** GET /api/v1/customers/facets (socket target 'customers.facets'). */
export function getCustomerFacets(client: runtime.Client, parameters: CustomerFacetsParameters = {}, options?: runtime.RequestOptions): Promise<CustomerFacets> {
  return client.read(reads.customerFacets, parameters, options)
}

/** GET /api/v1/orders (socket target 'orders'). */
export function getOrders(client: runtime.Client, parameters: OrdersListQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ListResponse<Order>> {
  return client.read(reads.orders, parameters, options)
}

/** GET /api/v1/orders/per-month (socket target 'ordersPerMonth'). */
export function getOrdersPerMonth(client: runtime.Client, options?: runtime.RequestOptions): Promise<OrdersMonthSoFar[]> {
  return client.read(reads.ordersPerMonth, {}, options)
}

/** GET /api/v1/orders/waiting (socket target 'ordersWaiting'). */
export function getOrdersWaiting(client: runtime.Client, options?: runtime.RequestOptions): Promise<OrdersWaiting> {
  return client.read(reads.ordersWaiting, {}, options)
}

/** GET /api/v1/orders/sales (socket target 'sales'). */
export function getSales(client: runtime.Client, options?: runtime.RequestOptions): Promise<Sales> {
  return client.read(reads.sales, {}, options)
}

/** GET /api/v1/customers/sum (socket target 'customersSum'). */
export function getCustomersSum(client: runtime.Client, parameters: CustomersSumQuery = {}, options?: runtime.RequestOptions): Promise<CustomersSum> {
  return client.read(reads.customersSum, parameters, options)
}

/** GET /api/v1/orders/sum (socket target 'ordersSum'). */
export function getOrdersSum(client: runtime.Client, parameters: OrdersSumQuery = {}, options?: runtime.RequestOptions): Promise<OrdersSum> {
  return client.read(reads.ordersSum, parameters, options)
}

/** GET /api/v1/revenue/year (socket target 'revenueYear'). */
export function getRevenueYear(client: runtime.Client, options?: runtime.RequestOptions): Promise<RevenueYear> {
  return client.read(reads.revenueYear, {}, options)
}

/** GET /api/v1/revenue/by-customer (socket target 'revenueByCustomer'). */
export function getRevenueByCustomer(client: runtime.Client, parameters: { limit?: number } = {}, options?: runtime.RequestOptions): Promise<RevenueByCustomer> {
  return client.read(reads.revenueByCustomer, parameters, options)
}

/** GET /api/v1/me (socket target 'me'): the signed-in user. */
export function getMe(client: runtime.Client, options?: runtime.RequestOptions): Promise<User> {
  return client.read(reads.me, {}, options)
}

/** GET /api/v1/orders/{id} (socket target 'orders.item'). */
export function getOrdersItem(client: runtime.Client, parameters: ItemParameters, options?: runtime.RequestOptions): Promise<Order> {
  return client.read(reads['orders.item'], parameters, options)
}

/** GET /api/v1/users (socket target 'users'). */
export function getUsers(client: runtime.Client, parameters: UsersListQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ListResponse<User>> {
  return client.read(reads.users, parameters, options)
}

/** GET /api/v1/users/{id} (socket target 'users.item'). */
export function getUsersItem(client: runtime.Client, parameters: ItemParameters, options?: runtime.RequestOptions): Promise<User> {
  return client.read(reads['users.item'], parameters, options)
}

/** GET /api/v1/jobs (socket target 'jobs'). */
export function getJobs(client: runtime.Client, parameters: JobsListQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ListResponse<Job>> {
  return client.read(reads.jobs, parameters, options)
}

/** GET /api/v1/jobs/{id} (socket target 'jobs.item'). */
export function getJobsItem(client: runtime.Client, parameters: ItemParameters, options?: runtime.RequestOptions): Promise<Job> {
  return client.read(reads['jobs.item'], parameters, options)
}

/** GET /api/v1/files (socket target 'files'). */
export function getFiles(client: runtime.Client, parameters: FilesListQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ListResponse<FileItem>> {
  return client.read(reads.files, parameters, options)
}

/** GET /api/v1/conversation (socket target 'conversation'). */
export function getConversation(client: runtime.Client, parameters: ConversationListQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ListResponse<Message>> {
  return client.read(reads.conversation, parameters, options)
}

/** GET /api/v1/tasks (socket target 'tasks'). */
export function getTasks(client: runtime.Client, parameters: TasksListQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ListResponse<Task>> {
  return client.read(reads.tasks, parameters, options)
}

/** GET /api/v1/tasks/{id} (socket target 'tasks.item'). */
export function getTasksItem(client: runtime.Client, parameters: ItemParameters, options?: runtime.RequestOptions): Promise<Task> {
  return client.read(reads['tasks.item'], parameters, options)
}

/** GET /api/v1/settings (socket target 'settings'). */
export function getSettings(client: runtime.Client, options?: runtime.RequestOptions): Promise<Settings> {
  return client.read(reads.settings, {}, options)
}

/** GET /api/v1/needs (socket target 'needs'). */
export function getNeeds(client: runtime.Client, parameters: NeedsQuery = {}, options?: runtime.RequestOptions): Promise<Needs> {
  return client.read(reads.needs, parameters, options)
}

/** GET /api/v1/last-day (socket target 'lastDay'). */
export function getLastDay(client: runtime.Client, options?: runtime.RequestOptions): Promise<DayEvent[]> {
  return client.read(reads.lastDay, {}, options)
}

/** GET /api/v1/billing (socket target 'billing'): always 403 forbidden in the demo. */
export function getBilling(client: runtime.Client, options?: runtime.RequestOptions): Promise<Billing> {
  return client.read(reads.billing, {}, options)
}

/** POST /api/v1/customers, answering 201. */
export function createCustomer(client: runtime.Client, body: CreateCustomer, options?: runtime.CallOptions): Promise<Customer> {
  return client.call(calls.createCustomer, {}, body, options)
}

/** PATCH /api/v1/customers/{id}, answering 200. */
export function updateCustomer(client: runtime.Client, parameters: ItemParameters, body: UpdateCustomer, options?: runtime.CallOptions): Promise<Customer & Undo> {
  return client.call(calls.updateCustomer, parameters, body, options)
}

/** DELETE /api/v1/customers/{id}, answering 204. */
export function deleteCustomer(client: runtime.Client, parameters: ItemParameters, options?: runtime.CallOptions): Promise<void> {
  return client.call(calls.deleteCustomer, parameters, undefined, options)
}

/** POST /api/v1/orders, answering 201. */
export function createOrder(client: runtime.Client, body: CreateOrder, options?: runtime.CallOptions): Promise<Order> {
  return client.call(calls.createOrder, {}, body, options)
}

/** PATCH /api/v1/settings, answering 200. */
export function updateSettings(client: runtime.Client, body: UpdateSettings, options?: runtime.CallOptions): Promise<Settings> {
  return client.call(calls.updateSettings, {}, body, options)
}

/** POST /api/v1/jobs, answering 201; the job then runs and its progress arrives live (D29). */
export function startJob(client: runtime.Client, body: StartJob, options?: runtime.CallOptions): Promise<Job> {
  return client.call(calls.startJob, {}, body, options)
}

/** POST /api/v1/jobs/{id}/cancel, answering 200; 409 for a finished job. */
export function cancelJob(client: runtime.Client, parameters: ItemParameters, options?: runtime.CallOptions): Promise<Job> {
  return client.call(calls.cancelJob, parameters, undefined, options)
}

/** POST /api/v1/jobs/{id}/retry, answering 200; 409 for a job that did not fail. */
export function retryJob(client: runtime.Client, parameters: ItemParameters, options?: runtime.CallOptions): Promise<Job> {
  return client.call(calls.retryJob, parameters, undefined, options)
}

/** POST /api/v1/conversation, answering 201 (D26). */
export function sendMessage(client: runtime.Client, body: SendMessage, options?: runtime.CallOptions): Promise<Message> {
  return client.call(calls.sendMessage, {}, body, options)
}

/** POST /api/v1/tasks, answering 201. */
export function createTask(client: runtime.Client, body: CreateTask, options?: runtime.CallOptions): Promise<Task> {
  return client.call(calls.createTask, {}, body, options)
}

/** PATCH /api/v1/tasks/{id}/move, answering 200 with the moved task. */
export function moveTask(client: runtime.Client, parameters: ItemParameters, body: MoveTask, options?: runtime.CallOptions): Promise<Task> {
  return client.call(calls.moveTask, parameters, body, options)
}

/** POST /api/v1/files: a raw body, or multipart with the part "file"; at most 10 MiB, answering 201 once received. */
export function uploadFile(client: runtime.Client, parameters: UploadFileParameters, file: Blob, options?: runtime.UploadOptions<UploadContentType>): Promise<FileItem> {
  return client.upload(uploads.uploadFile, parameters, file, options)
}

/** The URL of GET /api/v1/customers/export, for a link the browser downloads (D35). */
export function customersExportURL(client: runtime.Client, parameters: CustomersExportQuery = {}): string {
  return client.exportURL(downloads.customers, parameters)
}

/** GET /api/v1/customers/export as a blob (D35). */
export function downloadCustomersExport(client: runtime.Client, parameters: CustomersExportQuery = {}, options?: runtime.RequestOptions): Promise<runtime.ExportDownload> {
  return client.download(downloads.customers, parameters, options)
}

/** POST /api/v1/filters: stores a filter (D13); an unnamed one is a registration the client remembers (D54). */
export function saveFilter<Target extends keyof FilterDocuments>(
  client: runtime.Client,
  request: runtime.FilterRequest<FilterDocuments[Target]> & { resource: Target },
  options?: runtime.RequestOptions,
): Promise<runtime.FilterItem<FilterDocuments[Target]>> {
  return client.saveFilter(request, options)
}

/** GET /api/v1/filters: the caller's named filters, of one target or of every one. */
export function listFilters(client: runtime.Client, resource?: keyof FilterDocuments, options?: runtime.RequestOptions): Promise<runtime.ListResponse<runtime.FilterItem>> {
  return client.listFilters(resource, options)
}

/** DELETE /api/v1/filters/{id}: removes one of the caller's filters. */
export function deleteFilter(client: runtime.Client, id: string, options?: runtime.RequestOptions): Promise<void> {
  return client.deleteFilter(id, options)
}
