// What to know about a run at a glance, over both of its sides.
import { computed, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Fact } from '../../../../../ui/PageHeader/PageHeader.vue'
import type { Run } from '../model'
import { markOf } from '../marks'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { goesOnIn } from '../rules/runs'
import { get } from '../rules/tables'
import { goingOn } from '../rules/words'
import { useStore } from '../store'
import { useStarted, useTimes } from './times'

/** On a phone the steps have the screen: only how long it has been waiting for you stands over them. Its time and its cost stand in the trace. */
export function useRunFacts(run: Readonly<Ref<Run | undefined>>, { wide, loading }: { wide: Readonly<Ref<boolean>>; loading: Readonly<Ref<boolean>> }): ComputedRef<Fact[]> {
  const { t } = useI18n()
  const { state } = useStore()
  const { euro } = useWords()
  const times = useTimes()
  const startedOf = useStarted()
  return computed(() => {
    if (run.value === undefined) return []
    const { agent: id, version, cost, continues } = run.value
    const agent = get(state.value, 'agents', id)
    const asked = state.value.messages.find((message) => message.run === run.value!.id)
    // Where it was taken up first, and the last time somebody tried again: a second try does not hide the first.
    const all = goesOnIn(state.value, run.value.id)
    const later = [all[0], ...(all.length > 1 ? [all.at(-1)] : [])].flatMap((each) => each ?? [])
    const { key: _key, ...started } = startedOf(run.value)
    const facts: (Fact & { always?: boolean })[] = [
      // By it the search, the limit and a colleague speak of this run.
      { label: t('agents.run.number'), value: run.value.id },
      { label: t('agents.run.agent'), value: t('agents.run.version', { agent: agent.name, n: version }), to: linkTo('agents.detail', { id }) },
      started,
      ...(asked ? [{ label: t('agents.run.asked'), value: t('agents.run.inChat'), to: linkTo('chat.thread', { id: asked.thread }) }] : []),
      ...times(run.value).map(({ key, ...fact }) => ({ ...fact, always: key === 'waits' })),
      { label: t('agents.desk.run.cost'), value: agent.perRun === null ? t('agents.run.noLimit', { cost: euro(cost) }) : t('agents.run.limit', { cost: euro(cost), limit: euro(agent.perRun) }) },
      ...later.map((each, at) => ({ label: t(at === 0 ? 'agents.run.goesOn' : 'agents.run.tried'), value: t('agents.run.inState', { run: each.id, state: goingOn(t(markOf(state.value, each).word)) }), to: linkTo('runs.detail', { id: each.id }), always: true })),
      ...(continues ? [{ label: t('agents.run.continues'), value: continues, to: linkTo('runs.detail', { id: continues }) }] : []),
    ]
    return facts.filter(({ always }) => wide.value || always).map(({ always: _always, ...fact }) => (loading.value ? { label: fact.label } : fact))
  })
}
