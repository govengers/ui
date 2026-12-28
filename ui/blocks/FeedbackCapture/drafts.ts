// drafts: reports that were begun and lie aside: one the server did not want, one that made room for it, one
// whose page was left. They belong to who is signed in, so they hang on the connection and end with it, and to the
// call they go to; whichever form for it opens next has them.
import type { FeedbackReport, FeedbackSeverity, FeedbackSnapshot, FeedbackType } from './feedback'

/** A report as it was tried, with its Idempotency-Key: the same for every try, or a server whose answer was lost takes one report for two. */
export interface Tried {
  body: FeedbackReport
  key: string
}

export interface Draft {
  form: { type: FeedbackType; text: string; severity: FeedbackSeverity }
  technical: boolean | undefined
  left: ReadonlySet<number>
  about: string | undefined
  snapshot: FeedbackSnapshot
  /** With what was covered, for good; undefined: it was left out. */
  picture: string | undefined
  /** Something on it was to be covered and is not yet: it must not go like that. */
  unsure: boolean
  /** It was sent once already, and no answer came. */
  tried: Tried | undefined
}

export interface Desk {
  /** The last one laid aside is the first to come back. */
  aside: Draft[]
  /** The forms that are on the page and can show one. */
  forms: ((draft: Draft) => void)[]
}

const desks = new WeakMap<object, Map<string, Desk>>()
export function deskOf(connection: object, call: string): Desk {
  const own = desks.get(connection) ?? new Map<string, Desk>()
  desks.set(connection, own)
  const desk = own.get(call) ?? { aside: [], forms: [] }
  own.set(call, desk)
  return desk
}

/** Takes one from there: this one, or the last that fits what is reported now. Undefined when it is gone already. */
export function takeFrom(desk: Desk, which: Draft | { about: string | undefined }): Draft | undefined {
  const one = 'form' in which ? which : [...desk.aside].reverse().find(({ about }) => which.about === undefined || about === which.about)
  const at = one ? desk.aside.indexOf(one) : -1
  return at < 0 ? undefined : desk.aside.splice(at, 1)[0]
}
