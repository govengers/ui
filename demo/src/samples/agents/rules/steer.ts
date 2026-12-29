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

const without = 'skip|leave\\b[^.]*?\\bout|drop|omit|remove|without|ohne|lass\\w*|überspring\\w*'
const leaveOut = new RegExp(`\\b(do not|don['’]?t|not|never|no need|${without}|nicht|kein\\w*)\\b`, 'gi')
/** "Do not skip the note": two of them mean that it is done. */
const keepIt = new RegExp(`\\b(do not|don['’]?t|never)\\s+(\\w+\\s+)?(${without}|forget|vergiss)\\b|\\bnicht\\s+(${without}|weg|aus|weglass\\w*|auslass\\w*|vergess\\w*)\\b`, 'i')
const holdOn = /^\s*(wait|stop|hold on|halt|warte|stopp?)\b/i
/** They stand in every second sentence and name nothing. */
const said = new Set(['the', 'and', 'not', 'don', 'for', 'out', 'any', 'all', 'now', 'yet', 'der', 'die', 'das', 'den', 'und', 'aus', 'that', 'this', 'with', 'what', 'then', 'only', 'into', 'them', 'from', 'please', 'step', 'never', 'forget', 'omit', 'remove', 'leave', 'skip', 'drop', 'when', 'have', 'about', 'without', 'need', 'again', 'your', 'time', 'today', 'bitte'])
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

/** What is to be done all the same: it stays, and comes back where it had been taken out. undefined: it is no step yet. */
function keep(plan: PlanStep[], text: string): Understood | undefined {
  const step = meant(plan.map((each) => (each.state === 'dropped' ? { ...each, state: 'open' } : each)), text)
  if (step === undefined) return undefined
  const was = plan.find(({ id }) => id === step.id)!
  if (was.state !== 'dropped') return { plan, done: `Keeps "${step.text}"`, back: was.state === 'done' ? 'It is done.' : '' }
  return { plan: plan.map((each) => (each === was ? { ...each, state: 'open' } : each)), done: `Put back into the plan: ${step.text}`, back: '' }
}

/** `cut`: the word came at once and has ended the present step, so that one can still come out. */
export function understand({ id, plan, line, progress }: Run, text: string, cut = false): Understood {
  const open = plan.filter((step) => step.state === 'open').map((step) => step.text)
  const next = open.length === 0 ? 'After this it is done.' : `Still to do: ${quoted(open)}.`
  if (text.trim().endsWith('?')) return { plan, done: 'Answered', back: `${line}${progress === null ? '' : `, ${progress.done} of ${progress.of}`}. ${next}` }
  if (holdOn.test(text)) return { plan, done: 'Goes on', back: 'It does not wait by itself. Stop holds it where it is, Continue lets it go on.' }
  const outs = text.match(leaveOut)?.length ?? 0
  const isKept = keepIt.test(text)
  const kept = isKept ? keep(plan, text) : undefined
  if (kept !== undefined) return kept
  if (outs > 1 && !isKept) return { plan, done: 'Changed nothing in the plan', back: `It is not sure which step is meant to go. ${next}` }
  if (outs === 0 || isKept) {
    // Next, before what it would have done anyway, and behind what it was told before.
    let at = plan.reduce((last, step, index) => (step.state === 'doing' || step.state === 'done' ? index + 1 : last), 0)
    while (plan[at]?.byYou && plan[at]!.state === 'open') at++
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
