// A route of the archive as ApprovalRoute draws it. Sent back it waits for whoever asked: somebody
// who stands on the route has their turn again, and the reason stays where it was given.
import type { RouteStep } from '../../../../../ui/blocks/ApprovalRoute/route'
import { personOf } from '../model/people'
import type { ShownRoute } from '../world'

export const routeSteps = ({ steps, state: standing, askedBy, waiting, remindedAt }: ShownRoute): RouteStep[] => steps.map(({ people, rule, decisions, handedFrom }) => ({
  need: rule,
  people: people.map(({ id, name }) => {
    const decision = decisions.find(({ by, answer }) => by === id && !(standing === 'sentBack' && id === askedBy && answer === 'approved'))
    return {
      name,
      ...(decision === undefined ? {} : { answer: decision.answer, at: decision.at, ...(decision.comment ? { comment: decision.comment } : {}) }),
      ...(decision === undefined && remindedAt !== null && waiting.some((person) => person.id === id) ? { remindedAt } : {}),
      ...(handedFrom === undefined ? {} : { handedFrom: { name: personOf(handedFrom.person).name, reason: handedFrom.reason, at: handedFrom.at } }),
    }
  }),
}))

/** Everything ApprovalRoute takes. Whoever asked has a line of their own only when they are not on the route themselves. */
export const routeProps = (route: ShownRoute): { steps: RouteStep[]; askedBy?: { name: string }; askedAt: string; due: string; withdrawnAt?: string } => ({
  steps: routeSteps(route), askedAt: route.at, due: route.due, ...(route.state === 'withdrawn' ? { withdrawnAt: route.finishedAt ?? route.since } : {}),
  ...(route.steps.some(({ people }) => people.some(({ id }) => id === route.askedBy)) ? {} : { askedBy: { name: route.askedByName } }),
})
