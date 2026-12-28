<script setup lang="ts">
// RecurrenceField: when something comes back. A few fields that read as a sentence down their labels, the
// sentence they make, and the next dates, so that nobody saves a rule that means something else. The value
// is a rule of recurrence.ts.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '../../DateField/DateField.vue'
import { dayOf, plus, type Weekday } from '../../dates'
import Field from '../../Field/Field.vue'
import { useNow } from '../../now'
import NumberField from '../../NumberField/NumberField.vue'
import Select from '../../Select/Select.vue'
import MonthDays from './MonthDays.vue'
import { isWeekdays, ruleFor, type Recurrence, type RuleDay, type Unit } from './recurrence'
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
  disabled?: boolean | undefined
}>(), { units: () => ['day', 'week', 'month', 'year'], times: true, next: 3 })
const emit = defineEmits<{ 'update:modelValue': [rule: Recurrence] }>()

const { t, locale } = useI18n()
const now = useNow()
const today = computed(() => dayOf(now.value))
const rule = computed(() => props.modelValue)
const interval = computed(() => rule.value.interval ?? 1)

/** A new rule, without what it does not say. */
function put(change: Partial<Recurrence>): void {
  const next = { ...rule.value, ...change }
  if ((next.interval ?? 1) <= 1) delete next.interval
  // Every second week: of which week it counts has to be known. The same for "12 times".
  if (!next.from && (next.interval || next.count)) next.from = today.value
  else if (!props.span && !next.interval && !next.count) delete next.from
  emit('update:modelValue', Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as unknown as Recurrence)
}

// ---- every so many of what ----
const weekdays = 'weekday'
const unit = computed(() => (interval.value === 1 && isWeekdays(rule.value) ? weekdays : rule.value.every))
const names = { day: 'ui.ruleDays', week: 'ui.ruleWeeks', month: 'ui.ruleMonths', year: 'ui.ruleYears' } as const
const choices = computed(() => props.units.flatMap((each) => [
  ...(each === 'week' ? [{ value: weekdays, label: t('ui.ruleWeekdays') }] : []),
  { value: each as string, label: t(names[each], interval.value) },
]))
/** What was set for a rhythm before: who looks at "month" and goes back to "week" finds the days again. */
const before = ref<Partial<Record<Unit, Partial<Recurrence>>>>({})
function choose(value: string | number | null): void {
  before.value[rule.value.every] = { days: rule.value.days, month: rule.value.month }
  if (value === weekdays) return put({ every: 'week', days: [1, 2, 3, 4, 5], month: undefined, interval: undefined })
  const every = value as Unit
  const { days, month } = ruleFor(every, rule.value.from ?? today.value, [])
  const known = before.value[every]
  // From "weekday" to "week": five days ticked would lead straight back.
  put({ every, days, month, ...(known && !(every === 'week' && isWeekdays({ every, days: known.days ?? [] })) ? known : {}) })
}

// ---- days ----
const short = computed(() => rule.value.every === 'month' && rule.value.days.some((day) => day === 29 || day === 30))

// ---- from when, until when ----
/** Twelve to begin with: a year of months. */
const often = computed(() => rule.value.count ?? 12)
const ends = computed(() => (rule.value.until ? 'day' : rule.value.count !== undefined ? 'count' : 'never'))
const endings = computed(() => [{ value: 'never', label: t('ui.never') }, { value: 'day', label: t('ui.ruleEndsDay') }, { value: 'count', label: t('ui.ruleEndsCount') }])
function end(value: string | number | null): void {
  put({ until: value === 'day' ? plus(rule.value.from ?? today.value, { years: 1 }) : undefined, count: value === 'count' ? often.value : undefined })
}
</script>

<template>
  <div class="ui-recurrence">
    <Field :label="t('ui.ruleEvery')" group row>
      <div class="ui-recurrence__every">
        <NumberField :model-value="interval" name="interval" :aria-label="t('ui.ruleInterval')" :min="1" :max="99" :buttons="false" align="start" block :disabled="disabled" @update:model-value="$event && put({ interval: $event })" />
        <Select :model-value="unit" :options="choices" name="every" :aria-label="t('ui.ruleUnit')" :disabled="disabled" @update:model-value="choose" />
      </div>
    </Field>
    <Field v-if="rule.every === 'week'" :label="t('ui.ruleOn')" group row :error="rule.days.length === 0 ? t('ui.ruleNoDay') : undefined">
      <WeekdayToggles :model-value="(rule.days as number[])" name="days" :first-day="firstDay" :disabled="disabled" @update:model-value="put({ days: $event })" />
    </Field>
    <Field v-else-if="rule.every !== 'day'" :label="t('ui.ruleOn')" group row>
      <MonthDays :model-value="rule.days" :month="rule.every === 'year' ? rule.month ?? 1 : undefined" :disabled="disabled" @update:model-value="put({ days: $event as RuleDay[] })" @update:month="put({ month: $event })" />
      <p v-if="short" class="ui-recurrence__hint" role="status">{{ t('ui.ruleShort') }}</p>
    </Field>
    <Field v-if="times" :label="t('ui.ruleTimesAt')" group row>
      <RuleTimes :model-value="rule.times" :disabled="disabled" @update:model-value="put({ times: $event })" />
    </Field>
    <Field v-if="span || rule.from" :label="t(interval > 1 && !span ? 'ui.ruleCountsFrom' : 'ui.ruleStarts')" row :required="interval > 1 || rule.count !== undefined">
      <DateField :model-value="rule.from ?? null" name="from" class="ui-recurrence__day" :disabled="disabled" @update:model-value="put({ from: $event ?? undefined })" />
    </Field>
    <Field v-if="span" :label="t('ui.ruleEnds')" group row>
      <div class="ui-recurrence__end">
        <Select :model-value="ends" :options="endings" name="ends" :aria-label="t('ui.ruleEnds')" :disabled="disabled" @update:model-value="end" />
        <DateField v-if="ends === 'day'" :model-value="rule.until ?? null" name="until" class="ui-recurrence__day" :aria-label="t('ui.ruleLastOne')" :min="rule.from ?? today" :after="rule.from ?? today" :disabled="disabled" @update:model-value="put({ until: $event ?? undefined })" />
        <NumberField v-else-if="ends === 'count'" :model-value="rule.count ?? null" name="count" :aria-label="t('ui.ruleHowOften')" :min="1" :max="999" :unit="t('ui.ruleTimesUnit')" :disabled="disabled" @update:model-value="$event && put({ count: $event })" />
      </div>
    </Field>
    <RuleDates class="ui-recurrence__dates" :rule="rule" :count="next" :off="off" />
  </div>
</template>

<style scoped>
/* The labels stand in one column and are read down with what is beside them: every, on, at. On a phone each
   stands above its fields, which need the width. */
.ui-recurrence { --ui-field-label: 4.5rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); max-width: 32rem; }
.ui-recurrence__every { display: grid; grid-template-columns: 4rem minmax(0, 17rem); gap: var(--ui-space-2); }
.ui-recurrence__day { width: 100%; max-width: 12rem; }
.ui-recurrence__end { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.ui-recurrence__end > :first-child { flex: 0 1 14.5rem; }
.ui-recurrence__hint { margin-block-start: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); }
/* The answer to the fields: apart from them by its own room and a line. */
.ui-recurrence__dates { margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-recurrence__dates:empty { display: none; }
@media (max-width: 39.99rem) {
  .ui-recurrence { gap: var(--ui-space-4); }
}
</style>
