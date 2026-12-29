// The types of the Composer and its text logic: which sign the caret stands behind, and what is on
// offer there.
import type { IconName } from '../../Icon/icons'
import type { MenuItem } from '../../Menu/menu'
import { matchOptions } from '../../listbox'

/** Something that goes along with the text: a file on its way up, or a record it is about. */
export interface ComposerChip {
  id: string
  label: string
  icon?: IconName | undefined
  /** The address of a small picture of it. */
  preview?: string | undefined
  /** Beside the name: "1.2 MB", "Order SO-10418". */
  hint?: string | undefined
  /** 0 to 1 while it is uploaded; Send waits for it. */
  progress?: number | undefined
  /** Why it could not be taken, as a sentence. */
  error?: string | undefined
  /** `error` may go away by itself: offers to try again (`retry`). */
  retryable?: boolean | undefined
}

export interface ComposerMessage {
  text: string
  chips: readonly ComposerChip[]
  /** What `stamp` was when Send was pressed, also when the message waited since. */
  stamp?: unknown
}

export type ComposerSend = (message: ComposerMessage) => unknown

/** Another way to send, behind the arrow. With `send` the message leaves as with Send: once, and out of the field when it was taken. `run` does something else first: a question for the time. */
export interface ComposerSendOption extends MenuItem { send?: ComposerSend | undefined }

export interface ComposerOption {
  value: string
  label: string
  hint?: string | undefined
  icon?: IconName | undefined
  /** What is written; without it the sign and the label. */
  insert?: string | undefined
  /** Does something instead of writing: a command, a chip. What was typed goes. */
  run?: (() => void) | undefined
}

/** A sign that opens a list: `@` for people, `#` for places, `/` for commands. */
export interface ComposerTrigger {
  sign: string
  /** What the list holds, its accessible name: "People". */
  label: string
  /** Only as the first character of the text: commands. */
  first?: boolean | undefined
  /** Puts a button for the sign into the tools. */
  icon?: IconName | undefined
  /** A list to match against, or a function that finds the options itself, at a server too. */
  options: readonly ComposerOption[] | ((query: string) => readonly ComposerOption[] | Promise<readonly ComposerOption[]>)
}

/** As many as a person reads at a glance; more letters narrow the rest. */
const most = 8

export interface Behind { trigger: ComposerTrigger; start: number; query: string }

/**
 * The sign the caret stands behind and what was typed since. Names have spaces, so up to three words
 * count; an address (`a@b`) does not, because a sign needs a space or the start before it.
 */
export function behind(text: string, caret: number, triggers: readonly ComposerTrigger[]): Behind | undefined {
  const before = text.slice(0, caret)
  for (const trigger of triggers) {
    const start = before.lastIndexOf(trigger.sign)
    if (start < 0 || (trigger.first ? start !== 0 : start > 0 && !/[\s(]/.test(before[start - 1]!))) continue
    const query = before.slice(start + trigger.sign.length)
    if (/^\s|\n|\s$|(?:\S+\s+){3}/.test(query)) continue
    return { trigger, start, query }
  }
  return undefined
}

/** What is on offer there, and how many more there would be. */
export async function find({ trigger, query }: Behind): Promise<{ options: readonly ComposerOption[]; more: number }> {
  const found = typeof trigger.options === 'function' ? await trigger.options(query) : matchOptions(trigger.options, query)
  return { options: found.slice(0, most), more: Math.max(0, found.length - most) }
}

export const uploading = (chips: readonly ComposerChip[]): boolean => chips.some((chip) => chip.progress !== undefined && chip.progress < 1 && !chip.error)
