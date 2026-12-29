// The rows of the application. Amounts are whole cents, a Day is "2027-01-11" (what is printed on a
// document), a Moment is an ISO time (when somebody did something). What a page shows of a row
// (names behind ids, how long it is kept) is added in world/shown.ts.
import type { CalendarKey } from '../../../../../ui/blocks/RangePicker/range'

export type Id = string
export type Day = string
export type Moment = string
export type Cents = number

export interface Person {
  id: Id
  name: string
  role: string
  /** In which the archive writes to them. */
  language?: 'en' | 'de'
}

/** A company or person the documents come from or go to; its letterhead is drawn from this (sheets/). */
export interface Partner {
  id: Id
  name: string
  /** As it is said in a title or a narrow list: "Harkemper". */
  short: string
  what: string
  address: readonly string[]
  phone?: string
  email?: string
  /** The line at the foot of a letter: register, tax number. */
  register?: string
  bank?: { name: string; iban: string }
  /** Our number with them. */
  customerNumber?: string
}

export interface Folder {
  id: Id
  parent: Id | null
  name: string
  /** Only these people may open it. */
  restrictedTo?: Id[]
  /** When the person who is signed in asked them to. */
  askedAt?: Moment
}

export const documentTypes = ['invoice', 'offer', 'contract', 'lease', 'letter', 'bankStatement', 'annualAccounts', 'inspection', 'temperatureLog', 'dataSheet', 'instruction', 'insurance', 'record'] as const
export type DocumentType = (typeof documentTypes)[number]

export const documentStates = ['reading', 'incoming', 'draft', 'inApproval', 'approved', 'sentBack', 'filed'] as const
export type DocumentState = (typeof documentStates)[number]

/** What was read from a page, or is known of it. How a value is written: model/fields.ts. */
export interface Field {
  key: FieldKey
  value: string
  /** The block on the page it was read from (papers/types.ts). */
  anchor: string | null
  /** Why a person has to look at it: the print is hard to read there. */
  unsure?: 'faint'
}
export type FieldKey = 'supplier' | 'amount' | 'discount' | 'discountUntil' | 'payBy' | 'order' | 'number' | 'period' | 'landlord' | 'rent' | 'rentBefore' | 'term' | 'notice' | 'customer' | 'places' | 'object' | 'inspected' | 'nextInspection' | 'area' | 'valid' | 'insurer' | 'premium' | 'sender' | 'year'

export interface DocumentRow {
  id: Id
  title: string
  /** null until somebody or the recognition has said what it is. */
  type: DocumentType | null
  state: DocumentState
  /** null: still on the desk. */
  folder: Id | null
  partner: Id | null
  /** The day on the document, not the day it came. */
  date: Day | null
  /** Gross. */
  amount: Cents | null
  fields: Field[]
  tags: string[]
  owner: Id
  /** The current version. */
  version: number
  source: 'mail' | 'scan' | 'upload' | 'created'
  arrivedAt: Moment
  /** Where the paper original stands. */
  paperCopy: string | null
  /** Contracts: the period of retention begins with this. */
  endsOn: Day | null
  /** "Keep longer" of the retention view: overrules the class. */
  keepLonger: { until: Day; reason: string; by: Id } | null
  hold: { reason: string; by: Id; at: Moment } | null
  duplicateOf: Id | null
  /** Where the recognition would put it. */
  suggestedFolder: Id | null
  trashedAt: Moment | null
}

export interface Version {
  id: Id
  document: Id
  number: number
  by: Id
  at: Moment
  /** Bytes. */
  size: number
  note: string
  /** It is an older one once more. */
  copyOf?: number
  /** It was signed or approved, and counts until a newer one is (rules/force.ts). Not said of the current one: its document says so. */
  agreed?: true | undefined
  /** What stands on it: a key of papers/, or the sheets themselves for a document the application made. */
  paper: string | null
  /** A file somebody dropped in: it is shown as it is. */
  file?: { name: string; type: string; url: string }
}

export interface Decision {
  by: Id
  at: Moment
  answer: 'approved' | 'sentBack'
  comment?: string
}
/** Who gave a step to whom, and why; `before`: how it had come to them. */
export interface HandedOver { person: Id; to: Id; reason: string; at: Moment; before?: HandedOver }
export interface Step {
  people: Id[]
  /** One of them is enough, or all of them. */
  rule: 'one' | 'all'
  decisions: Decision[]
  /** `to` has the place of `person` now; the others of the step have what they had. */
  handedFrom?: HandedOver
}
export interface Route {
  id: Id
  document: Id
  version: number
  askedBy: Id
  at: Moment
  due: Day
  message: string
  steps: Step[]
  state: 'open' | 'sentBack' | 'done' | 'withdrawn'
  /** Since when it waits for whom it waits. */
  since: Moment
  finishedAt: Moment | null
  remindedAt: Moment | null
}

export interface Note {
  id: Id
  document: Id
  version: number
  page: number
  /** The block it points at. */
  block: string
  /** Where its pin stands, in shares of the page from its left upper corner. */
  x: number
  y: number
  by: Id
  at: Moment
  text: string
  resolvedAt: Moment | null
  /** Who settled it: often somebody else than who wrote it. */
  resolvedBy?: Id
}

export interface Share {
  id: Id
  token: string
  title: string
  documents: { id: Id; version: number }[]
  forWhom: string
  by: Id
  at: Moment
  ends: Day
  password: string | null
  download: boolean
  note: string
  revokedAt: Moment | null
  /** When it was opened; by whom nobody can know. */
  visits: { at: Moment }[]
}

export interface SavedSearch {
  id: Id
  name: string
  query: string
  where: SearchClause[]
  /** Whoever saved it hears of every new document that it finds. */
  notify: boolean
}
/** What a search asks besides its words: one of the fields a list of documents can be narrowed by (world/index.ts), and what of it. */
export interface SearchClause {
  key: 'type' | 'state' | 'from' | 'within' | 'tags' | 'date' | 'gross' | 'endsOn' | 'nextInspection'
  values: string[]
  /** Everything but these. */
  negate?: boolean | undefined
  /** With `calendar` it has a name, "this month", and its days are those of the day one asks. */
  days?: { from: Day | ''; to: Day | ''; calendar?: CalendarKey | undefined } | undefined
  /** In euros, as people type it; both ends belong to it. */
  numbers?: { from?: number | undefined; to?: number | undefined } | undefined
}

/** What somebody did, beyond what the other rows already say (world/history.ts puts both together). */
export interface Activity {
  id: Id
  document: Id
  by: Id
  at: Moment
  what: ActivityKind
  /** What was changed: a field, or one of the document's own values. The old and the new one are as they are stored. */
  field?: ChangedValue
  from?: string
  to?: string
}
export type ChangedValue = FieldKey | 'title' | 'type' | 'partner' | 'date' | 'owner' | 'paperCopy'
export type ActivityKind = 'filed' | 'moved' | 'tagged' | 'changed' | 'trashed' | 'restored' | 'held' | 'released' | 'keptLonger' | 'withdrew' | 'reminded'

export interface Notification {
  id: Id
  /** Who did it: one of us, or a company. null for what only came to pass. */
  by: { name: string; kind: 'person' | 'company' } | null
  what: NewsKind
  /** The names in the sentence: a title, a person, what they said. */
  about: Record<string, string>
  route: string | null
  createdAt: Moment
  readAt: Moment | null
}
export type NewsKind = 'approved' | 'opened' | 'overdue' | 'found'

/** One run of the destruction, and what it left. */
export interface Destruction {
  id: Id
  /** What was to go. */
  documents: Id[]
  /** So many it has come to: they are gone, or they stayed. */
  done: number
  /** These it came to and left alone: somebody had put them on hold meanwhile, kept them longer or asked for an approval. */
  stayed: Id[]
  /** Stopped: what was gone by then has its record, the rest is where it was. */
  status: 'running' | 'stopped' | 'completed'
  /** What of the gone lies on paper as well: somebody has to go to the binder. */
  shred: { title: string; place: string }[]
  /** The record it leaves; null while it runs, and when it was stopped before the first one. */
  record: Id | null
  startedAt: Moment
}

/** Every table of the world. */
export interface Tables {
  people: Person[]
  partners: Partner[]
  folders: Folder[]
  documents: DocumentRow[]
  versions: Version[]
  routes: Route[]
  notes: Note[]
  shares: Share[]
  searches: SavedSearch[]
  activity: Activity[]
  notifications: Notification[]
  destructions: Destruction[]
}
