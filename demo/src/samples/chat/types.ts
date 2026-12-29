// The words of Loftbell, a team chat. Rows are plain data; what follows from them (unread, who waits
// for whom, what is left of the money) is worked out in derive/ and stored nowhere.

export type Id = string
/** The wall clock of the office, "2027-01-19T07:31:00.000": the same for every visitor, and it compares as text. */
export type Moment = string

export type Presence = 'online' | 'busy' | 'offline'
export interface Person {
  id: Id
  name: string
  role: string
  presence: Presence
  status?: string | undefined
  /** Their clock against the office's, in hours: -1 in Porto. */
  hoursAhead: number
  /** When they work, on their own clock. */
  hours: readonly [string, string]
  guest?: true
  /** Posts by itself: carriers, systems. It has no presence and answers nobody. */
  app?: true
}

export interface Workspace { id: Id; name: string }

interface InWorkspace { id: Id; workspace: Id }
export interface Channel extends InWorkspace {
  kind: 'channel'
  name: string
  purpose: string
  private: boolean
  archivedAt?: Moment | undefined
  members: readonly Id[]
  /** Members who play no part in this sample. */
  others: number
  createdBy: Id
  createdAt: Moment
  /** Only they post; everybody else reacts and replies. */
  postOnly?: readonly Id[] | undefined
}
/** A conversation between you and one or more people. */
export interface Direct extends InWorkspace {
  kind: 'direct'
  /** Everybody but you. */
  people: readonly Id[]
}
export type Conversation = Channel | Direct

/** Your place in a channel: there is one exactly while you are a member. */
export interface Seat {
  /** The channel. */
  id: Id
  /** The heading it stands under in your list. */
  section: string
  rank: number
  /** What is new there stands under Following in Catch up. */
  followed: boolean
}

export type Mark = 'agree' | 'onIt' | 'done' | 'looking' | 'thanks' | 'question' | 'wellDone' | 'no'
export interface Reaction { mark: Mark | { word: string }; by: readonly Id[] }

/** expired: nobody answered in time. withdrawn: whoever asked takes it back, because something has changed. */
export type DecisionStatus = 'open' | 'approved' | 'declined' | 'expired' | 'withdrawn'
export interface Decision {
  title: string
  values: readonly { label: string; value: string }[]
  /** Cents. What it would leave of the project's contingency is worked out. */
  amount?: number | undefined
  /** The project whose contingency pays for it. */
  project?: Id | undefined
  of: Id
  /** Answer until. */
  until: Moment
  status: DecisionStatus
  decidedAt?: Moment | undefined
  /** Cents of the contingency that were left when it was approved: what is spent later does not change that. */
  left?: number | undefined
  note?: string | undefined
  /** What stands in the channel once it is approved. */
  outcome?: string | undefined
}

export interface Message {
  id: Id
  /** The conversation. */
  in: Id
  /** The first message of the thread it answers in. */
  thread?: Id | undefined
  from: Id
  at: Moment
  /** Markdown, as the person wrote it. @Name and #channel are mentions. */
  text: string
  files?: readonly Id[] | undefined
  reactions?: readonly Reaction[] | undefined
  decision?: Decision | undefined
  editedAt?: Moment | undefined
  deletedAt?: Moment | undefined
  /** On its way, held back until the line is there again, or refused. Without it: delivered. */
  state?: 'sending' | 'waiting' | 'failed' | undefined
  /** A reply that stands in the channel, too. */
  alsoInChannel?: true | undefined
  /** Kept in view for everybody: it stands beside the channel. */
  pinned?: { by: Id; at: Moment } | undefined
  /** A talk that ended. */
  call?: { seconds: number; people: readonly Id[]; notes: string; /** What was shown, in its order. */ files?: readonly Id[] | undefined } | undefined
}

/** What a thread led to. With `status` it is the answer to a decision that nobody has carried out yet. */
export interface Outcome { message: Id; text: string; by: Id; at: Moment; status?: 'approved' | 'declined' | undefined; /** The question whose answer was carried out with it. */ decision?: Id | undefined }
export interface Thread {
  /** The first message. */
  id: Id
  /** Without one, the first sentence of the first message. */
  title?: string | undefined
  followers: readonly Id[]
  outcome?: Outcome | undefined
}

export type FileKind = 'image' | 'drawing' | 'document'
export interface FileItem {
  id: Id
  workspace: Id
  name: string
  kind: FileKind
  /** Tenths of a megabyte, so that sums come out even. */
  tenths: number
  from: Id
  at: Moment
  pages?: number | undefined
  /** The version before this one. */
  replaces?: Id | undefined
  /** What a picture of it shows, for those who do not see it. */
  shows?: string | undefined
}

/** Up to where you have read, per conversation and per thread. */
export interface Read { id: Id; until: Moment }

/** A conversation, a thread or one message that waits for you, comes back later, or is done. Its id is the place's (derive/places.ts). */
export interface Item {
  id: Id
  conversation: Id
  thread?: Id | undefined
  /** Only this message, put aside for later. */
  message?: Id | undefined
  state: 'waiting' | 'later' | 'done'
  /** When it comes back; without one it stays in Later until you take it out. */
  until?: Moment | undefined
  /** When you decided so. */
  since?: Moment | undefined
}

export interface Draft { id: Id; text: string; files: readonly Id[] }
export interface Scheduled { id: Id; place: Place; text: string; files?: readonly Id[] | undefined; alsoInChannel?: true | undefined; at: Moment }

export interface Huddle {
  /** The conversation it belongs to. */
  id: Id
  state: 'calling' | 'running' | 'unanswered'
  startedAt?: Moment | undefined
  people: readonly Id[]
  /** Called into it, and not there yet. */
  invited?: readonly Id[] | undefined
  /** Called into it, and did not come. */
  missed?: readonly Id[] | undefined
  muted: boolean
  /** What everybody in it looks at, and who shows it. */
  file?: Id | undefined
  fileBy?: Id | undefined
  /** All that were shown so far. */
  files?: readonly Id[] | undefined
  /** The line is cut since then: the clock stands. */
  lostAt?: Moment | undefined
}

export type Level = 'all' | 'addressed' | 'none'
/** What reaches you, and when. */
export interface Rules {
  /** The person they belong to. */
  id: Id
  about: Level
  hours: readonly [string, string]
  /** 1 is Monday. */
  days: readonly number[]
  /** They reach you at any hour with what they address to you. */
  through: readonly Id[]
  /** Whole words that reach you wherever they are written. */
  words: readonly string[]
  /** Conversations with a rule of their own. */
  levels: Readonly<Record<Id, Level>>
  /** The rule a muted one had: it comes back with the sound. */
  before?: Readonly<Record<Id, Level>> | undefined
  pausedUntil?: Moment | undefined
}

export interface Project { id: Id; name: string; /** Cents. */ contingency: number; spent: number }
/** What you write down during a talk; it goes into the conversation when you leave. */
export interface Note { id: Id; text: string }

/** Where a message stands or goes: a conversation, or a thread in it. */
export interface Place { conversation: Id; thread?: Id | undefined }

/** Every row of the application, by table and id. */
export interface Tables {
  workspaces: Record<Id, Workspace>
  people: Record<Id, Person>
  conversations: Record<Id, Conversation>
  seats: Record<Id, Seat>
  messages: Record<Id, Message>
  threads: Record<Id, Thread>
  files: Record<Id, FileItem>
  reads: Record<Id, Read>
  items: Record<Id, Item>
  drafts: Record<Id, Draft>
  scheduled: Record<Id, Scheduled>
  huddles: Record<Id, Huddle>
  notes: Record<Id, Note>
  rules: Record<Id, Rules>
  projects: Record<Id, Project>
}
export type TableName = keyof Tables
export type RowOf<Table extends TableName> = Tables[Table][Id]

export interface State extends Tables {
  me: Id
  /** The workspace on screen. */
  workspace: Id
  /** When you were here last: "since yesterday 17:34". */
  lastVisit: Moment
  /** What was searched for last, the newest first. */
  searches: readonly string[]
  /** Who is writing right now, by place. */
  typing: Record<Id, readonly Id[]>
}
