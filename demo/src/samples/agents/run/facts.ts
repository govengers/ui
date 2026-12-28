// What to know about a run at a glance, over both of its sides.
import { computed, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Fact } from '../../../../../ui/PageHeader/PageHeader.vue'
import type { Run } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { goesOnIn } from '../rules/runs'
import { get } from '../rules/tables'
import { useStore } from '../store'
import { useTimes } from './times'

/** On a phone the steps have the screen: only how long it has been waiting for you stands over them. Its time and its cost stand in the trace. */
export function useRunFacts(run: Readonly<Ref<Run | undefined>>, { wide, loading }: { wide: Readonly<Ref<boolean>>; loading: Readonly<Ref<boolean>> }): ComputedRef<Fact[]> {
  const { t } = useI18n()
  const { state } = useStore()
  const { euro, when, name } = useWords()
  const times = useTimes()
  return computed(() => {
    if (run.value === undefined) return []
    const { agent: id, version, by, from, startedAt, cost, continues } = run.value
    const agent = get(state.value, 'agents', id)
    const asked = state.value.messages.find((message) => message.run === run.value!.id)
    const goesOn = goesOnIn(state.value, run.value.id)
    const started = by ? t('agents.desk.run.by', { name: name(by) }) : t(from === 'event' ? 'agents.desk.run.byEvent' : 'agents.desk.run.bySchedule')
    const all: (Fact & { always?: boolean })[] = [
      { label: t('agents.run.agent'), value: t('agents.run.version', { agent: agent.name, n: version }), to: linkTo('agents.detail', { id }) },
      { label: t('agents.desk.run.started'), value: `${when(startedAt)} ${started}` },
      ...(asked ? [{ label: t('agents.run.asked'), value: t('agents.run.inChat'), to: linkTo('chat.thread', { id: asked.thread }) }] : []),
      ...times(run.value).map(({ key, label, value }) => ({ label, value, always: key === 'waits' })),
      { label: t('agents.desk.run.cost'), value: agent.perRun === null ? t('agents.run.noLimit', { cost: euro(cost) }) : t('agents.run.limit', { cost: euro(cost), limit: euro(agent.perRun) }) },
      ...(goesOn ? [{ label: t('agents.run.goesOn'), value: goesOn.id, to: linkTo('runs.detail', { id: goesOn.id }), always: true }] : []),
      ...(continues ? [{ label: t('agents.run.continues'), value: continues, to: linkTo('runs.detail', { id: continues }) }] : []),
    ]
    return all.filter(({ always }) => wide.value || always).map(({ always: _always, ...fact }) => (loading.value ? { label: fact.label } : fact))
  })
}
