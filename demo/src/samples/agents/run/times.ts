// What began a run; and whose turn it was, in two facts: how long the agent worked, and since when it has been waiting for a person.
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import type { Moment, Run } from '../model'
import { useWords } from '../parts/words'
import { byDue, isPending } from '../rules/desk'
import { linkTo } from '../routes'
import { isPaused, isWorking, isYours } from '../rules/runs'
import { endOf } from '../rules/trace'
import { ruleOf } from '../rules/schedule'
import { day, minute } from '../rules/time'
import { useStore } from '../store'

export function useTimes(): (run: Run) => { key: 'worked' | 'waits'; label: string; value: string; tone?: 'warning' }[] {
  const { t } = useI18n()
  const { state } = useStore()
  const { now, lasted, span, when } = useWords()
  const dueOf = (run: Run): Moment | null => state.value.requests.filter((request) => request.run === run.id && isPending(request)).sort(byDue)[0]?.due ?? null
  return (run) => {
    if (isWorking(run)) {
      const so = endOf(state.value, run, now.value.getTime()) - run.startedAt
      return [{ key: 'worked', label: t(isPaused(state.value, run) ? 'agents.run.worked' : 'agents.desk.run.runs'), value: so < minute ? t('agents.run.begun') : lasted(so) }]
    }
    const worked = lasted(run.since - run.startedAt)
    if (!isYours(run)) return [{ key: 'worked', label: t('agents.desk.run.took'), value: worked }]
    const due = dueOf(run)
    const so = now.value.getTime() - run.since
    const waited = so < day ? lasted(so) : span(so)
    const late = due === null ? 0 : now.value.getTime() - due
    return [
      { key: 'worked', label: t('agents.run.worked'), value: worked },
      { key: 'waits', label: t('agents.run.waits'), ...(due === null ? { value: waited } : late < minute ? { value: t('agents.run.waitsDue', { time: waited, due: when(due) }) } : { value: t('agents.run.waitsLate', { time: waited, due: when(due), late: span(late) }), tone: 'warning' as const }) },
    ]
  }
}

/** When it began and by whom. What began by itself leads to the rule that says so. */
export function useStarted(): (run: Run) => { key: 'started'; label: string; value: string; to?: RouteLocationRaw } {
  const { t } = useI18n()
  const { state } = useStore()
  const { when, name } = useWords()
  return (run) => {
    const rule = ruleOf(state.value, run)
    const to = rule && linkTo('fleet', {}, { view: 'rules', rule: rule.id })
    const by = run.by !== null ? t('agents.desk.run.by', { name: name(run.by) }) : t(rule ? 'agents.desk.run.byRule' : 'agents.desk.run.byEvent')
    return { key: 'started', label: t('agents.desk.run.started'), value: `${when(run.startedAt)} ${by}`, ...(to ? { to } : {}) }
  }
}
