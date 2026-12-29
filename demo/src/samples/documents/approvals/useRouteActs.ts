// What Ines can do with an approval that is with somebody else: remind, hand the step to another one,
// take the question back. Each is one call with its way back.
import { useI18n } from 'vue-i18n'
import type { Person } from '../model/types'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type ShownRoute } from '../world'

export interface RouteActs {
  remind(route: ShownRoute): Promise<boolean>
  /** One word about everything they have; what they were reminded of today is left out. */
  remindAll(routes: readonly ShownRoute[]): Promise<boolean>
  /** Throws when it is refused: the dialog says why. */
  handOver(route: ShownRoute, from: Person, to: Person, reason: string): Promise<boolean>
  withdraw(route: ShownRoute): Promise<boolean>
}

export function useRouteActs(): RouteActs {
  const { t } = useI18n()
  const { run } = useCommand()
  const words = useWords()
  const say = (key: string, named: Record<string, unknown>, n = 1): string => t(`documents.approvals.done.${key}`, named, n)
  return {
    remind: (route) => run({ text: say('reminded', { people: words.value.people(route.waiting), title: route.title }), call: calls.remindApprover, params: { id: route.document }, body: undefined }),
    remindAll(routes) {
      const left = routes.filter(({ remindedToday }) => !remindedToday)
      return run({ text: say('remindedAll', { people: words.value.people(left[0]!.waiting), n: left.length }, left.length), call: calls.remindApprovers, params: {}, body: { documents: left.map(({ document }) => document) } })
    },
    handOver: (route, from, to, reason) => run({ text: say('handedOver', { title: route.title, person: words.value.people([to]) }), call: calls.handOverStep, params: { id: route.document }, body: { version: route.version, from: from.id, to: to.id, reason }, onFailure: 'throw' }),
    withdraw: (route) => run({ text: say('withdrawn', { title: route.title }), call: calls.withdrawApproval, params: { id: route.document }, body: undefined }),
  }
}
