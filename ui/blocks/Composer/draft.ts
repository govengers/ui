// What was written and not sent, one per conversation, for as long as the browser's tab is open: a
// panel that is closed, another conversation or a reload loses no sentence.
import type { ComposerChip, ComposerMessage } from './composer'

/** What a conversation keeps: the words of its field, what goes along with them, the messages that did not go out, oldest first. */
export interface Draft {
  text: string
  chips: readonly ComposerChip[]
  waiting: readonly ComposerMessage[]
  /** Why the last one came back. */
  why?: string | undefined
}

/** The words are kept in the tab; files and what held when it was sent only as long as the page. */
const beside = new Map<string, Omit<Draft, 'text'>>()
/** Where a conversation is open: a message that is refused after its panel was closed or left comes back here. */
const opened = new Map<string, (message: ComposerMessage, why: string) => void>()

function read(at: string): string {
  try {
    return sessionStorage.getItem(at) ?? ''
  } catch {
    return '' // storage is refused: the draft lives as long as the field
  }
}

function write(at: string, text: string): void {
  try {
    if (text.trim() === '') sessionStorage.removeItem(at)
    else sessionStorage.setItem(at, text)
  } catch { /* as above */ }
}

export function readDraft(key: string): Draft {
  const { chips = [], waiting = [], why } = beside.get(key) ?? {}
  const texts = JSON.parse(read(`ui-waits:${key}`) || '[]') as string[]
  return { text: read(`ui-draft:${key}`), chips, waiting: texts.map((text, index) => (waiting[index]?.text === text ? waiting[index] : { text, chips: [] })), why }
}

export function keepDraft(key: string, { text, ...rest }: Draft): void {
  write(`ui-draft:${key}`, text)
  write(`ui-waits:${key}`, rest.waiting.length > 0 ? JSON.stringify(rest.waiting.map((message) => message.text)) : '')
  beside.set(key, rest)
}

/** Says where the messages of a conversation come back to; answers with the end of it. */
export function openDraft(key: string, back: (message: ComposerMessage, why: string) => void): () => void {
  opened.set(key, back)
  return () => { if (opened.get(key) === back) opened.delete(key) }
}

/** Refused, after its conversation was left: it waits there for the person, with the reason. */
export function giveBack(key: string, message: ComposerMessage, why: string): void {
  const back = opened.get(key)
  if (back) return back(message, why)
  const draft = readDraft(key)
  keepDraft(key, { ...draft, waiting: [message, ...draft.waiting], why })
}
