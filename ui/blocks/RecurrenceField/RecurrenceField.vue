<script setup lang="ts">
// RecurrenceField: when something comes back. A few fields that read as a sentence down their labels, the
// sentence they make, and the next dates, so that nobody saves a rule that means something else. The value
// is a rule of recurrence.ts.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '../../DateField/DateField.vue'
import { firstWeekday, plus, type Day, type Weekday } from '../../dates'
import Field from '../../Field/Field.vue'
import { useNow } from '../../now'
import NumberField from '../../NumberField/NumberField.vue'
import Select from '../../Select/Select.vue'
import MonthDays from './MonthDays.vue'
import { clockIn, isComplete, isWeekdays, ruleFor, type Recurrence, type RuleDay, type Unit } from './recurrence'
import RuleDates from './RuleDates.vue'
import RuleTimes from './RuleTimes.vue'
import WeekdayToggles from './WeekdayToggles.vue'

const props = withDefaults(defineProps<{
  modelValue: Recurrence
  /** The rhythms there are. */
  units?: readonly Unit[] | undefined
  /** `false` for something that belongs to a whole day: an invoice, a stock count. */
  times?: boolean | undefined
  /** Asks for the first day, and whether it ends. */
  span?: boolean | undefined
  /** Switched off: the dates are struck out. */
  off?: boolean | undefined
  /** How many of the next dates are shown; 0 for none. */
  next?: number | undefined
  /** Where a week begins; without it the language decides. */
  firstDay?: Weekday | undefined
  /** Where it runs, `Europe/Berlin`: it stands beside the times, and its clock says what is over. */
  zone?: string | undefined
  disabled?: boolean | undefined
}>(), { units: () => ['day', 'week', 'month', 'year'], times: true, next: 3 })
const emit = defineEmits<{ 'update:modelValue': [rule: Recurrence] }>()

const { t, locale } = useI18n()
const now = useNow()
const today = computed(() => clockIn(now.value, props.zone).day)
/** "Central European Time". */
const clock = computed(() => props.zone && new Intl.DateTimeFormat(locale.value, { timeZone: props.zone, timeZoneName: 'longGeneric' }).formatToParts(now.value).find(({ type }) => type === 'timeZoneName')?.value)
const rule = computed(() => props.modelValue)
const interval = computed(() => rule.value.interval ?? 1)

/** What this field said last: another rule from outside begins anew. */
let mine: string | undefined
const root = ref<HTMLElement | null>(null)
/** A first or last day the rule cannot have: missing, not to be read, or the last one before the first. The rule keeps the
    days it had until both fit: without its end it would go on for ever. Nothing is promised, and the form is not sent. */
const draft = ref<{ from?: Day | null; until?: Day | null; unread?: boolean }>({})
/** A number its field has refused, 120 months: it stays in there, and the rule keeps the one it had. */
const refused = ref<{ interval?: number | null | undefined; count?: number | null | undefined }>({})
/** The first day is ours, today, to count from; it goes when nothing is counted any more. */
let ours = false
/** "week" was chosen for Monday to Friday, or a day was pressed: the days are chosen one by one. */
const single = ref(false)
/** The day the weeks of this rule began on while it had a distance: every second week, every week and back is the same rule. */
let week: Weekday | undefined
watch(rule, (next) => {
  if (JSON.stringify(next) === mine) return
  draft.value = {}
  refused.value = {}
  ours = single.value = false
  // What was looked at belongs to the rule it was looked at in.
  before.value = {}
  ended = {}
  week = undefined
})

/** A new rule, without what it does not say. */
function put(change: Partial<Recurrence>): void {
  const next = { ...rule.value, ...change }
  if ((next.interval ?? 1) <= 1) delete next.interval
  // Which day its weeks begin on decides what "every second week" means. It is said when that begins to matter, and stays
  // with the rule in another language: one that says nothing means Monday.
  if (apart.value) week = rule.value.firstDay ?? 1
  if (next.every !== 'week' || !next.interval) delete next.firstDay
  else if (!apart.value) next.firstDay = week ?? props.firstDay ?? firstWeekday(locale.value)
  if (next.firstDay === 1) delete next.firstDay
  // Every second week: of which week it counts has to be known. The same for "12 times".
  if (!next.from && (next.interval || next.count)) [next.from, ours] = [today.value, true]
  else if (ours && !props.span && !next.interval && !next.count) [next.from, ours] = [undefined, false]
  const clean = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as unknown as Recurrence
  mine = JSON.stringify(clean)
  emit('update:modelValue', clean)
}
function putNumber(name: 'interval' | 'count', value: number | null): void {
  const wrong = root.value?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.validity.valid === false
  refused.value = { ...refused.value, [name]: wrong ? value : undefined }
  // An emptied field asks for nothing: it gets back the number of the rule.
  if (!wrong && value !== null) put({ [name]: value })
}
function putDay(side: 'from' | 'until', day: Day | null): void {
  const unread = day === null && root.value?.querySelector<HTMLInputElement>(`[name="${side}"]`)?.validity.valid === false
  draft.value = { ...draft.value, [side]: day, ...(side === 'from' ? { unread } : {}) }
  if (side === 'from') ours = false
  if (wrong.value) return
  const both = { from: from.value ?? undefined, until: until.value ?? undefined }
  draft.value = {}
  put(both)
}

// ---- every so many of what ----
const weekdays = 'weekday'
const unit = computed(() => (interval.value === 1 && !single.value && isWeekdays(rule.value) ? weekdays : rule.value.every))
/** Weeks at a distance: only then it matters where one begins. */
const apart = computed(() => rule.value.every === 'week' && interval.value > 1)
const names = { day: 'ui.ruleDays', week: 'ui.ruleWeeks', month: 'ui.ruleMonths', year: 'ui.ruleYears' } as const
const choices = computed(() => props.units.flatMap((each) => [
  ...(each === 'week' ? [{ value: weekdays, label: t('ui.ruleWeekdays') }] : []),
  { value: each as string, label: t(names[each], interval.value) },
]))
/** What was set for a rhythm before: who looks at "month" and goes back to "week" finds the days again. */
const before = ref<Partial<Record<Unit, Partial<Recurrence>>>>({})
function choose(value: string | number | null): void {
  before.value[rule.value.every] = { days: rule.value.days, month: rule.value.month }
  single.value = value === 'week'
  // Weekdays have no distance: its field goes, and what was refused in it.
  if (value === weekdays) refused.value = { count: refused.value.count }
  if (value === weekdays) return put({ every: 'week', days: [1, 2, 3, 4, 5], month: undefined, interval: undefined })
  const every = value as Unit
  const { days, month } = ruleFor(every, rule.value.from ?? today.value, [])
  put({ every, days, month, ...before.value[every] })
}
function putDays(days: number[]): void {
  // The seven stay where they are, also when it happens to be Monday to Friday again.
  single.value = true
  put({ days })
}

// ---- days ----
/** Days a shorter month does not have; two of them are one day there. */
const short = computed(() => {
  const late = rule.value.every === 'month' ? rule.value.days.filter((day) => typeof day === 'number' && day > 28) : []
  return late.length > 1 ? t('ui.ruleShortOnce') : late.some((day) => day !== 31) ? t('ui.ruleShort') : ''
})

// ---- from when, until when ----
/** They are counted from a first day. */
const counts = computed(() => interval.value > 1 || rule.value.count !== undefined)
const from = computed(() => (draft.value.from !== undefined ? draft.value.from : rule.value.from ?? null))
const until = computed(() => (draft.value.until !== undefined ? draft.value.until : rule.value.until ?? null))
const ends = computed(() => (rule.value.until || draft.value.until !== undefined ? 'day' : rule.value.count !== undefined ? 'count' : 'never'))
const wrong = computed(() => draft.value.unread || (counts.value && !from.value) || (ends.value === 'day' && (!until.value || (from.value !== null && until.value < from.value))))
const endings = computed(() => [{ value: 'never', label: t('ui.never') }, { value: 'day', label: t('ui.ruleEndsDay') }, { value: 'count', label: t('ui.ruleEndsCount') }])
/** The end there was before another one was looked at. Twelve times to begin with, a year of months; or a year. */
let ended: { until?: Day | undefined; count?: number | undefined } = {}
function end(value: string | number | null): void {
  ended = { until: rule.value.until ?? ended.until, count: rule.value.count ?? ended.count }
  const first = from.value ?? today.value
  // A first day that waited for the last one is taken with the new end; one that cannot be read goes on waiting.
  const begins = draft.value.unread ? {} : { from: from.value ?? undefined }
  draft.value = draft.value.unread ? { from: null, unread: true } : {}
  refused.value = { interval: refused.value.interval }
  put({ ...begins, until: value === 'day' ? (ended.until && ended.until >= first ? ended.until : plus(first, { years: 1 })) : undefined, count: value === 'count' ? ended.count ?? 12 : undefined })
}

/** Nothing is missing: only then it is said when that will be. */
const lacks = computed(() => (!isComplete(rule.value) ? t('ui.ruleOpenDay') : props.times && rule.value.times.length === 0 ? t('ui.ruleOpenTime') : Object.values(refused.value).some((value) => value !== undefined) ? t('ui.ruleOpenNumber') : wrong.value ? t('ui.ruleOpenDates') : ''))
</script>

<template>
  <div ref="root" class="ui-recurrence" :style="{ '--_lines': next + 1 }">
    <Field :label="t('ui.ruleEvery')" group row>
      <div class="ui-recurrence__every">
        <NumberField v-if="unit !== weekdays" :model-value="refused.interval === undefined ? interval : refused.interval" name="interval" :aria-label="t('ui.ruleInterval')" :min="1" :max="99" :buttons="false" align="start" block :disabled="disabled" @update:model-value="putNumber('interval', $event)" @change="$event === null && putNumber('interval', null)" />
        <Select :model-value="unit" :options="choices" name="every" :aria-label="t('ui.ruleUnit')" :disabled="disabled" @update:model-value="choose" />
      </div>
    </Field>
    <Field v-if="rule.every === 'week' && unit !== weekdays" :label="t('ui.ruleOn')" group row :error="rule.days.length === 0 ? t('ui.ruleNoDay') : undefined">
      <WeekdayToggles :model-value="(rule.days as number[])" name="days" :first-day="apart ? rule.firstDay ?? 1 : firstDay" :disabled="disabled" @update:model-value="putDays" />
    </Field>
    <Field v-else-if="rule.every === 'month' || rule.every === 'year'" :label="t('ui.ruleOn')" group row>
      <MonthDays :model-value="rule.days" :month="rule.every === 'year' ? rule.month ?? 1 : undefined" :disabled="disabled" @update:model-value="put({ days: $event as RuleDay[] })" @update:month="put({ month: $event })" />
      <p v-if="short" class="ui-recurrence__hint" role="status">{{ short }}</p>
    </Field>
    <Field v-if="times" :label="t('ui.ruleTimesAt')" group row>
      <RuleTimes :model-value="rule.times" :disabled="disabled" @update:model-value="put({ times: $event })" />
      <p v-if="clock" class="ui-recurrence__hint">{{ clock }}</p>
    </Field>
    <Field v-if="span || rule.from || draft.from !== undefined" :label="t(interval > 1 && !span ? 'ui.ruleCountsFrom' : 'ui.ruleStarts')" row :required="counts">
      <DateField :model-value="from" name="from" class="ui-recurrence__day" :disabled="disabled" @update:model-value="putDay('from', $event)" />
    </Field>
    <Field v-if="span" :label="t('ui.ruleEnds')" group row>
      <div class="ui-recurrence__end">
        <Select :model-value="ends" :options="endings" name="ends" :aria-label="t('ui.ruleEnds')" :disabled="disabled" @update:model-value="end" />
        <!-- A Field of its own: what is wrong with the day is not wrong with the choice before it. -->
        <Field v-if="ends === 'day'" :label="t('ui.ruleLastOne')" hide-label required class="ui-recurrence__day"><DateField :model-value="until" name="until" :min="from ?? today" :after="from ?? today" :disabled="disabled" @update:model-value="putDay('until', $event)" /></Field>
        <NumberField v-else-if="ends === 'count'" :model-value="refused.count === undefined ? rule.count ?? null : refused.count" name="count" :aria-label="t('ui.ruleHowOften')" :min="1" :max="999" :unit="t('ui.ruleTimesUnit')" :disabled="disabled" @update:model-value="putNumber('count', $event)" @change="$event === null && putNumber('count', null)" />
      </div>
    </Field>
    <RuleDates v-if="!lacks" class="ui-recurrence__dates" :rule="rule" :count="next" :off="off" :zone="zone" />
    <p v-else class="ui-recurrence__dates ui-recurrence__open">{{ lacks }}</p>
    <slot v-if="!lacks" />
  </div>
</template>

<style scoped>
/* The labels stand in one column and are read down with what is beside them: every, on, at. On a phone each
   stands above its fields, which need the width. */
.ui-recurrence { --ui-field-label: 4.5rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); max-width: 32rem; }
.ui-recurrence__every { display: grid; grid-template-columns: 4rem minmax(0, 17rem); gap: var(--ui-space-2); }
.ui-recurrence__every > :only-child { grid-column: 1 / -1; }
.ui-recurrence__day { width: 100%; max-width: 12rem; }
.ui-recurrence__end { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.ui-recurrence__end > :first-child { flex: 0 1 14.5rem; }
.ui-recurrence__hint { margin-block-start: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); }
/* The answer to the fields: apart from them by its own room and a line. */
.ui-recurrence__dates { margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
/* While something is missing it keeps its room: nothing moves under the hand that fills it in. */
.ui-recurrence__open { min-height: calc(var(--_lines) * 1.5em + var(--ui-space-6)); color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 39.99rem) {
  .ui-recurrence { gap: var(--ui-space-4); }
}
/* A phone: as wide as the lists under it (MonthDays). */
@media (max-width: 30rem) {
  .ui-recurrence__every { grid-template-columns: 4rem minmax(0, 1fr); }
}
/* A phone with large letters: "months" would be cut beside its number. */
@media (max-width: 18rem) {
  .ui-recurrence__every { grid-template-columns: minmax(0, 1fr); }
}
</style>
