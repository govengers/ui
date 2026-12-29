// The rows of a conversation without Vue: which day a message stands under, which ones form a group
// of one person, where the new ones begin, and what came in since the last look.
import type { IconName } from '../../Icon/icons'

/** The fields the list reads; a row type of the application that has them fits as it is. */
export interface ListMessage {
  id: string
  /** Who wrote it: what `authorOf` is asked with. */
  from: string
  /** When, as ISO. Without a zone it is the reader's own clock. */
  at: string
  text: string
  /** On its way, held back until the connection is there again, or refused. Without it: delivered. */
  state?: 'sending' | 'waiting' | 'failed' | undefined
  /** Why it was refused, in words for a person. */
  error?: string | undefined
  editedAt?: string | undefined
  deletedAt?: string | undefined
  /** Its text still grows: it is read out once, when it is whole. */
  streaming?: boolean | undefined
  /** It broke off, and the list shows why: what comes in its place under the same id is read out, too. */
  broken?: boolean | undefined
}

export interface MessageAuthor {
  name: string
  /** The address of a picture. */
  avatar?: string | undefined
  /** An agent among people: its sign is square, and `icon` says what it does. */
  kind?: 'person' | 'agent' | undefined
  icon?: IconName | undefined
}

export interface Row<Message> {
  message: Message
  /** The first of a group: it carries the name, the picture and the time for those after it. */
  first: boolean
  /** The new ones begin here: their line stands above it. */
  news?: true
}

export interface Day<Message> {
  /** `2027-01-19`, on the reader's own clock. */
  key: string
  rows: Row<Message>[]
}

/** The calendar day of a moment, on the reader's own clock. */
export function dayOf(moment: string | Date): string {
  const date = moment instanceof Date ? moment : new Date(moment)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/**
 * The messages, oldest first, by day and in groups of one person. A group ends after `minutes` from
 * its first message, so the one time it shows is never further off than that, where the new messages
 * begin, and after the `opening` of a thread: an answer does not continue it.
 */
export function byDay<Message extends ListMessage>(messages: readonly Message[], options: { newFrom?: string | undefined; minutes?: number | undefined; opening?: string | undefined } = {}): Day<Message>[] {
  const { newFrom, minutes = 5, opening } = options
  const days: Day<Message>[] = []
  let writer: string | undefined
  let until = Number.NEGATIVE_INFINITY
  for (const message of messages) {
    const key = dayOf(message.at)
    const news = message.id === newFrom
    const newDay = days.at(-1)?.key !== key
    if (newDay) days.push({ key, rows: [] })
    const at = Date.parse(message.at)
    const first = newDay || news || message.from !== writer || at >= until
    if (first) until = at + minutes * 60_000
    writer = message.id === opening ? undefined : message.from
    days.at(-1)!.rows.push(news ? { message, first, news } : { message, first })
  }
  return days
}

/**
 * What came in at the end since `before`; older pages at the top and changes in between are none of
 * it. Undefined: nothing of what stood there is left, so it is another conversation.
 */
export function arrivals<Message extends { id: string }>(before: readonly string[], now: readonly Message[]): Message[] | undefined {
  const known = new Set(before)
  let index = now.length
  while (index > 0 && !known.has(now[index - 1]!.id)) index--
  return index === 0 ? undefined : now.slice(index)
}
