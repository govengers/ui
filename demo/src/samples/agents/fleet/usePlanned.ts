// What can be done with a planned run, the same on the bar, in the list and beside it.
import { ref } from 'vue'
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

export type Press = 'now' | 'skip' | 'always' | 'back' | 'move'
/** `refused` is told how each press came out, and which it was: it is said where that one stands. */
export function usePlanned(refused: (answer: Refused | null, press: Press) => void) {
  const { t, locale } = useI18n()
  const { act } = useAct()
  const { when } = useWords()
  const { clock: watch } = useSample()
  const ruleText = (rule: Rule): string => ('event' in rule ? rule.event : recurrenceText(rule, t, locale.value, { today: dayOf(new Date(watch.now())) }))

  /** What is on its way: that button turns, and no other. A second press waits for its turn (act.ts). */
  const doing = ref<readonly Press[]>([])
  async function press(name: Press, answer: () => Promise<Refused | null>): Promise<void> {
    doing.value = [...doing.value, name]
    refused(await answer(), name)
    doing.value = doing.value.filter((_, nth) => nth !== doing.value.indexOf(name))
  }
  const start = ({ schedule }: Planned): Promise<void> => press('now', () => act('runNow', { schedule: schedule.id }))
  const skip = ({ schedule, from, skipped }: Planned): Promise<void> => press('skip', () => act('skipOnce', { schedule: schedule.id, at: from, skip: !skipped }))
  const goBack = ({ schedule, from }: Planned): Promise<void> => press('back', () => act('moveRun', { schedule: schedule.id, from, to: from }))
  const always = ({ schedule, from, at }: Planned): Promise<void> => press('always', () => act('moveRun', { schedule: schedule.id, from, to: at, always: true }))
  const moveTo = ({ schedule, from }: Planned, to: number): Promise<void> => press('move', () => act('moveRun', { schedule: schedule.id, from, to }))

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
  return { ruleText, doing, start, skip, goBack, always, moveTo, menu }
}
