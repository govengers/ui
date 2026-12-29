// A route: people in steps, one or all of a step have to agree, then the next step begins. Sent back
// it waits for whoever asked. Every function answers a new route and changes nothing.
import type { Cents, Decision, HandedOver, Id, Moment, Route, Step } from '../model/types'

const agreed = ({ rule, people, decisions }: Step): boolean => {
  const approvals = decisions.filter(({ answer }) => answer === 'approved').length
  return rule === 'all' ? approvals >= people.length : approvals > 0
}
/** Where it stands: the first step that has not agreed; the number of steps when all have. */
export const currentStep = (route: Pick<Route, 'steps'>): number => {
  const open = route.steps.findIndex((step) => !agreed(step))
  return open < 0 ? route.steps.length : open
}
/** Whose turn it is. */
export function waitingFor(route: Pick<Route, 'state' | 'steps' | 'askedBy'>): Id[] {
  if (route.state === 'sentBack') return [route.askedBy]
  if (route.state !== 'open') return []
  const step = route.steps[currentStep(route)]
  return step === undefined ? [] : step.people.filter((person) => !step.decisions.some(({ by }) => by === person))
}

export function decide(route: Route, decision: Decision): Route {
  const at = currentStep(route)
  const steps = route.steps.map((step, index) => (index === at ? { ...step, decisions: [...step.decisions, decision] } : step))
  if (decision.answer === 'sentBack') return { ...route, steps, state: 'sentBack', since: decision.at, remindedAt: null }
  const next = currentStep({ steps })
  if (next === steps.length) return { ...route, steps, state: 'done', since: decision.at, finishedAt: decision.at }
  // Two people in one step: the other one has been waiting all the time.
  return { ...route, steps, ...(next === at ? {} : { since: decision.at, remindedAt: null }) }
}
/** Somebody else takes the place of `from` in the step that is open. */
export function handOver(route: Route, from: Id, to: Id, reason: string, at: Moment): Route {
  const open = currentStep(route)
  // Whoever else has it has had it all the time.
  const alone = waitingFor(route).every((person) => person === from)
  return { ...route, ...(alone ? { since: at, remindedAt: null } : {}), steps: route.steps.map((step, index) => (index === open ? { ...step, people: step.people.map((person) => (person === from ? to : person)), handedFrom: { person: from, to, reason, at, ...(step.handedFrom ? { before: step.handedFrom } : {}) } } : step)) }
}
/** Every time a step was handed over, the last one first. */
export function handovers({ handedFrom: last }: Pick<Step, 'handedFrom'>): HandedOver[] {
  const all: HandedOver[] = []
  for (let each = last; each !== undefined; each = each.before) all.push(each)
  return all
}
export const isOpen = ({ state }: Pick<Route, 'state'>): boolean => state === 'open' || state === 'sentBack'
export const stepsOf = (people: readonly Id[]): Step[] => people.map((person) => ({ people: [person], rule: 'one', decisions: [] }))

/** From this amount on the management decides as well. */
export const managementFrom: Cents = 1_000_000
/** Every invoice: accounting looks first, then administration. */
const checkers = (amount: Cents): Id[] => ['jonas', 'ines', ...(amount >= managementFrom ? ['marta'] : [])]
export const stepsOfInvoice = (amount: Cents): Step[] => stepsOf(checkers(amount))
/** Who has to decide about an invoice and is not asked, or not in their turn; others may stand between them. */
export function missingFor(amount: Cents, people: readonly Id[]): Id[] {
  const asked = people.filter((person) => checkers(amount).includes(person))
  return checkers(amount).join() === asked.join() ? [] : checkers(amount)
}
