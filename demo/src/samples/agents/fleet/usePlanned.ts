// What can be done with a planned run, the same on the bar, in the list and beside it.
import { useI18n } from 'vue-i18n'
import type { MenuItem } from '../../../../../ui/Menu/menu'
import { recurrenceText } from '../../../../../ui/blocks/RecurrenceField/words'
import { useAct, type Refused } from '../act'
import { useWords } from '../parts/words'
import { dayOf } from '../../../../../ui/dates'
import { fromNowOn, type Planned } from '../rules/schedule'
import { goingOn } from '../rules/words'
import { useSample } from '../../sample'
import type { Recurrence as Rule } from '../model'

/** Once at another time, then every time: the rule as it would read. */
export const ruleAfter = ({ schedule, from, at }: Planned): Rule | undefined => fromNowOn(schedule, from, at)?.rule

export function usePlanned(refused: (answer: Refused | null) => void) {
  const { t, locale } = useI18n()
  const { act, busy } = useAct()
  const { when } = useWords()
  const { clock: watch } = useSample()
  const ruleText = (rule: Rule): string => ('event' in rule ? rule.event : recurrenceText(rule, t, locale.value, { today: dayOf(new Date(watch.now())) }))

  const start = async ({ schedule }: Planned): Promise<void> => refused(await act('runNow', { schedule: schedule.id }))
  const skip = async ({ schedule, from, skipped }: Planned): Promise<void> => refused(await act('skipOnce', { schedule: schedule.id, at: from, skip: !skipped }))
  const goBack = async ({ schedule, from }: Planned): Promise<void> => refused(await act('moveRun', { schedule: schedule.id, from, to: from }))
  const always = async ({ schedule, from, at }: Planned): Promise<void> => refused(await act('moveRun', { schedule: schedule.id, from, to: at, always: true }))

  function menu(planned: Planned): MenuItem[] {
    const rule = ruleAfter(planned)
    return [
      { label: t('agents.fleet.planned.now'), icon: 'play', action: 'runNow', run: () => void start(planned) },
      { label: t(planned.skipped ? 'agents.fleet.planned.unskip' : 'agents.fleet.planned.skip'), icon: planned.skipped ? 'undo-2' : 'ban', action: 'skipOnce', run: () => void skip(planned) },
      ...(rule === undefined ? [] : [
        { label: t('agents.fleet.planned.always', { rule: goingOn(ruleText(rule)) }), icon: 'refresh-cw', action: 'moveRun', run: () => void always(planned) },
        { label: t('agents.fleet.planned.back', { time: when(planned.from) }), icon: 'undo-2', action: 'moveRun', run: () => void goBack(planned) },
      ] as const),
    ]
  }
  return { ruleText, busy, start, skip, goBack, always, menu }
}
