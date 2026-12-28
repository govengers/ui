// What to know about a run at a glance, over both of its sides.
import { computed, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Fact } from '../../../../../ui/PageHeader/PageHeader.vue'
import type { Run } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { get } from '../rules/tables'
import { useStore } from '../store'
import { useTimes } from './times'

/** On a phone the activity has the screen, and only how long it has been waiting for you stands over it; over the trace, what that is about: time and money. */
export function useRunFacts(run: Readonly<Ref<Run | undefined>>, { wide, side, loading }: { wide: Readonly<Ref<boolean>>; side: Readonly<Ref<'activity' | 'trace'>>; loading: Readonly<Ref<boolean>> }): ComputedRef<Fact[]> {
  const { t } = useI18n()
  const { state } = useStore()
  const { euro, when, name } = useWords()
  const times = useTimes()
  return computed(() => {
    if (run.value === undefined) return []
    const { agent: id, version, by, from, startedAt, cost, continues } = run.value
    const agent = get(state.value, 'agents', id)
    const started = by ? t('agents.desk.run.by', { name: name(by) }) : t(from === 'event' ? 'agents.desk.run.byEvent' : 'agents.desk.run.bySchedule')
    const all: (Fact & { on?: 'phone' | 'trace' })[] = [
      { label: t('agents.run.agent'), value: t('agents.run.version', { agent: agent.name, n: version }), to: linkTo('agents.detail', { id }) },
      { label: t('agents.desk.run.started'), value: `${when(startedAt)} ${started}` },
      ...times(run.value).map(({ key, label, value }) => ({ label, value, on: key === 'waits' ? 'phone' as const : 'trace' as const })),
      { label: t('agents.desk.run.cost'), value: agent.perRun === null ? t('agents.run.noLimit', { cost: euro(cost) }) : t('agents.run.limit', { cost: euro(cost), limit: euro(agent.perRun) }), on: 'trace' },
      ...(continues ? [{ label: t('agents.run.continues'), value: continues, to: linkTo('runs.detail', { id: continues }) }] : []),
    ]
    return all.filter(({ on }) => wide.value || on === 'phone' || (on === 'trace' && side.value === 'trace')).map(({ on: _on, ...fact }) => (loading.value ? { label: fact.label } : fact))
  })
}
