// What one looks at the fleet for, before any bar: whether something is stuck, whether the night is covered, what
// comes, and whether two get in each other's way. How much waits for a decision says the menu, beside the Desk.
import { computed, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Fact } from '../../../../../ui/PageHeader/PageHeader.vue'
import { dayOf } from '../../../../../ui/dates'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { glanceOf, plannedId } from '../rules/fleet'
import type { Planned } from '../rules/schedule'
import { get } from '../rules/tables'
import { useStore } from '../store'
import type { Fleet } from './useFleet'

/** On a phone the list under it says what comes. */
export function useFacts({ now }: Fleet, loading: Readonly<Ref<boolean>>, wide: Readonly<Ref<boolean>>): ComputedRef<Fact[]> {
  const { t } = useI18n()
  const { state } = useStore()
  const { when, time } = useWords()
  const agent = (planned: Planned): string => get(state.value, 'agents', planned.agent).name

  return computed(() => {
    const { stuck, next, tonight, clashes } = glanceOf(state.value, now.value.getTime())
    const [held] = stuck
    const [clash] = clashes
    const rests = state.value.fleet[0]!.paused !== null
    const values = {
      stuck: held === undefined ? t('agents.fleet.glance.nobody') : t(stuck.length > 1 ? 'agents.fleet.glance.stuckMore' : 'agents.fleet.glance.stuckValue', { agent: get(state.value, 'agents', held.run.agent).name, time: when(held.run.since), n: stuck.length - 1 }),
      next: rests ? t('agents.fleet.glance.rests') : next === undefined ? t('agents.fleet.glance.none') : t('agents.fleet.glance.nextValue', { time: when(next.at), agent: agent(next) }),
      tonight: tonight === undefined ? t('agents.fleet.glance.uncovered') : tonight.gap !== undefined ? t('agents.fleet.glance.tonightGap', { from: time(tonight.gap.from), to: time(tonight.gap.to) }) : t('agents.fleet.glance.tonightValue', { agent: agent(tonight), from: time(tonight.watched.from), to: time(tonight.watched.to) }),
      clash: clash === undefined ? t('agents.fleet.glance.clear') : t(clashes.length > 1 ? 'agents.fleet.glance.clashMore' : 'agents.fleet.glance.clashValue', { time: when(clash.run.at), agent: agent(clash.run), other: agent(clash.other), n: clashes.length - 1 }),
    }
    const go = (planned: Planned | undefined, run?: string) => (planned === undefined ? undefined : linkTo('fleet', {}, { day: dayOf(new Date(planned.at)), item: run ?? plannedId(planned) }))
    // One fact leads: what cannot go on without a person, and a night nobody watches.
    const tone = { stuck: held !== undefined, tonight: tonight === undefined || tonight.gap !== undefined, next: false, clash: false }
    const link = { stuck: held === undefined ? undefined : linkTo('desk', {}, { item: held.request?.id ?? held.run.id }), next: go(next), tonight: go(tonight, tonight?.run), clash: go(clash?.run) }
    return (wide.value ? ['stuck', 'tonight', 'next', 'clash'] as const : ['stuck', 'tonight', 'clash'] as const).map((key) => ({
      label: t(`agents.fleet.glance.${key}`), ...(loading.value ? {} : { value: values[key], ...(tone[key] ? { tone: 'warning' as const } : {}) }), ...(loading.value || link[key] === undefined ? {} : { to: link[key] }),
    }))
  })
}
