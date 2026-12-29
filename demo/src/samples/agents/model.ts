// What Tillerway knows. Everything is a table of flat rows with an id (rules/tables.ts changes them and
// takes changes back); what can be worked out from the rows is never a field here, it is a function in rules/.
import type { IconName } from '../../../../ui/Icon/icons'
import type { Recurrence as Rule } from '../../../../ui/blocks/RecurrenceField/recurrence'

export type Id = string
/** Milliseconds, as Date.now() answers them. */
export type Moment = number
/** Money as whole cents. */
export type Cents = number

export interface Person { id: Id; name: string; role: string }

export type Model = 'Large' | 'Small'
export type Mode = 'alone' | 'asks' | 'never'
/** One thing an agent can do, whether it may, and what this month has shown. */
export interface ToolRule {
  id: Id
  name: string
  mode: Mode
  /** Alone up to this amount, asks above it; null: no amount is involved, or no limit. */
  upTo: Cents | null
  /** Whether an amount can be set at all. */
  money: boolean
  used: number
  /** What people did with its requests. */
  asked: { approved: number; changed: number; declined: number } | null
  note?: string
}

/** What a version of an agent consists of; a draft changes some of it. */
export interface Setup {
  instructions: string
  tools: ToolRule[]
  model: Model
  /** Limits: per run, the same step at most so often, minutes per run. null: none. */
  perRun: Cents | null
  sameStep: number | null
  minutes: number | null
}

export interface Agent extends Setup {
  id: Id
  name: string
  /** What it does, one sentence. */
  job: string
  icon: IconName
  owner: Id
  /** The number of the version that is live. */
  live: number
  draft: Draft | null
  paused: { by: Id; at: Moment } | null
  /** Per month. */
  budget: Cents
  /** What it makes, singular and plural: "refund", "refunds". */
  makes: [string, string]
  /** The sources it can read. */
  reads: Id[]
  /** Questions people asked it last week, for an empty chat. */
  questions: string[]
}

export interface Draft {
  version: number
  by: Id
  at: Moment
  /** The fields that differ from the live version. */
  changes: Partial<Setup>
  /** The test that ran on exactly this draft; any later change removes it. */
  tested: Id | null
}

export interface Version { id: Id; agent: Id; number: number; at: Moment; by: Id; note: string; setup: Setup; /** The test it went live on. */ test?: Id | null }

/** `yours`: a request waits on the Desk. `stuck`: it cannot go on without a person. `waiting`: for a system or somebody outside. */
export type RunState = 'working' | 'yours' | 'stuck' | 'waiting' | 'done' | 'failed' | 'stopped' | 'declined'

export interface PlanStep {
  id: Id
  text: string
  state: 'open' | 'doing' | 'done' | 'dropped'
  byYou?: boolean
  /** Why the run cannot do without it: it stays in its place, whoever asks. */
  needed?: string
}
export interface FileChange { name: string; added: number; removed: number }

export interface Run {
  id: Id
  agent: Id
  version: number
  title: string
  state: RunState
  /** What is needed, happening or was the result: one sentence of the agent. */
  line: string
  /** A count behind the line that moves: 131 of 218. */
  progress: { done: number; of: number } | null
  from: 'schedule' | 'event' | 'person'
  by: Id | null
  startedAt: Moment
  /** When the present state began. */
  since: Moment
  /** The states before it, each with its beginning: the bars of a day. */
  before: { state: RunState; from: Moment }[]
  cost: Cents
  /** How many of what the agent makes came out of it. */
  results: number
  plan: PlanStep[]
  files: FileChange[]
  /** What somebody told it and it has not read yet. */
  told: { text: string; by: Id; at: Moment } | null
  /** The run this one goes on from. */
  continues: Id | null
  /** It went over a limit of its agent, or would with its next step: it has asked, or somebody let it go on this once. */
  limit?: 'asked' | 'lifted' | undefined
  /** It has come to this step of its plan, which it may not do without a yes, and rests until somebody has answered. */
  asks?: Id | undefined
  /** The steps somebody has said yes to. */
  may?: readonly Id[]
  /** How long the whole fleet rested while it was at work, in milliseconds: no limit counts that. */
  rested?: number
}

export interface Step {
  id: Id
  run: Id
  /** The step it belongs to, for repeated ones. */
  parent: Id | null
  kind: 'thought' | 'action' | 'question' | 'answer' | 'error' | 'message'
  /** While it runs, and once it is done: "Reading", "Read". */
  doing: string
  done: string
  state: 'running' | 'done' | 'failed' | 'stopped'
  at: Moment
  /** null while it runs. */
  seconds: number | null
  /** How long it stood still in the middle, in milliseconds: its run was stopped, or the fleet rested. */
  rested?: number
  /** It takes up again what somebody had interrupted: how much of it was done by then. */
  after?: number
  /** The model that wrote or decided something here; null for a tool. */
  model: Model | null
  /** Tokens: read anew, read from the store, written. */
  read: number
  cached: number
  written: number
  /** What the tool was asked and what came back. */
  asked: string
  back: string
  /** Who wrote it, for a message of a person. */
  by: Id | null
}

/** Who travels on a booking; the fare follows (rules/fares.ts). */
export interface Party { adults?: number; children?: number; cars?: number; vans?: number; bicycles?: number; dogs?: number }
/** What is not as it should be, in a few words, and the sentence behind it. */
export interface Odd { what: string; why: string }
export interface RefundLine {
  /** The booking's number. */
  id: Id
  guest: string
  party: Party
  /** Why the agent is unsure about it. */
  doubt: Odd | null
  /** `open`: an unsure one nobody has decided about. */
  choice: 'open' | 'pay' | 'leave'
}
export interface Cite { n: number; source: Id; quote: string }

export type Body =
  | { kind: 'payments'; sailing: string; lines: RefundLine[]; paid: number; /** What the yes was a yes to; whatever becomes of a payment afterwards, that stays. */ approved?: Id[]; /** What the bank did not take. */ refused?: Id[] }
  | { kind: 'difference'; supplier: string; invoice: string; order: string; fields: { label: string; ordered: number; invoiced: number; unit: 'litres' | 'perLitre' }[] }
  | { kind: 'account'; supplier: string; before: string; after: string; letter: string; /** What is odd about the letter. */ odd: Odd; /** The number from before the letter, the one to call. */ onFile: { phone: string; name: string; since: number; /** What one hears there. */ says: string }; /** Somebody has called it; `said`: what they heard, once the call is over. */ call?: { at: Moment; by: Id; said: string | null }; invoice: Cents }
  | { kind: 'question'; options: { id: Id; label: string; effect: string }[]; note: string; /** Payments that have stopped at this line and go on with the answer. */ stopped?: { request: Id; line: Id }; /** It went over this limit and wants to know whether it may go on. */ limit?: 'perRun' | 'minutes' | 'sameStep'; /** It needs a yes to this step of its plan. */ step?: Id }
  | { kind: 'review'; cause: string; checks: string; files: ReviewFile[]; comments: { file: string; line: number; text: string }[] }
  | { kind: 'scan'; trailer: string; haulier: string; fine: number; of: number; mail: { to: string; subject: string; text: string } }
  | { kind: 'restart'; what: string; seconds: number; findings: { label: string; value: string; odd?: boolean }[] }
  /** What is sent is what stood in that version when somebody asked, whatever becomes of the document. */
  | { kind: 'send'; thread: Id; document: Id; version: number; text: string; to: string; count: number }

export interface ReviewFile { name: string; before: string; after: string }

/** `answered`: neither yes nor no, the agent goes on with what it was told. */
export type RequestState = 'pending' | 'approved' | 'declined' | 'answered'
export interface Request {
  id: Id
  run: Id
  /** On the list, and as the title of the request: what to do, with its object. `{n}` is the number of refunds. */
  short: string
  title: string
  /** One line under the title. */
  lead: string
  askedAt: Moment
  due: Moment | null
  /** Why the agent may not do it by itself, and the tool rule that says so. */
  rule: string
  tool: Id | null
  danger: boolean
  /** What it did before it asked. */
  did: string
  cites: Cite[]
  body: Body
  state: RequestState
  decidedBy: Id | null
  decidedAt: Moment | null
  /** What was chosen, and why somebody said no. */
  answer: string | null
  reason: string | null
}

/** By the clock, as RecurrenceField writes it, or when something happens. */
export type Recurrence = Rule | { event: string }
export interface Schedule {
  id: Id
  agent: Id
  title: string
  rule: Recurrence
  /** How long it usually takes, in minutes. */
  minutes: number
  on: boolean
  /** Single runs that were left out or got another time, by the moment the rule gives them. */
  skipped: Moment[]
  moved: { from: Moment; to: Moment }[]
  /** Works on the booking system: two at once slow the counter down. */
  bookings: boolean
  /** It watches over the others while nobody is there: the night is covered by it, not by whatever else happens to run. */
  watch?: boolean
}

/** What a message is about besides its words: a run, a source or a document, or one passage of that. The same words can stand in several of its parts: `part` counts from 0. */
export interface About { kind: 'run' | 'source' | 'document'; id: Id; passage?: string; part?: number }
export interface Thread {
  id: Id
  title: string
  agent: Id
  people: Id[]
  /** The last time somebody wrote in it. */
  at: Moment
  /** Everything in it until then has been read by whoever sits here. */
  seen: Moment
  /** Which of several messages after the same one is shown; the newest one without an entry. */
  chosen: Record<Id, Id>
  /** The run it is about, when it was asked on the Desk. */
  run: Id | null
}
export interface Message {
  id: Id
  thread: Id
  /** The message it follows; null for the first. Several that follow the same one are other tries. */
  after: Id | null
  /** A person or an agent. */
  from: Id
  at: Moment
  text: string
  about: About[]
  /** What the agent does for it, one line each, as it says it afterwards: "Read the wind forecast". */
  steps: string[]
  /** How many of the steps are done. */
  step: number
  cites: Cite[]
  /** The document it opens, and the version it wrote. */
  opens: Id | null
  version: number | null
  /** What it is going to write: a new document, or the next version of one. Gone once it stands there. */
  writes: Writing | null
  /** The request on the Desk it leads to. */
  request: Id | null
  /** The run in which it was answered, for an agent whose work is answering. */
  run: Id | null
  state: 'thinking' | 'writing' | 'done' | 'stopped' | 'broken'
  /** How much of the text has arrived, in words, while it is written. */
  words: number
  /** When it was over. */
  ended: Moment | null
  /** It cannot go on after its words: why, as a sentence. */
  breaks: string | null
  /** Questions that lead on. */
  next: string[]
  liked: boolean | null
  /** What was wrong with it, in the words of whoever did not like it. */
  why: string | null
}
/** What a document is, which decides what can be done to it (rules/revise.ts). */
export type DocKind = 'risk' | 'notice' | 'fuel' | 'text'
export interface DocVersion { n: number; at: Moment; by: Id; markdown: string; /** What is new in it, for the list of versions. */ what: string }
export interface Doc { id: Id; thread: Id; title: string; kind: DocKind; versions: DocVersion[] }
export interface Writing { document: Id | null; title: string; kind: DocKind; markdown: string; what: string }
export interface Source { id: Id; name: string; place: string; valid: string; text: string; /** It changes all day: an answer stands on what it said when it was read. */ live?: true }

/** `measure`: what an answer is. An amount that was paid or released, or the section of a manual it stands on (data/questionCases.ts). */
export interface TestSet { id: Id; agent: Id; name: string; unit: string; measure: 'paid' | 'released' | 'section' }
/** What an agent does with a case: the amount or the section, and whether it is unsure and asks although it may act alone. */
export interface Answer { amount: Cents; unsure?: boolean }
export interface Case {
  id: Id
  set: Id
  n: number
  title: string
  story: string
  right: Cents
  /** What an agent works out by itself, where somebody has corrected `right` since: its answers do not change with that. */
  worked?: Cents
  /** Only where it differs from the right answer or is unsure: by the model, else by the way of working (rules/tests.ts). */
  answers: Partial<Record<Habit | Model, Answer>>
  leftOut: string | null
  /** When somebody kept it from a real run: no test before that has seen it. Null: there from the beginning. */
  keptAt: Moment | null
  /** The run or the answer in the chat it was kept from: each is kept once. */
  from?: Id
}
/** How a setup works on the cases: `asks` before every payment, `pays` alone, or `looks` for later bookings first and then pays. */
export type Habit = 'asks' | 'pays' | 'looks' | 'blind'
/** What of a setup shows in a test. `upTo`: it pays alone up to this amount; `matched`: so it releases an invoice that agrees with its order. null: it asks every time. */
export interface Working { habit: Habit; upTo: Cents | null; matched: Cents | null; model: Model }
export interface Test extends Working {
  id: Id
  set: Id
  agent: Id
  version: number
  /** The version that was live when it ran, which is what it is measured against. */
  against: Working & { version: number }
  startedAt: Moment
  /** The cases it runs on, in their order: what is left out or taken back in later changes no test of before. */
  cases: readonly Id[]
  /** How many of them have come back. */
  done: number
  /** Cases the model gave no answer to in time. */
  missed: readonly Id[]
  state: 'running' | 'done' | 'stopped'
  cost: Cents
  /** Median, in seconds. */
  seconds: number
  /** Its draft was discarded: it says nothing about any version there is. */
  dropped?: boolean
}

/** One line of history: every command writes one. */
export interface Entry { id: Id; at: Moment; by: Id; agent: Id | null; run: Id | null; text: string }

/** Something that will happen by itself (play/). Data, not a function, so that undo can take it out again. */
export interface Cue {
  id: Id
  at: Moment
  kind: string
  /** It rests while this run is stopped, the fleet is paused or live updates are held. */
  run: Id | null
  given: Record<string, string | number>
}

export interface Fleet { id: 'fleet'; paused: { by: Id; at: Moment } | null; you: Id }

export interface State {
  fleet: Fleet[]
  people: Person[]
  agents: Agent[]
  versions: Version[]
  runs: Run[]
  steps: Step[]
  requests: Request[]
  schedules: Schedule[]
  threads: Thread[]
  messages: Message[]
  docs: Doc[]
  sources: Source[]
  /** The numbers of what was deleted. */
  gone: { id: Id }[]
  sets: TestSet[]
  cases: Case[]
  tests: Test[]
  entries: Entry[]
  cues: Cue[]
}
