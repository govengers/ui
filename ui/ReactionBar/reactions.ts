// What one can say to a message without writing one. Line icons with a word each: they take every
// look's ink, read the same on every machine and say what they mean at work. A project that wants
// emoji brings them as marks of its own and draws them in the `mark` slot.
import type { IconName } from '../Icon/icons'

/** A reaction as it stands under a message. */
export interface Reaction {
  /** The `value` of one of the marks, or a word somebody wrote. */
  mark: string
  /** Who, by name, the reader left out. */
  names: readonly string[]
  /** The reader did, too. */
  mine?: boolean | undefined
}

/** A mark on offer. */
export interface ReactionMark {
  value: string
  /** What it says, in the reader's language. */
  label: string
  icon?: IconName | undefined
}

/** The longest word somebody may write instead of taking a mark. */
export const longestWord = 16

/** The set of the collection: value, icon and the key of its word. */
export const standardMarks: readonly { value: string; icon: IconName; key: string }[] = [
  { value: 'agree', icon: 'thumbs-up', key: 'ui.reactionAgree' },
  { value: 'onIt', icon: 'hand', key: 'ui.reactionOnIt' },
  { value: 'done', icon: 'check', key: 'ui.reactionDone' },
  { value: 'looking', icon: 'eye', key: 'ui.reactionLooking' },
  { value: 'thanks', icon: 'heart', key: 'ui.reactionThanks' },
  { value: 'question', icon: 'circle-question-mark', key: 'ui.reactionQuestion' },
  { value: 'wellDone', icon: 'party-popper', key: 'ui.reactionWellDone' },
  { value: 'no', icon: 'thumbs-down', key: 'ui.reactionNo' },
]

/** "Moved mine" and "moved mine" are one word. */
export const sameWord = (one: string, other: string, locale: string): boolean => one.localeCompare(other, locale, { sensitivity: 'accent' }) === 0
