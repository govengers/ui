// What a run makes of a word to it: a step comes out of its plan, a step is put in, a question is answered.
// It says what it has done, also when it could not do it.
import type { PlanStep, Run } from '../model'
import { titleOf } from './words'

export interface Understood {
  plan: PlanStep[]
  /** The sentence that stays, as every step has one, and what there is to say to it. */
  done: string
  back: string
}

const leaveOut = /\b(do not|don['’]?t|not|no need|skip|leave out|drop|without|nicht|kein\w*|ohne|lass\w*|überspring\w*)\b/i
const holdOn = /^\s*(wait|stop|hold on|halt|warte|stopp?)\b/i
/** They stand in every second sentence and name nothing. */
const said = new Set(['the', 'and', 'not', 'don', 'for', 'out', 'any', 'all', 'now', 'yet', 'der', 'die', 'das', 'den', 'und', 'aus', 'that', 'this', 'with', 'what', 'then', 'only', 'into', 'them', 'from', 'please', 'step', 'leave', 'skip', 'drop', 'when', 'have', 'about', 'without', 'need', 'again', 'your', 'time', 'today', 'bitte'])
const namesIn = (text: string): string[] => (text.toLowerCase().match(/\p{L}{3,}/gu) ?? []).filter((word) => !said.has(word))
/** "review" and "reviewed", "test" and "tests". */
const alike = (left: string, right: string): boolean => (left.length < right.length ? right.startsWith(left) : left.startsWith(right))
const shared = (left: string, right: string): number => namesIn(left).filter((word) => namesIn(right).some((other) => alike(word, other))).length

/** The step somebody means: the one most of whose words they used, and of two alike the one that is still to come. */
function meant(plan: readonly PlanStep[], text: string): PlanStep | undefined {
  const rank = (step: PlanStep): number => shared(text, step.text) * 10 + (step.state === 'open' ? 2 : step.state === 'doing' ? 1 : 0)
  return plan.filter((step) => step.state !== 'dropped' && shared(text, step.text) > 0).sort((left, right) => rank(right) - rank(left))[0]
}
const quoted = (texts: readonly string[]): string => texts.map((text) => `"${text}"`).join(', ')

/** `cut`: the word came at once and has ended the present step, so that one can still come out. */
export function understand({ id, plan, line, progress }: Run, text: string, cut = false): Understood {
  const open = plan.filter((step) => step.state === 'open').map((step) => step.text)
  const next = open.length === 0 ? 'After this it is done.' : `Still to do: ${quoted(open)}.`
  if (text.trim().endsWith('?')) return { plan, done: 'Answered', back: `${line}${progress === null ? '' : `, ${progress.done} of ${progress.of}`}. ${next}` }
  if (holdOn.test(text)) return { plan, done: 'Goes on', back: 'It does not wait by itself. Stop holds it where it is, Continue lets it go on.' }
  if (!leaveOut.test(text)) {
    // Next, before what it would have done anyway.
    const at = plan.reduce((last, step, index) => (step.state === 'doing' || step.state === 'done' ? index + 1 : last), 0)
    const step: PlanStep = { id: `${id}/${plan.length + 1}`, text: titleOf(text, 90), state: 'open', byYou: true }
    return { plan: [...plan.slice(0, at), step, ...plan.slice(at)], done: `Put into the plan: ${step.text}`, back: '' }
  }
  const step = meant(plan, text)
  if (step === undefined) return { plan, done: 'Found no step to leave out', back: next }
  if (step.state === 'done') return { plan, done: `Too late to leave out "${step.text}"`, back: 'It is done.' }
  if (step.needed !== undefined) return { plan, done: `Kept "${step.text}"`, back: step.needed }
  if (step.state === 'doing' && !cut) return { plan, done: `Finished "${step.text}"`, back: 'It was in the middle of it.' }
  return { plan: plan.map((each) => (each === step ? { ...each, state: 'dropped' } : each)), done: `Took out of the plan: ${step.text}`, back: '' }
}
