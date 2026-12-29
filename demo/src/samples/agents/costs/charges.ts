// What an agent was charged for, one by one: its runs and the tests of its versions, the dearest first.
import type { RouteLocationRaw } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Id, Moment } from '../model'
import { linkTo } from '../routes'
import { itemsOf } from '../rules/costs'
import { useStore } from '../store'

export interface Charge { id: Id; title: string; at: Moment; cost: number; isTest: boolean; to: RouteLocationRaw }
/** The charges of an agent between two moments, as far as they have been reported. */
export function useCharges(): (agent: Id, from: Moment, until: Moment) => Charge[] {
  const { t } = useI18n()
  const { state, now, late } = useStore()
  return (agent, from, until) => itemsOf(state.value, now(), late.value).filter((item) => item.agent === agent && item.at >= from && item.at < until).map(({ at, cents, run, test }): Charge => (run !== null
    ? { id: run.id, title: run.title, at, cost: cents, isTest: false, to: (linkTo('runs.trace', { id: run.id }) ?? linkTo('runs.detail', { id: run.id }))! }
    : { id: test!.id, title: t(test!.version === test!.against.version ? 'agents.costs.testOf' : 'agents.costs.testOfDraft', { n: test!.version }), at, cost: cents, isTest: true, to: linkTo('tests.detail', { id: test!.set }, { test: test!.id })! })).sort((left, right) => right.cost - left.cost)
}
