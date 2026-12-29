// The plan as everything on the timeline sees it: the read, what somebody holds in the hand at this
// moment, and what follows from it in words. Lanes, the heading, the days beside the names and the pane
// all ask here, so they cannot say different things.
import { computed, inject, provide, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import { formatCurrency } from '../../../../../ui/format'
import { dateOf, type Day } from '../days'
import { useHand, type Hand } from '../hand'
import type { Phase } from '../model'
import { marginOf, planOf, push, withDates, type Dates, type Margin, type Step } from '../rules/push'
import type { PlannedGate, PlanRead } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'

export interface Plan {
  read: Readonly<Ref<PlanRead | undefined>>
  error: Readonly<Ref<unknown>>
  retry: () => void
  phases: ComputedRef<Phase[]>
  gates: ComputedRef<PlannedGate[]>
  steps: ComputedRef<Step[]>
  /** Dates of the pane that nobody has saved, and what gives way to them. The bars stand on them already. */
  tried: Ref<readonly Dates[]>
  /** The plan with these dates: what the rows are made of. */
  drawn: ComputedRef<PlanRead | undefined>
  /** A bar in the hand and all that gives way to it; Lanes moves these by itself. */
  hand: Hand<Dates>
  /** The steps with what is tried and what is in the hand: what stands beside a date asks here. */
  now: ComputedRef<Step[]>
  /** Whether it stands elsewhere than what is saved, tried or in the hand. */
  isMoved: (id: string) => boolean
  /** With what is tried and in the hand; `saved` as everybody has it, for what is done about it. */
  margin: ComputedRef<Margin | null>
  saved: ComputedRef<Margin | null>
  nameOf: (id: string) => string
  /** The last day of a phase, the day of a gate, with what is in the hand. */
  endOf: (id: string) => Day | undefined
  /** "8 March". */
  long: (day: Day) => string
  /** Why it stands where it stands, what another slot costs and when the next one is free. */
  saysBooked: (fixed: NonNullable<Phase['fixed']>) => string
  list: (names: readonly string[]) => string
  /** "Test lab on 8 March: 5 working days to spare". */
  sayMargin: (margin: Margin | null) => string
  /** What follows from other dates: who gives way, and what is left then before what is booked. */
  follow: (change: Dates) => { dates: Dates[]; moves: string; margin: string; short: boolean }
}
const key: InjectionKey<Plan> = Symbol('plan')

export function providePlan(): Plan {
  const { t, locale } = useI18n()
  const words = useWords()
  const { data: read, error, retry } = useLive(live.plan)
  const phases = computed(() => read.value?.projects.flatMap((project) => project.phases) ?? [])
  const gates = computed(() => read.value?.projects.flatMap((project) => project.gates) ?? [])
  const steps = computed(() => planOf({ phases: phases.value, gates: gates.value }, words.today.value))
  const tried = ref<readonly Dates[]>([])
  const hand = useHand<Dates>(() => read.value)
  const now = computed(() => withDates(withDates(steps.value, tried.value), hand.inHand.value ?? []))
  const drawn = computed(() => read.value && { ...read.value, projects: read.value.projects.map((project) => ({
    ...project, phases: withDates(project.phases, tried.value),
    gates: project.gates.map((gate) => ({ ...gate, date: tried.value.find(({ id }) => id === gate.id)?.end ?? gate.date })),
  })) })
  const names = computed(() => new Map([...phases.value, ...gates.value].map(({ id, name }) => [id, name])))
  const nameOf = (id: string): string => names.value.get(id) ?? ''
  const long = (day: Day): string => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long' }).format(dateOf(day))
  const saysBooked = ({ why, next, cost, currency }: NonNullable<Phase['fixed']>): string => (next === undefined ? t('projects.timeline.booked', { why }) : t('projects.timeline.bookedNext', { why, day: long(next), cost: formatCurrency(cost, locale.value, currency) }))
  const list = (all: readonly string[]): string => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(all)

  function sayMargin(margin: Margin | null): string {
    if (margin === null) return t('projects.timeline.free')
    const { phase, start, days, until } = margin
    const named = { phase: nameOf(phase), day: long(start), n: Math.abs(days) }
    if (until === null) return t('projects.timeline.alone', named)
    return days === 0 ? t('projects.timeline.exact', named) : t(days > 0 ? 'projects.timeline.spare' : 'projects.timeline.short', named, Math.abs(days))
  }
  function follow(change: Dates): ReturnType<Plan['follow']> {
    const { moved } = push(steps.value, change)
    const dates = [change, ...moved]
    const margin = marginOf(withDates(steps.value, dates))
    return {
      dates, margin: margin === null ? '' : sayMargin(margin), short: (margin?.days ?? 0) < 0,
      moves: moved.length === 0 ? t('projects.request.otherwise') : t('projects.request.moves', { names: list(moved.map(({ id }) => nameOf(id))) }, moved.length),
    }
  }
  const plan: Plan = {
    read, error, retry, phases, gates, steps, now, tried, drawn, hand, nameOf, long, saysBooked, list, sayMargin, follow,
    margin: computed(() => marginOf(now.value)), saved: computed(() => marginOf(steps.value)),
    isMoved: (id) => [...tried.value, ...hand.inHand.value ?? []].some((each) => each.id === id),
    endOf: (id) => now.value.find((step) => step.id === id)?.end,
  }
  provide(key, plan)
  return plan
}
export function usePlan(): Plan {
  const plan = inject(key)
  if (plan === undefined) throw new Error('usePlan() found none: it is provided by Timeline.vue')
  return plan
}
