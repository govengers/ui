// The dock's logic without Vue: the order of the thread, when the agent owes an answer or is writing
// one, and the row MessageList draws for a message.
import type { CitationSource } from '../../Citation/citations'
import type { IconName } from '../../Icon/icons'
import type { ListMessage } from '../MessageList/rows'

/** What the agent does with a question: it answers, shows where, or does it on the page. */
export type AgentMode = 'chat' | 'guide' | 'drive'

/** The fields the dock reads from a conversation row (D26); a generated Message type has them. */
export interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  text: string
  createdAt: string
  /** True while the agent still writes this message (its text grows with each push). */
  streaming?: boolean | undefined
  /** When it was over: with it the work line says how long the agent took. */
  endedAt?: string | undefined
  /** Why the run failed, in words for the user; `''` counts as none. */
  error?: string | undefined
  /** The person stopped it: what stands there is not all of it. */
  stopped?: boolean | undefined
}

/** Something that went along with a question: the record that was open, a file. A chip of the Composer is one. */
export interface AgentAbout {
  id: string
  label: string
  icon?: IconName | undefined
}

/** The thread oldest first, whatever order the read answers in. */
export function thread<Message extends ChatMessage>(messages: readonly Message[]): Message[] {
  return [...messages].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
}

/** What came after the last question of the person. */
export function sinceQuestion<Message extends ChatMessage>(messages: readonly Message[]): Message[] {
  return messages.slice(messages.map((message) => message.role).lastIndexOf('user') + 1)
}

/** Text the user can see; a run that has started and not written yet has none. */
export function written(message: ChatMessage): boolean {
  return message.text.trim() !== ''
}

export function failed(message: ChatMessage | undefined): boolean {
  return message?.error !== undefined && message.error !== ''
}

/** Half an answer: it failed or was stopped, and does not look like a whole one. */
export function partial(message: ChatMessage): boolean {
  return failed(message) || (message.stopped === true && written(message))
}

/** An answer to take along: its text, and what the numbers in it stand for. */
export function copyOf(message: ChatMessage, sources: readonly CitationSource[] | undefined): string {
  const list = (sources ?? []).flatMap(({ title, place, href }, index) => {
    const mark = `[${index + 1}]`
    const address = href && URL.canParse(href, document.baseURI) ? new URL(href, document.baseURI).href : href
    return message.text.includes(mark) ? [`${mark} ${[title, place, address].filter(Boolean).join(', ')}`] : []
  })
  return [message.text, list.join('\n')].filter(Boolean).join('\n\n')
}

/** The agent owes an answer while the newest message is the user's or an answer without a word yet, unless the run failed. */
export function thinking(messages: readonly ChatMessage[]): boolean {
  const newest = messages.at(-1)
  if (newest === undefined || failed(newest)) return false
  return newest.role === 'user' || (newest.streaming === true && !written(newest))
}

/** The message is still being written; a failed one is over, whatever `streaming` says. */
export function streams(message: ChatMessage | undefined): boolean {
  return message?.streaming === true && !failed(message)
}

/** The agent is answering: it owes one (thinking) or its newest message still streams. */
export function answering(messages: readonly ChatMessage[]): boolean {
  return thinking(messages) || streams(messages.at(-1))
}

export interface Turn<Message> extends ListMessage { message: Message }

const turns = new WeakMap<object, Turn<ChatMessage>>()

/** A message as MessageList reads it. The same message is the same row, so that a push draws only what it changed. */
export function turnOf<Message extends ChatMessage>(message: Message): Turn<Message> {
  let turn = turns.get(message)
  if (!turn) turns.set(message, turn = { id: message.id, from: message.role, at: message.createdAt, text: message.text, streaming: streams(message), broken: partial(message), message })
  return turn as Turn<Message>
}
