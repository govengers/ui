// A route of the archive as ApprovalRoute draws it.
import type { RouteStep } from '../../../../../ui/blocks/ApprovalRoute/route'
import { personOf } from '../model/people'
import type { ShownRoute } from '../world'

export const routeSteps = ({ steps }: ShownRoute): RouteStep[] => steps.map(({ people, rule, decisions, handedFrom }) => ({
  need: rule,
  people: people.map(({ id, name }) => {
    const decision = decisions.find(({ by }) => by === id)
    return {
      name,
      ...(decision === undefined ? {} : { answer: decision.answer, at: decision.at, ...(decision.comment ? { comment: decision.comment } : {}) }),
      ...(handedFrom === undefined ? {} : { handedFrom: { name: personOf(handedFrom.person).name, reason: handedFrom.reason, at: handedFrom.at } }),
    }
  }),
}))
