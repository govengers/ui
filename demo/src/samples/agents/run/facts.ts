// What to know about a run at a glance, over both of its sides.
import { computed, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Fact } from '../../../../../ui/PageHeader/PageHeader.vue'
import type { Run } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { isOver, isWorking } from '../rules/runs'
import { get } from '../rules/tables'
import { minute } from '../rules/time'
import { useStore } from '../store'

/** On a phone the activity has the screen; over the trace stands what it is about, time and money. */
export function useRunFacts(run: Readonly<Ref<Run | undefined>>, { wide, side, loading }: { wide: Readonly<Ref<boolean>>; side: Readonly<Ref<'activity' | 'trace'>>; loading: Readonly<Ref<boolean>> }): ComputedRef<Fact[]> {
  const { t } = useI18n()
  const { state } = useStore()
  const { euro, took, when, now, name } = useWords()
  return computed(() => {
    if (run.value === undefined) return []
    const { agent: id, version, by, from, startedAt, since, cost, continues } = run.value
    const works = isWorking(run.value)
    const agent = get(state.value, 'agents', id)
    const started = by ? t('agents.desk.run.by', { name: name(by) }) : t(from === 'event' ? 'agents.desk.run.byEvent' : 'agents.desk.run.bySchedule')
    const all: (Fact & { measured?: boolean })[] = [
      { label: t('agents.run.agent'), value: t('agents.run.version', { agent: agent.name, n: version }), to: linkTo('agents.detail', { id }) },
      { label: t('agents.desk.run.started'), value: `${when(startedAt)} ${started}` },
      { label: t(works ? 'agents.desk.run.runs' : isOver(run.value) ? 'agents.desk.run.took' : 'agents.run.worked'), value: took(Math.max(1, Math.round(((works ? now.value.getTime() : since) - startedAt) / minute)) * 60), measured: true },
      { label: t('agents.desk.run.cost'), value: agent.perRun === null ? t('agents.run.noLimit', { cost: euro(cost) }) : t('agents.run.limit', { cost: euro(cost), limit: euro(agent.perRun) }), measured: true },
      ...(continues ? [{ label: t('agents.run.continues'), value: continues, to: linkTo('runs.detail', { id: continues }) }] : []),
    ]
    return all.filter(({ measured }) => wide.value || (measured && side.value === 'trace')).map(({ measured: _measured, ...fact }) => (loading.value ? { label: fact.label } : fact))
  })
}
