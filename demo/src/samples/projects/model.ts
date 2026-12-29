// What Lathwork stores and what its reads answer. One unit runs through the whole application: the
// working day. An issue is estimated in days, a cycle has a scope in days, a person has days a week.
import type { DrivePlan } from '../../../../ui/agent/types'
import type { AgentApproval } from '../../../../ui/blocks/AgentDock/approval'
import type { ChatMessage } from '../../../../ui/blocks/AgentDock/dock'
import type { AgentStep } from '../../../../ui/blocks/AgentDock/steps'
import type { Day } from './days'

export type Team = 'FW' | 'HW' | 'APP'
export const teams = ['FW', 'HW', 'APP'] as const satisfies readonly Team[]
export const statuses = ['triage', 'backlog', 'todo', 'doing', 'review', 'done', 'cancelled'] as const
export type Status = (typeof statuses)[number]
/** The columns of the board: the way of an issue once it is planned. */
export const flow = ['todo', 'doing', 'review', 'done'] as const satisfies readonly Status[]
export const priorities = ['urgent', 'high', 'medium', 'low', 'none'] as const
export type Priority = (typeof priorities)[number]
export const healths = ['onTrack', 'atRisk', 'offTrack'] as const
export type Health = (typeof healths)[number]

export interface Person {
  id: string
  name: string
  role: string
  /** Null for who plans and approves, and takes no issues. */
  team: Team | null
  /** Working days a week that are free for planned work. */
  capacity: number
  away?: { from: Day; to: Day; why: string }
  /** The place in the plan: by team, who leads it first. A list to choose from goes by name. */
  position: number
}

export interface Project { id: string; name: string; lead: string; health: Health; goal: string; /** Its place in lists and on the timeline. */ position: number }

/** A bar of the timeline, Monday to Friday. */
export interface Phase {
  id: string
  project: string
  name: string
  start: Day
  end: Day
  /** The phases it starts after the end of. */
  after: string[]
  /** Booked with someone outside: never moved by another phase. `next` is the first day of their next free slot, and `cost` what it takes to change to it. */
  fixed?: { why: string; next?: Day; cost: number; currency: 'EUR' }
  done?: boolean
}

export interface Gate {
  id: string
  project: string
  name: string
  date: Day
  signers: { person: string; at: string | null }[]
  /** What must be true first: it is when its issue, or its phase, is done. */
  needs: { text: string; issue?: string; phase?: string }[]
}

/** A change of dates somebody asks for. */
export interface Proposal { id: string; phase: string; by: string; to: string; at: string; start: Day; end: Day; reason: string; answer?: 'accepted' | 'declined'; word?: string }

/** `planned` and `done` are frozen when a cycle is closed; an open one is counted from its issues. */
export interface Cycle { id: string; number: number; start: Day; end: Day; state: 'done' | 'current' | 'next'; planned?: number; done?: number }

export interface IssueRow {
  /** "FW-214": the team and a number. */
  id: string
  title: string
  team: Team
  project: string | null
  status: Status
  assignee: string | null
  /** Working days; null in triage. */
  estimate: number | null
  priority: Priority
  cycle: number | null
  /** Monday of the week it is planned in: what the workload counts. */
  week: Day | null
  /** Its place in a column of the board. */
  position: number
  labels: string[]
  /** The issues it waits for, done or not. */
  blockedBy: string[]
  started: Day | null
  finished: Day | null
  due: Day | null
  /** The day it joined a cycle that was running already. */
  added: Day | null
  /** Cycles it was in and left while they ran, so that the days before still count it, with the days it was estimated at then. */
  left: { cycle: number; added: Day | null; at: Day; days: number }[]
  /** The cycles it was still open at the end of, with the days it was estimated at then, and where it went: to a cycle, or null for the backlog; the last one last. */
  rolled: { cycle: number; added: Day | null; days: number; to: number | null }[]
  reviewer: string | null
  /** Markdown; null while nobody wrote any. */
  text: string | null
}

/** What somebody should look at: it waits for others, others wait for it, it takes longer than 85 of 100 did, it is due today or was before. */
export const signs = ['waits', 'holds', 'long', 'due'] as const
export type Sign = (typeof signs)[number]

/** An issue as the reads show it. */
export interface Issue extends IssueRow {
  assigneeName: string | null
  projectName: string | null
  /** The open ones among `blockedBy`. */
  waitsFor: string[]
  /** The open issues that wait for this one. */
  holdsUp: string[]
  blocked: boolean
  /** Working days since it was started, today or its last day included; null before. */
  age: number | null
  /** Its place in the order of priorities, 0 for urgent: what a list sorts by. */
  weight: number
  /** Whether its cycle runs, comes next or is over; null in the backlog and in triage. */
  cycleState: Cycle['state'] | null
  /** When support passed it on from a customer; null for what the team wrote itself. */
  reported: string | null
  /** What support wrote, while nobody has accepted it: a list of titles alone does not say what to begin with. */
  report: string | null
  /** Why it stands out; none for most, and none once it is done. */
  signs: Sign[]
}

/** What an event says; the words are in messages.ts, so that it reads in every language. */
export type Change =
  | { what: 'created' }
  | { what: 'accepted'; to: string; estimate: number; cycle: number | null }
  | { what: 'status'; from: Status; to: Status }
  | { what: 'review'; to: string }
  | { what: 'assignee'; from: string | null; to: string | null }
  | { what: 'estimate'; from: number | null; to: number | null }
  | { what: 'priority'; from: Priority; to: Priority }
  | { what: 'cycle'; from: number | null; to: number | null }
  | { what: 'week'; from: Day | null; to: Day | null }
  | { what: 'project'; from: string | null; to: string | null }
  | { what: 'due'; from: Day | null; to: Day | null }
  | { what: 'title'; from: string; to: string }
  | { what: 'text' | 'labels' }
  /** `released`: what it waited for is done. */
  | { what: 'waits' | 'unlinked' | 'released'; issue: string }
  /** The last line of an issue that is gone: its number is never given again. */
  | { what: 'deleted' }
  | { what: 'task'; text: string; done: boolean }

/** One line of an issue's history: somebody said something, or changed something. */
export interface Entry { id: string; issue: string; by: string; at: string; text?: string; /** The entry with the question it answers. */ answers?: string | undefined; change?: Change }

/** A project's status note, written by its lead. */
export interface Note { id: string; project: string; by: string; at: string; health: Health; text: string }

/** The bell: for information only. What needs an answer is in Today. */
export interface Notice { id: string; /** An issue is done or in a cycle, a project has a note. */ kind: 'done' | 'planned' | 'noted'; /** The issue or the project. */ about: string; cycle?: number | undefined; /** Who did it, a person's id. */ by: string; createdAt: string; readAt: string | null }

/** One line of the talk with the assistant. */
export interface Message extends ChatMessage {
  steps?: AgentStep[] | undefined
  plan?: DrivePlan | undefined
  approval?: AgentApproval | undefined
  /** The question an answer is for: asked again it is answered anew. */
  asked?: string
  /** What a yes would change, and how the issue stood when it was asked. */
  gives?: { issue: string; person: string; week: Day; was: string } | undefined
}

export interface Tables {
  people: Person[]
  projects: Project[]
  phases: Phase[]
  gates: Gate[]
  proposals: Proposal[]
  cycles: Cycle[]
  issues: IssueRow[]
  entries: Entry[]
  notes: Note[]
  notifications: Notice[]
  conversation: Message[]
}

export interface ShownEntry extends Entry { byName: string }
export interface ShownNotice extends Notice { byName: string; /** The whole message, in the language of the page. */ title: string; body: null; route: string | null }
export interface ShownProject extends Project {
  leadName: string
  /** Issues that are planned and not done. */
  open: number
  /** Days of its planned issues, and how many of them are done. */
  days: number
  done: number
  /** The newest status note. */
  note: Note | null
}
export interface ShownPhase extends Phase { projectName: string }
export interface ShownGate extends Gate { projectName: string }
export type Shown = { issues: Issue; entries: ShownEntry; projects: ShownProject; phases: ShownPhase; gates: ShownGate; notifications: ShownNotice }
