// What the Fleet shows, all of it in the address: the day, the week or the rules, which day, and the run
// that is open beside it.
import { computed } from 'vue'
import { textIn, useAddress } from '../../../../../ui/address'
import { dateOf, dayOf, isDay, plus, weekdayOf, type Day } from '../../../../../ui/dates'
import type { Id, Moment } from '../model'
import { useWide } from '../parts/media'
import { useWords } from '../parts/words'
import { startOfDay } from '../rules/time'

export const views = ['day', 'week', 'rules'] as const
export type FleetView = (typeof views)[number]
/** Before it only the sums of a month are kept (data/spent.ts). */
export const firstDay: Day = '2026-11-01'

const startOf = (day: Day): Moment => startOfDay(dateOf(day).getTime())
const mondayOf = (day: Day): Day => plus(day, { days: 1 - weekdayOf(day) })

export function useFleet() {
  const { query, write } = useAddress()
  const { now } = useWords()
  const wide = useWide('48rem')
  const today = computed<Day>(() => dayOf(now.value))

  const view = computed<FleetView>({
    get: () => views.find((each) => each === textIn(query.value, 'view')) ?? 'day',
    set: (next) => write({ view: next === 'day' ? undefined : next, ...(next === 'rules' ? { item: undefined } : {}) }),
  })
  const day = computed<Day>({
    get: () => { const given = textIn(query.value, 'day'); return isDay(given) && given >= firstDay ? given : today.value },
    set: (next) => write({ day: next === today.value ? undefined : next }),
  })
  /** On a phone it covers the list, and Back leads there; beside the lanes it is no step of its own. */
  const item = computed<Id | undefined>({ get: () => textIn(query.value, 'item'), set: (next) => write({ item: next }, !wide.value && next !== undefined && item.value === undefined ? 'push' : 'replace') })

  /** The rule that is open to be changed, over the list of them; Back leads to the run or the list it was opened from. */
  const rule = computed<Id | undefined>({ get: () => textIn(query.value, 'rule'), set: (next) => write({ rule: next, ...(next === undefined ? {} : { view: 'rules', item: undefined }) }, next === undefined ? 'replace' : 'push') })

  const span = computed<{ from: Day; to: Day }>(() => {
    if (view.value !== 'week') return { from: day.value, to: plus(day.value, { days: 1 }) }
    const monday = mondayOf(day.value)
    return { from: monday, to: plus(monday, { days: 7 }) }
  })
  const range = computed(() => ({ from: startOf(span.value.from), to: startOf(span.value.to) }))
  /** Today is in it. */
  const isNow = computed(() => span.value.from <= today.value && today.value < span.value.to)
  const hasBefore = computed(() => span.value.from > firstDay)
  function step(by: 1 | -1): void {
    if (by < 0 && !hasBefore.value) return
    const next = plus(day.value, { days: view.value === 'week' ? 7 * by : by })
    day.value = next < firstDay ? firstDay : next
  }
  const goToday = (): void => { day.value = today.value }

  return { view, day, item, rule, range, span, today, isNow, hasBefore, step, goToday, now }
}
export type Fleet = ReturnType<typeof useFleet>
