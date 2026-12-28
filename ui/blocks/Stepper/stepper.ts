// The steps of a Stepper, and which of them one can go to.

/** One line of what was filled in; without a value the review says that it is missing. */
export interface StepFact { label: string; value?: string | undefined }

export interface StepItem {
  key: string
  /** In one or two words: "Tax settings". */
  title: string
  /** Over its fields, where the title does not say why it is asked. */
  text?: string | undefined
  /** Skip stands beside Continue. */
  optional?: boolean | undefined
  /** It was passed over in a draft that is opened again: the review says so instead of showing nothing. */
  skipped?: boolean | undefined
  /** On the Button that leaves it, when more happens than going on: "Start export". */
  continueLabel?: string | undefined
  /** `data-action` of that Button: the call that `run` makes. */
  action?: string | undefined
  /** What only the page knows, before it is left: a sentence for each field by its `name`, nothing when all is well. */
  check?: (() => Record<string, string> | undefined) | undefined
  /** Saves or asks the server before it is left; rejects when it was refused, with `fields` where a field is to blame. */
  run?: (() => Promise<unknown>) | undefined
  /** What it did has happened: one can no longer go back to it. */
  locked?: boolean | undefined
  /** What was filled in, in words, for the step with `review`. */
  summary?: readonly StepFact[] | undefined
  /** It shows the `summary` of the steps before it, each with a way to change it. */
  review?: boolean | undefined
}

/** Room for a name in two lines at most, for a form, and for the steps beside it; in rem. */
const [name, gap, form, side] = [7.5, 0.5, 48, 60]
/** Where the steps stand: over the fields, and at their side when the names do not fit there and the page is wide enough. */
export function stands(steps: number, room: number): 'over' | 'side' {
  return room >= side && steps * name + (steps - 1) * gap > form ? 'side' : 'over'
}

/**
 * A step one may go to: reached before and not closed behind one. Forward the current one is left as with Continue: does that
 * more than going on ("Start export"), only its Button does it, which says so.
 */
export function canOpen(steps: readonly StepItem[], position: number, index: number, furthest: number): boolean {
  if (position > index && steps[index]?.continueLabel !== undefined) return false
  return position !== index && position <= furthest && !steps[position]?.locked
}
