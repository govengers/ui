<script setup lang="ts">
// What RangePicker opens, in a Popover or on a phone in a Sheet: the quick choices with their days, two
// fields to type into, the calendar, and what the range is compared with.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Calendar from '../../Calendar/Calendar.vue'
import type { Month } from '../../Calendar/calendar'
import DateField from '../../DateField/DateField.vue'
import { dateOf, dayOf, firstWeekday, formatBetween, formatDay, formatDays, plus, startOf, type Day, type Days, type Weekday } from '../../dates'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import { fold, moveActive } from '../../listbox'
import { useNow } from '../../now'
import RadioGroup from '../../RadioGroup/RadioGroup.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import TimeField from '../../TimeField/TimeField.vue'
import { anyTime, calendarRange, clipRange, comparedRange, inOrder, instantOf, isAnyTime, isSkipped, labelOf, rangeToDays, relativeRange, sameRange, type Comparison, type RangePreset, type TimeRange } from './range'

const props = defineProps<{
  modelValue: TimeRange
  comparison: Comparison | undefined
  presets: readonly RangePreset[]
  minutes: boolean
  required: boolean
  months: 1 | 2
  min: Day | undefined
  max: Day | undefined
  firstDay: Weekday | undefined
  /** In a Sheet on a phone: one column, and the comparison in one line. */
  phone?: boolean | undefined
}>()
const emit = defineEmits<{
  /** `done`: nothing is left to choose, the panel may close. */
  choose: [range: TimeRange, done: boolean]
  'update:comparison': [comparison: Comparison]
}>()

const { t, locale } = useI18n()
const now = useNow()
const today = computed(() => dayOf(now.value))
const first = computed(() => props.firstDay ?? firstWeekday(locale.value))
const list = ref<HTMLElement | null>(null)
const box = ref<HTMLElement | null>(null)
const calendar = ref<InstanceType<typeof Calendar> | null>(null)
/** The first day was pressed, the last one is still to come: nothing is chosen until then. */
const begun = ref<Day>()
/** The one end of a report that was typed, while the other one is missing. */
const half = ref<Partial<Days>>()
/** What is there of a range that is not chosen yet. */
const part = computed(() => (begun.value ? { from: begun.value } : half.value))
/** While somebody types, the calendar shows the day it would be: the proof that "1.3." was read as they meant it. */
const typing = ref<Partial<Days>>({})
/** The end that fell out because the other one was set beyond it: Enter asks for it. */
const dropped = ref<'from' | 'to'>()
/** Neither half a range nor a day that is being typed. */
const holds = computed(() => !part.value && !typing.value.from && !typing.value.to)

// ---- quick choices ----
const short = { day: 'numeric', month: 'short' } as const
/** Which days a name means today: nobody has to guess whether "last 7 days" has today in it. */
function daysOf(range: TimeRange): string {
  const { from, to } = rangeToDays(range, now.value)
  if (!from || !to) return ''
  if (from === to) return formatDay(from, locale.value, short)
  if (from === startOf(from, 'year') && to.slice(5) === '12-31') return from.slice(0, 4)
  return formatBetween({ from, to }, locale.value, short)
}
const choices = computed(() => [...(props.required ? [] : [{ key: 'any', label: t('ui.anyTime'), range: anyTime }]), ...props.presets.map((preset) => {
  if (typeof preset !== 'string') return preset
  const range = preset.startsWith('-') ? relativeRange(preset) : calendarRange(preset as Exclude<typeof preset, `-${string}`>, today.value, first.value)
  return { key: preset, label: labelOf(range, t, locale.value), range }
})].flatMap((choice) => {
  // What may not be is not offered, and of a month only what may be.
  const range = clipRange(choice.range, props.min, props.max)
  return range ? [{ ...choice, range, days: choice.range.calendar ? daysOf(range) : '', current: holds.value && [range, choice.range].some((each) => sameRange(each, props.modelValue)) }] : []
}))
/** The one tab stop of the list: where the arrow keys went, else the choice that holds. Not where the focus is: a
 *  panel that opens gives it to its first control, and Enter there would throw the range away. */
const stood = ref<number>()
const stop = computed(() => stood.value ?? Math.max(0, choices.value.findIndex(({ current }) => current)))

function onKeydown(event: KeyboardEvent): void {
  const options = [...list.value!.querySelectorAll<HTMLElement>('[role="option"]')]
  const next = moveActive(options.indexOf(event.target as HTMLElement), options.length, event.key)
  if (next === undefined) return
  event.preventDefault()
  stood.value = next
  options[next]?.focus()
}

// ---- typed, or pressed in the calendar ----
const days = computed(() => rangeToDays(props.modelValue, now.value))
const clock = (value: TimeRange['from']): string | null => {
  if (value === '' || (typeof value === 'string' && value.length === 10)) return null
  const at = instantOf(value, now.value)
  return at.getHours() + at.getMinutes() === 0 ? null : `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
}
const moves = computed(() => typeof props.modelValue.from !== 'string')
const form = computed(() => ({
  from: (part.value ?? days.value).from ?? null,
  // "The last hour" goes on: its end stays empty where times can be set, and says "now".
  to: (part.value ? part.value.to : props.minutes && props.modelValue.to === '' ? undefined : days.value.to) ?? null,
  // Other days keep the times of a range that stands still; "the last hour" gives way to whole days.
  fromTime: part.value && moves.value ? null : clock(props.modelValue.from),
  toTime: part.value && moves.value ? null : clock(props.modelValue.to),
}))
/** It has a beginning and goes on: its end is now, and has no time to fill in. */
const open = computed(() => props.minutes && !part.value && props.modelValue.from !== '' && props.modelValue.to === '')
/** Whose clock it is. */
const zone = computed(() => new Intl.DateTimeFormat(locale.value, { timeZoneName: 'longGeneric' }).formatToParts(now.value).find(({ type }) => type === 'timeZoneName')?.value)
watch(() => props.modelValue, () => (begun.value = half.value = undefined))
function understood(side: 'from' | 'to', day: Day | null): void {
  typing.value = day ? { [side]: day } : {}
  if (day) month.value = monthsOf({ [side]: day })
}
const drawn = computed(() => {
  const { from, to } = { ...half.value ?? days.value, ...typing.value }
  return from && to && from > to ? typing.value : { ...(from ? { from } : {}), ...(to ? { to } : {}) }
})

const at = (day: Day, time: string | null): string => {
  const date = dateOf(day)
  date.setHours(...(time ?? '00:00').split(':').map(Number) as [number, number], 0, 0)
  return date.toISOString()
}
/** What cannot be taken stays in its field and says why; the range stays as it is. */
function take(side: 'from' | 'to', day: Day | null): void {
  const field = box.value?.querySelector<HTMLInputElement>(`[name="${side}"]`)
  if (field && !goesOn(field) && (day || field.validity.valid)) put({ [side]: day })
}
/** "now" as the end is no day, but the moment that goes on. The field itself would read today. */
const goesOn = (field: HTMLInputElement): boolean => props.minutes && field.name === 'to' && [t('ui.now'), 'now'].some((word) => fold(word) === fold(field.value.trim()))
function goOn(event: Event): void {
  if (goesOn(event.target as HTMLInputElement) && !open.value) put({ to: null, toTime: null })
}
const skipped = (day: Day | null) => (time: string): string | undefined => (day && isSkipped(day, time) ? t('ui.timeSkipped') : undefined)
function put(change: Partial<typeof form.value>, done = false): void {
  const next = { ...form.value, ...change }
  // A first day after the last one: the last one is of the range before, and is typed next. The same the other way round.
  if (dropped.value && change[dropped.value]) dropped.value = undefined
  if (next.from && next.to && next.from > next.to) next[dropped.value = change.from ? 'to' : 'from'] = null
  // On one day the end comes after the beginning: the time that was set stays, the other end is open to the edge of the day.
  if (next.from && next.from === next.to && next.fromTime && next.toTime && next.fromTime >= next.toTime) next[change.toTime ? 'fromTime' : 'toTime'] = null
  const { from, to, fromTime, toTime } = next
  // A report has both ends: the one that is there waits for the other.
  if (props.required && !(from && (to || props.minutes))) {
    begun.value = undefined
    half.value = from || to ? { ...(from ? { from } : {}), ...(to ? { to } : {}) } : undefined
    return
  }
  // Without times two days; with one a moment each, and a last day without a time ends at midnight.
  const timed = Boolean((from && fromTime) || (to && toTime))
  const range = inOrder({
    from: from === null ? '' : timed ? at(from, fromTime) : from,
    to: to === null ? '' : timed ? (toTime ? at(to, toTime) : at(plus(to, { days: 1 }), null)) : to,
  })
  begun.value = half.value = undefined
  if (sameRange(range, props.modelValue)) return
  emit('choose', range, done)
}
/** Enter in a field has taken what stands there: it goes to the next one, and after the last one the range is done. */
async function finish(event: KeyboardEvent): Promise<void> {
  // The button gets the focus back while the key is still down: it would press it.
  event.preventDefault()
  const field = event.target as HTMLInputElement
  const box = event.currentTarget as HTMLElement
  await nextTick()
  if (!field.validity.valid) return
  const fields = [...box.querySelectorAll<HTMLInputElement>('input:enabled')]
  // After the last one: the end that is missing, else it is done.
  const missing = dropped.value ?? (half.value && (half.value.from ? 'to' : 'from'))
  const next = fields[fields.indexOf(field) + 1] ?? fields.find(({ name }) => name === missing)
  dropped.value = undefined
  if (next) next.focus()
  else emit('choose', props.modelValue, true)
}
function press(range: Days): void {
  dropped.value = undefined
  if (sameRange({ ...range }, props.modelValue)) emit('choose', props.modelValue, !props.minutes)
  else put({ ...range }, !props.minutes)
}

/** The month at the right holds the end of the range; for what lies ahead, or while the end is missing, the one at the left its beginning. */
function monthsOf({ from, to }: Partial<Days>): Month {
  const ahead = Boolean(props.min && props.min >= startOf(today.value, 'month')) || Boolean(from && !to)
  const day = (ahead ? from ?? to : to ?? from) ?? today.value
  return plus(startOf(day, 'month'), { months: ahead || props.months === 1 ? 0 : -1 }).slice(0, 7)
}
const month = ref(monthsOf(days.value))
watch(days, (next, before) => {
  if (next.from !== before.from || next.to !== before.to) month.value = monthsOf(next)
})

// ---- comparison ----
const comparisons = computed(() => (['none', 'previous', 'year'] as const).map((value) => {
  const range = comparedRange(props.modelValue, value)
  return { value, label: t(`ui.compare${value === 'none' ? 'None' : value === 'previous' ? 'Previous' : 'Year'}`), disabled: value !== 'none' && !range, ...(range ? { description: formatDays(rangeToDays(range) as Days, locale.value) } : {}) }
}))

const compared = computed(() => comparisons.value.find(({ value }) => value === props.comparison)?.description)

/** The fields are new when the panel opens again: a text that could not be taken does not wait in there. */
const round = ref(0)
defineExpose({
  /** The panel opens: what was begun and not finished the last time is over. */
  reset: () => {
    begun.value = half.value = dropped.value = undefined
    typing.value = {}
    calendar.value?.cancel()
    round.value++
    month.value = monthsOf(days.value)
  },
  /** Where a keyboard begins: the choice that holds. */
  focus: () => {
    stood.value = undefined
    void nextTick(() => list.value?.querySelector<HTMLElement>('[tabindex="0"]')?.focus())
  },
})
</script>

<template>
  <div ref="box" class="ui-range-panel" :data-minutes="minutes ? months : undefined">
    <div ref="list" class="ui-range-panel__choices" role="listbox" :aria-label="t('ui.quickChoices')" @keydown="onKeydown">
      <button
        v-for="(choice, index) in choices"
        :key="choice.key"
        type="button"
        role="option"
        class="ui-range-panel__choice"
        :aria-selected="choice.current"
        :tabindex="index === stop ? 0 : -1"
        :autofocus="index === stop"
        :data-range="choice.key"
        @click="emit('choose', choice.range, true)"
      >
        <span>{{ choice.label }}</span>
        <span v-if="choice.days" class="ui-range-panel__days">{{ choice.days }}</span>
        <Icon v-else-if="choice.current" name="check" size="sm" />
      </button>
    </div>
    <div v-if="comparison !== undefined" class="ui-range-panel__comparison">
      <Field v-if="phone" :label="t('ui.compareWith')" :hint="compared" group><SegmentedControl :model-value="comparison" :options="comparisons" block @update:model-value="emit('update:comparison', $event)" /></Field>
      <Field v-else :label="t('ui.compareWith')" group><RadioGroup :model-value="comparison" :options="comparisons" @update:model-value="emit('update:comparison', $event as Comparison)" /></Field>
    </div>
    <div class="ui-range-panel__when">
      <div :key="round" class="ui-range-panel__fields" @blur.capture="goOn" @keydown.enter.capture="goOn" @keydown.enter="finish">
        <Field :label="t('ui.from')"><DateField :model-value="form.from" name="from" :calendar="false" :min="min" :max="max" :before="form.to ?? (min ? undefined : today)" :placeholder="half?.to ? t('ui.firstDay') : undefined" @understood="understood('from', $event)" @update:model-value="take('from', $event)" /></Field>
        <Field v-if="minutes" :label="t('ui.fromClock')" hide-label class="ui-range-panel__clock"><TimeField :model-value="form.fromTime" name="fromTime" :disabled="!form.from" :blocked="skipped(form.from)" @update:model-value="put({ fromTime: $event })" /></Field>
        <Field :label="t('ui.to')" :data-wide="open || undefined"><DateField :model-value="form.to" name="to" :calendar="false" :min="min" :max="max" :placeholder="part?.from ? t('ui.lastDay') : open ? t('ui.now') : undefined" :after="form.from ?? undefined" @understood="understood('to', $event)" @update:model-value="take('to', $event)" /></Field>
        <Field v-if="minutes && !open" :label="t('ui.toClock')" hide-label class="ui-range-panel__clock"><TimeField :model-value="form.toTime" name="toTime" :disabled="!form.to" :after="form.from === form.to ? form.fromTime : undefined" :blocked="skipped(form.to)" @update:model-value="put({ toTime: $event })" /></Field>
        <p v-if="minutes" class="ui-range-panel__zone">{{ zone }}</p>
      </div>
      <Calendar ref="calendar" v-model:month="month" class="ui-range-panel__calendar" mode="range" :range="drawn" :months="months" :min="min" :max="max" :first-day="firstDay" :count="!minutes" @begin="begun = $event" @cancel="begun = undefined" @update:range="press" />
    </div>
  </div>
</template>

<style scoped>
.ui-range-panel { display: grid; grid-template-columns: minmax(14rem, auto) auto; grid-template-rows: auto 1fr; }
.ui-range-panel__choices { display: flex; flex-direction: column; grid-row: 1; padding: var(--ui-space-2); }
/* Alone in its column it takes the height it needs to be easy to hit. */
.ui-range-panel:not(:has(> .ui-range-panel__comparison)) > .ui-range-panel__choices { --_row: var(--ui-control-h); }
.ui-range-panel__choice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-4);
  min-height: var(--_row, var(--ui-control-h-sm));
  padding: 0 var(--ui-space-3);
  background: none;
  border: 0;
  border-radius: var(--ui-radius-sm);
  font-size: var(--ui-text-sm);
  text-align: start;
  white-space: nowrap;
}
.ui-range-panel__choice[aria-selected="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
@media (hover: hover) {
  .ui-range-panel__choice:hover:not([aria-selected="true"]) { background: var(--ui-surface-2); }
}
.ui-range-panel__choice:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.ui-range-panel__days { color: var(--ui-muted); font-size: var(--ui-text-xs); }
[aria-selected="true"] > .ui-range-panel__days { color: inherit; }

.ui-range-panel__when { display: flex; flex-direction: column; grid-row: 1 / -1; grid-column: 2; gap: var(--ui-space-4); padding: var(--ui-space-4); border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
/* The fields end where the calendar ends; it decides the width. */
.ui-range-panel__fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-3); width: 0; min-width: 100%; }
.ui-range-panel[data-minutes] .ui-range-panel__fields { grid-template-columns: minmax(0, 1fr) 7rem; }
.ui-range-panel[data-minutes="2"] .ui-range-panel__fields { grid-template-columns: repeat(2, minmax(0, 1fr) 7rem); }
.ui-range-panel__zone { grid-column: 1 / -1; color: var(--ui-muted); font-size: var(--ui-text-xs); }
/* "Until now" has no time to fill in. */
.ui-range-panel__fields > [data-wide] { grid-column: span 2; }
/* The label of a time is for screen readers; the field stands on the line of its day. */
.ui-range-panel__clock { align-self: end; }
/* Another question than the list above it. */
.ui-range-panel__comparison { grid-row: 2; grid-column: 1; margin-inline: var(--ui-space-5) var(--ui-space-4); padding-block: var(--ui-space-3) var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }

/* In a Sheet: one column, the choices in two, the calendar from edge to edge. */
@media (max-width: 48rem) {
  .ui-range-panel { display: flex; flex-direction: column; gap: var(--ui-space-4); }
  .ui-range-panel__choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-1); padding: 0; }
  /* Its days under the name: the panel closes with the choice, and nobody could look them up. */
  .ui-range-panel__choice { flex-wrap: wrap; align-content: center; row-gap: 0; min-height: 3.25rem; }
  .ui-range-panel__days { flex-basis: 100%; }
  .ui-range-panel__when { padding: 0; border: 0; }
  .ui-range-panel__calendar { width: 100%; }
  .ui-range-panel__comparison { margin: 0; padding: 0; border: 0; }
}
@media (forced-colors: active) {
  .ui-range-panel__choice[aria-selected="true"] { background: Highlight; color: HighlightText; forced-color-adjust: none; }
}
</style>
