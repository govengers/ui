// What one looks at the fleet for, before any bar: what is needed, what comes, whether the night is
// covered, and whether two get in each other's way.
import { computed, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Fact } from '../../../../../ui/PageHeader/PageHeader.vue'
import { dayOf } from '../../../../../ui/dates'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { deskOf } from '../rules/desk'
import { endOfPlanned, glanceOf, plannedId } from '../rules/fleet'
import type { Planned } from '../rules/schedule'
import { get } from '../rules/tables'
import { useStore } from '../store'
import type { Fleet } from './useFleet'

/** On a phone the list under it begins with who needs somebody, works and comes: two are left. */
export function useFacts({ now }: Fleet, loading: Readonly<Ref<boolean>>, wide: Readonly<Ref<boolean>>): ComputedRef<Fact[]> {
  const { t } = useI18n()
  const { state } = useStore()
  const { when, time } = useWords()
  const agent = (planned: Planned): string => get(state.value, 'agents', planned.agent).name

  return computed(() => {
    const { yours, stuck, working, next, tonight, clash } = glanceOf(state.value, now.value.getTime())
    const n = yours.length
    const rests = state.value.fleet[0]!.paused !== null
    const values = {
      yours: n === 0 ? t('agents.fleet.glance.nobody') : t(stuck > 0 ? 'agents.fleet.glance.yoursStuck' : 'agents.fleet.glance.yoursValue', { n, stuck }, n),
      working: working > 0 && rests ? t('agents.fleet.glance.workingPaused', { n: working }, working) : working === 0 ? t('agents.fleet.glance.nobody') : t('agents.fleet.glance.workingValue', { n: working }, working),
      next: rests ? t('agents.fleet.glance.rests') : next === undefined ? t('agents.fleet.glance.none') : t('agents.fleet.glance.nextValue', { time: when(next.at), agent: agent(next) }),
      tonight: tonight === undefined ? t('agents.fleet.glance.uncovered') : t('agents.fleet.glance.tonightValue', { agent: agent(tonight), from: time(tonight.at), to: time(endOfPlanned(tonight)) }),
      clash: clash === undefined ? t('agents.fleet.glance.clear') : t('agents.fleet.glance.clashValue', { time: when(clash.run.at), agent: agent(clash.run), other: agent(clash.other) }),
    }
    const go = (planned: Planned | undefined, run?: string) => (planned === undefined ? undefined : linkTo('fleet', {}, { day: dayOf(new Date(planned.at)), item: run ?? plannedId(planned) }))
    const link = { yours: n > 0 ? linkTo('desk', {}, { item: yours[0]!.id }) : undefined, working: working > 0 ? linkTo('desk', {}, { item: deskOf(state.value, now.value.getTime()).working[0]!.id }) : undefined, next: go(next), tonight: go(tonight, tonight?.run), clash: go(clash?.run) }
    return (wide.value ? ['yours', 'working', 'next', 'tonight', 'clash'] as const : ['tonight', 'clash'] as const).map((key) => ({
      label: t(`agents.fleet.glance.${key}`), ...(loading.value ? {} : { value: values[key] }), ...(loading.value || link[key] === undefined ? {} : { to: link[key] }),
    }))
  })
}
