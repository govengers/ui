// The rows of the starter world: a coffee roastery's customers and orders, and one table for each
// other thing a block needs (jobs, files, tasks, notifications, a conversation). Types only:
// seed.ts makes the rows, starter.ts says how they are read and changed, api.ts re-exports the types.

import type { AgentApproval } from '../../../ui/blocks/AgentDock/approval'
import type { AgentStep } from '../../../ui/blocks/AgentDock/steps'
import type { DistinctValue } from '../api/runtime'

export type CustomerStatus = 'active' | 'onHold' | 'churned'
export type OrderStatus = 'draft' | 'open' | 'paid' | 'shipped' | 'cancelled'
/** The roastery bills everybody in euros. */
export type Currency = 'EUR'
export type UserRole = 'admin' | 'member'
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'
export type JobErrorClass = 'transient' | 'permanent' | 'lease_expired'
export type FileStatus = 'scanning' | 'ready'
export type MessageRole = 'user' | 'agent'
export type TaskStatus = 'backlog' | 'todo' | 'doing' | 'review' | 'done'

/** A customer as it is stored; what the orders say about it is added when it is read. */
export interface CustomerRow {
  id: string
  name: string
  email: string
  /** Who to ask for. */
  contact: string
  /** The address of a picture of that person; null for none. */
  contactPicture: string | null
  /** That person's number, as one writes it; "" while nobody has asked for it. */
  phone: string
  /** The address of a picture of the place; null while nobody has taken one. */
  picture: string | null
  street: string
  postalCode: string
  city: string
  country: string
  status: CustomerStatus
  tags: string[]
  /** What a colleague has to know, "" for the normal case. */
  note: string
  /** Why it is on hold, or why it left; "" while it is active. */
  reason: string
  createdAt: string
  /** The id of the user who owns the account. */
  owner: string
}

/** A customer as every read shows it. */
export interface Customer extends CustomerRow {
  /** What the paid and shipped orders add up to, in EUR and net of VAT. */
  revenue: number
  /** The newest order that was neither a draft nor cancelled. */
  lastOrderAt: string | null
  /** The last order, or the day they signed up while there is none: whom one had to do with last. */
  activeAt: string
  /** What the open orders add up to, net of VAT. */
  waiting: number
  /** What of it is past its due date. */
  overdue: number
  /** One of them is past its due date. */
  late: boolean
  /** By how many days of the calendar, of the one that waits longest; 0 while none is late. */
  lateDays: number
  /** The name of who changed the record last. */
  changedBy: string | null
  /** Name, person and town as somebody types them who leaves the accents out: the search reads it, too. */
  plain: string
}

/** Something about a customer that is not in their orders: who added, changed or noted what. */
export interface CustomerNoteRow {
  id: string
  customerId: string
  at: string
  /** The id of the user who did it. */
  by: string
  kind: 'added' | 'changed' | 'noted'
  changes: CustomerChange[]
  /** What was noted, or why it was changed. */
  text: string
}

export interface CustomerChange {
  field: string
  from: string
  to: string
}

/** One entry of a customer's history (`customerHistory`): what a colleague wrote down, changed, or that they added them. */
export interface CustomerEvent {
  id: string
  at: string
  /** The name of the user who did it; null when their account is gone. */
  by: string | null
  kind: CustomerNoteRow['kind']
  changes: CustomerChange[]
  text: string
}

/** What a customer's record leads with (`customerFigures`). */
export interface CustomerFigures {
  /** Every paid and shipped order, as in the list. */
  revenue: number
  /** Those of the last 90 days, and of the 90 days before them. */
  recent: number
  before: number
  /** The open orders, how many there are, and how many days the one that waits longest is past its due date. */
  waiting: number
  waitingOrders: number
  lateDays: number
  /** The order that has waited longest, null for none. */
  longestWaiting: string | null
  /** The twelve whole months before this one, then this one so far. */
  months: OrdersMonth[]
}

/** One line of the price list (`articles`). */
export interface PriceListItem {
  article: string
  name: string
  /** Net, in EUR. */
  price: number
  /** The rate inside Germany, in percent. */
  vat: number
}

/** One line of an order; quantity times price is its amount. */
export interface OrderLine {
  /** The article number, "ES-1000". */
  article: string
  name: string
  quantity: number
  /** Net, in EUR. */
  price: number
  /** The rate in percent; 0 outside Germany, where the customer pays it. */
  vat: number
}

/**
 * An order as it is stored. The house is paid before it ships: a draft is confirmed (open, with a
 * due date), then paid, then shipped.
 */
export interface OrderRow {
  id: string
  customerId: string
  number: string
  status: OrderStatus
  lines: OrderLine[]
  createdAt: string
  /** When somebody told the customer that it is on; null while it is a draft. */
  confirmedAt: string | null
  /** When the payment is due; null while it is a draft. */
  dueAt: string | null
  paidAt: string | null
  shippedAt: string | null
  cancelledAt: string | null
  /** Why it was cancelled, "" otherwise. */
  reason: string
  /** Where the customer was when it was placed: it decides the VAT, whatever becomes of them later. */
  country: string
  /** Where the parcel went, once it is shipped: a customer who moves takes no parcel along. */
  shippedTo?: Address | undefined
}
export type Address = Pick<CustomerRow, 'street' | 'postalCode' | 'city' | 'country'>

/** An order as every read shows it; a list leaves the lines out. */
export interface Order extends Omit<OrderRow, 'lines'> {
  lines?: OrderLine[]
  customerName: string
  /** The address of a picture of that customer's place; null for none. */
  customerPicture: string | null
  /** Where it goes: once it is shipped where it went, until then to where the customer is today. */
  goesTo: Address
  /** The customer is on hold: it is not shipped until they are not any more. */
  held: boolean
  /** The lines added up, net of VAT. */
  total: number
  vat: number
  currency: Currency
  /** Open, and the due date has passed. */
  late: boolean
}

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  avatar: string | null
  /** What this person gets by mail. */
  mailOrders: boolean
  mailPaid: boolean
  mailLate: boolean
  mailWeekly: boolean
}

/** A job as govengers/jobs' postgresadapter.View answers it (its livewireadapter `jobs` resource). */
export interface Job {
  id: string
  queue: string
  kind: string
  status: JobStatus
  attempt: number
  maximumAttempts: number
  /** Percent, null until the attempt reported progress, 100 once succeeded. */
  progress: number | null
  progressMessage: string
  /** What the handler left with SetResult; null in the items of the list read. */
  result: unknown
  /** The last failed attempt's error, "" without one. */
  error: string
  errorClass: JobErrorClass | null
  cancelRequested: boolean
  createdAt: string
  /** When the last attempt started, null before the first and while the job waits to run again. */
  startedAt: string | null
  finishedAt: string | null
}

/** An attachment; `scanning` until the server checked it. */
export interface FileItem {
  id: string
  name: string
  size: number
  type: string
  status: FileStatus
  customerId: string | null
  /** Where the file is shown from; the fake hands out an object URL of the uploaded blob. */
  url: string | null
  createdAt: string
}

export interface Settings {
  id: 'settings'
  companyName: string
  supportEmail: string
  timezone: string
  language: 'en' | 'de'
}

/** One message of the agent conversation (D26). */
export interface Message {
  id: string
  role: MessageRole
  text: string
  createdAt: string
  /** True while the agent still writes it (its text grows with each push). */
  streaming?: boolean
  /** When the answer was over. */
  endedAt?: string
  /** Why the run failed, in words for the user. */
  error?: string
  /** The person stopped it before it was through. */
  stopped?: boolean
  /** What the agent did or is doing for this answer, in words for the user (D110). */
  steps?: AgentStep[]
  /** Writes the user answers before they run (D111); the calls themselves stay on the server. */
  approval?: AgentApproval
}

/** A card of the demo board: its column is the status, its order the position (Board). */
export interface Task {
  id: string
  title: string
  status: TaskStatus
  position: number
  /** The id of the assigned user, if any. */
  assignee: string | null
  labels: string[]
  /** Markdown. */
  body: string
  createdAt: string
}

/** An API key as its owner sees it (ApiKeyManager): never the secret, only its leading part. */
export interface ApiKey {
  id: string
  name: string
  /** The non-secret start of the key ("demo_01JX..."), to recognise it. */
  prefix: string
  /** Permissions in text form, "customers:read". */
  scopes: string[]
  expiresAt: string | null
  lastUsedAt: string | null
  createdAt: string
}

/** A notification of the signed-in user (NotificationInbox); `route` is where it points, `readAt` null while unread. */
export interface Notification {
  id: string
  /** The id of the user it is for; everybody without one. */
  to?: string
  title: string
  body: string | null
  route: string | null
  /** What happened; the application draws its icon from it. */
  kind: 'request' | 'customer' | 'payment' | 'export' | 'import'
  /** The user who did it, by name. */
  by: string | null
  /** Somebody waits for an answer, until it is given. */
  open: boolean
  /** Until when. */
  due: string | null
  createdAt: string
  readAt: string | null
}

/** The value counts of every customer facet, each under the filter without its own clauses (D31). */
export interface CustomerFacets {
  status: DistinctValue[]
  country: DistinctValue[]
  owner: DistinctValue[]
  tags: DistinctValue[]
}

/** One calendar month of orders: how many were placed, and what the paid and shipped ones among them add up to. */
export interface OrdersMonth {
  /** "yyyy-MM" in the server's time zone. */
  month: string
  orders: number
  revenue: number
}

/** The months one sees run (`ordersPerMonth`), each with how far it was by the day and hour that the running one has reached: a month that is not over is held against as much of another. */
export interface OrdersMonthSoFar extends OrdersMonth {
  soFar: number
}

/** Seven days in a row (`sales`), "yyyy-MM-dd" in the server's time zone, both of them in it. */
export interface SalesWeek {
  from: string
  to: string
  orders: number
  /** Net, in EUR. */
  total: number
}

/** What was ordered in the last twelve weeks, the running day included, and in the twelve before them. */
export interface Sales {
  /** Oldest first, the empty ones with 0. */
  weeks: SalesWeek[]
  orders: number
  total: number
  /** The total of the twelve weeks before these. */
  before: number
}

/** One month of revenue, first and last day as "yyyy-MM-dd"; `orders` counts those the revenue is of. */
export interface RevenueMonth {
  from: string
  to: string
  orders: number
  revenue: number
  /** The whole month a year earlier; null when nobody knows. */
  before: number | null
}

/** The twelve whole months before this one and the one that runs (`revenueYear`): paid and shipped orders, net. */
export interface RevenueYear {
  from: string
  to: string
  orders: number
  total: number
  /** The twelve months before them; null when nobody knows. */
  before: number | null
  /** Oldest first. */
  months: RevenueMonth[]
  running: RevenueMonth
}

/** Who the same twelve months came from (`revenueByCustomer`), the largest first. */
export interface RevenueByCustomer {
  from: string
  to: string
  total: number
  /** How many bought something. */
  customers: number
  largest: { id: string; name: string; orders: number; revenue: number }[]
}

/** What the customers under a filter owe and brought in (`customersSum`). */
export interface CustomersSum {
  customers: number
  waiting: number
  revenue: number
}

/** What the orders under a filter come to (`ordersSum`). */
export interface OrdersSum {
  orders: number
  /** Net of VAT, which comes on top of it. */
  total: number
  vat: number
}

/** The orders that wait for their payment (`ordersWaiting`), and those of them whose due date has passed. */
export interface OrdersWaiting {
  orders: number
  total: number
  late: number
  lateTotal: number
  /** When it was counted. A link to the late ones asks for what was due until then, so there are as many as were counted. */
  at: string
}

/** Past its date, broken off, or waiting for one of us: in this order somebody is needed. */
export type NeedGroup = 'late' | 'stopped' | 'waiting'

/** One thing somebody has to do something about, of whatever kind the record is (`needs`). */
export interface Need {
  /** Of the need, "order:ord-0612": two tables may use the same ids. */
  id: string
  group: NeedGroup
  /** What settles it: money came in, a parcel leaves, a draft is confirmed, a job runs again, a colleague gets an answer. */
  act: 'pay' | 'ship' | 'confirm' | 'retry' | 'answer'
  /** The id of the order, the job or the question. */
  record: string
  number: string | null
  /** The customer, the kind of the job, or what a colleague asks. */
  name: string
  /** Why it is so, in a person's or the server's words; "" for the normal case. */
  note: string
  since: string
  /** Whose it is; null when nobody has it. */
  owner: { id: string; name: string } | null
  /** What somebody transfers: with VAT, in EUR. */
  amount: number | null
  /** A job that breaks off at the same place again until somebody has mended what `note` names. */
  lasting?: true | undefined
  /** The page of the record; null when it has none. */
  route: string | null
}

/** What is late, stopped or waiting: the first of each group, and how many there are of it. */
export interface Needs {
  late: number
  stopped: number
  waiting: number
  items: Need[]
}

/** One thing that happened in the last 24 hours (`lastDay`). */
export interface DayEvent {
  id: string
  kind: 'placed' | 'paid' | 'shipped' | 'stopped'
  at: string
  name: string
  number: string | null
  amount: number | null
  route: string | null
}

/** Every table of the fake database; settings is a table of one row so the store edits it like any other. */
export type FeedbackType = 'bug' | 'idea' | 'question'
export type FeedbackSeverity = 'low' | 'medium' | 'high' | 'critical'
/** `new`: nobody has decided yet. `planned`: it will be done. `done`, `declined`: over. */
export type FeedbackStatus = 'new' | 'planned' | 'done' | 'declined'

/** What somebody sent, stamped with who and when, and what became of it. */
export interface FeedbackRow {
  id: string
  type: FeedbackType
  text: string
  /** The error it was opened from, by its words. */
  about: string | null
  severity: FeedbackSeverity | null
  /** The page and the browser, the lines of the console and the picture: the item read alone has them, a list leaves them out. */
  environment: object | null
  entries: object[]
  screenshot: string | null
  status: FeedbackStatus
  /** 3 high, 2 normal, 1 low, 0 not said: so the highest number comes first. */
  priority: number
  note: string
  /** The version it is in, once it is done. */
  doneIn: string
  createdBy: string
  createdAt: string
  updatedAt: string
}
/** As the reads show it: with the name behind the id and the page it was sent from. */
export interface Feedback extends FeedbackRow {
  createdByName: string
  page: string | null
}

export interface Tables {
  feedback: FeedbackRow[]
  customers: CustomerRow[]
  customerNotes: CustomerNoteRow[]
  orders: OrderRow[]
  users: User[]
  jobs: Job[]
  files: FileItem[]
  conversation: Message[]
  tasks: Task[]
  apiKeys: ApiKey[]
  notifications: Notification[]
  settings: Settings[]
}

/** The tables whose reads show more than the stored row. */
export interface Shown {
  feedback: Feedback
  customers: Customer
  orders: Order
}
