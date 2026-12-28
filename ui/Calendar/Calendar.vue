<script setup lang="ts">
// Calendar: one or two months to choose a day or a range from, by the grid pattern of the ARIA
// authoring guide. Days are texts (ui/dates.ts). DateField and RangePicker put it into a panel.
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { dayOf, daysBetween, firstWeekday, formatBetween, formatDay, formatDays, isDay, plus, startOf, type Day, type Days, type Weekday } from '../dates'
import { useNow } from '../now'
import { monthOfDay, moveDay, plusMonths, reach, type DayMark, type Month } from './calendar'
import CalendarMark from './CalendarMark.vue'
import CalendarMonth, { type DayState } from './CalendarMonth.vue'
import CalendarYears from './CalendarYears.vue'

const props = withDefaults(defineProps<{
  /** The chosen day, `yyyy-MM-dd`. */
  modelValue?: Day | null | undefined
  /** `range` asks for two days: the first press is one end, the second the other. */
  mode?: 'day' | 'range' | undefined
  /** The chosen range with `mode="range"`; both days are in it. An end that is missing is open. */
  range?: Partial<Days> | null | undefined
  /** The first month on the screen, `yyyy-MM`. */
  month?: Month | undefined
  /** How many months stand beside each other; in a narrow place under each other. */
  months?: 1 | 2 | undefined
  min?: Day | undefined
  max?: Day | undefined
  /** Why a day cannot be chosen: "November is closed". Such a day stays visible and says so. */
  blocked?: ((day: Day) => string | undefined) | undefined
  /** What is special about a day: a dot, and the words for the day under the pointer or the keys. */
  marks?: ((day: Day) => DayMark | undefined) | undefined
  weekNumbers?: boolean | undefined
  /** `false`: does not say how many days a range has, for one that is measured in hours. */
  count?: boolean | undefined
  /** 1 is Monday; without it the region decides. */
  firstDay?: Weekday | undefined
  /** The country, where the language of the page does not say it: `de` in an English application. */
  region?: string | undefined
  /** The accessible name. */
  label?: string | undefined
}>(), { modelValue: null, mode: 'day', months: 1, count: true })

const emit = defineEmits<{
  'update:modelValue': [day: Day]
  'update:range': [range: Days]
  'update:month': [month: Month]
  /** The first end of a range was pressed; the second follows. */
  begin: [day: Day]
  /** It was taken back: nothing is chosen anew. */
  cancel: []
}>()

const { t, locale } = useI18n()
const region = computed(() => props.region ?? locale.value)
const id = useId()
const root = ref<HTMLElement | null>(null)
const now = useNow()
const today = computed(() => dayOf(now.value))
const first = computed(() => props.firstDay ?? firstWeekday(region.value))

const low = computed(() => props.min || reach.from)
const high = computed(() => props.max || reach.to)
const inLimits = (day: Day): Day => (day < low.value ? low.value : day > high.value ? high.value : day)
/** The chosen day, else today; where that is closed the next day that is not, within a year. */
function start(): Day {
  const chosen = props.mode === 'range' ? props.range?.from ?? props.range?.to : props.modelValue
  const day = inLimits(chosen || today.value)
  if (chosen || props.blocked?.(day) === undefined) return day
  return Array.from({ length: 366 }, (_, index) => plus(day, { days: index })).find((each) => each <= high.value && isDay(each) && props.blocked!(each) === undefined) ?? day
}
/** The day the keyboard stands on. */
const active = ref(start())
/** Two months stand beside each other: the last one of all is the second. */
const onScreen = (month: Month): Month => [month, plusMonths(monthOfDay(reach.to), 1 - props.months)].sort()[0]!
const shown = ref(onScreen(props.month ?? monthOfDay(active.value)))
const visible = computed(() => Array.from({ length: props.months }, (_, index) => plusMonths(shown.value, index)))
/** The side the months come from after a press on an arrow; with the keys the eye follows the focus, and nothing moves. */
const turn = ref<'next' | 'back'>()
/** The one tab stop among the days: where the keyboard stands, else what is to be found on the screen of a range that
    began long ago, today, or the first day there is. */
const stop = computed(() => {
  const seen = (day: Day): boolean => visible.value.includes(monthOfDay(day))
  const first = inLimits(`${shown.value}-01`)
  return [active.value, props.mode === 'range' && props.range?.to, today.value === inLimits(today.value) && today.value].find((day) => day && seen(day)) || (seen(first) ? first : `${shown.value}-01`)
})

function show(wanted: Month, moves = false): void {
  const month = onScreen(wanted)
  if (month === shown.value) return
  turn.value = !moves ? undefined : month > shown.value ? 'next' : 'back'
  shown.value = month
  emit('update:month', month)
}
/** Brings a day on the screen with as little movement as possible. */
function reveal(day: Day): void {
  const month = monthOfDay(day)
  if (visible.value.includes(month)) return
  show(month < shown.value ? month : plusMonths(month, 1 - props.months))
}
function focusDay(day: Day): void {
  active.value = inLimits(day)
  reveal(active.value)
  void nextTick(() => root.value?.querySelector<HTMLElement>(`[data-day="${active.value}"]`)?.focus())
}

watch(() => props.month, (month) => month && show(month))
// A day that was typed, or chosen elsewhere, is on the screen at once.
watch(() => [props.modelValue, props.range?.from, props.range?.to, props.mode], () => {
  pending.value = undefined
  // Chosen in here: the keyboard stands where it was pressed.
  if (mine && props.range?.from === mine.from && props.range.to === mine.to) return
  mine = undefined
  heard.value = ''
  const day = start()
  if (day === active.value) return
  active.value = day
  if (props.month === undefined) reveal(day)
})

// ---- a range: one end, then the other ----
const pending = ref<Day>()
/** The range that was chosen in here last, and how it is told to those who do not see it. */
let mine: Days | undefined
const heard = ref('')
const pointed = ref<Day>()
const focused = ref(false)
/** The range as it is, or as it would be with the day under the pointer or the keys. */
const span = computed<Partial<Days>>(() => {
  if (props.mode !== 'range') return {}
  if (pending.value === undefined) return props.range ?? {}
  const [from, to] = [pending.value, pointed.value ?? (focused.value ? active.value : pending.value)].sort() as [Day, Day]
  return { from, to }
})

function reasonOf(day: Day): string | undefined {
  if (props.min && day < props.min) return t('ui.notBefore', { day: formatDay(props.min, region.value) })
  if (props.max && day > props.max) return t('ui.notAfter', { day: formatDay(props.max, region.value) })
  return props.blocked?.(day)
}
function stateOf(day: Day): DayState {
  const { from, to } = span.value
  const reason = reasonOf(day)
  const trial = pending.value !== undefined
  return {
    chosen: trial ? day === pending.value : ranged.value ? day === from || day === to : day === props.modelValue,
    trial,
    within: ranged.value && Boolean(from || to) && (!from || day >= from) && (!to || day <= to),
    from: day === from,
    to: day === to,
    today: day === today.value,
    reason,
    blocked: reason !== undefined && !(props.min && day < props.min) && !(props.max && day > props.max),
    mark: props.marks?.(day),
  }
}

const dayUnder = (event: Event): Day | undefined => (event.target as Element).closest<HTMLElement>('[data-day]')?.dataset['day']
function press(day: Day | undefined): void {
  if (!day) return
  active.value = day
  if (reasonOf(day) !== undefined) return void (told.value = day)
  if (props.mode === 'day') {
    reveal(day)
    emit('update:modelValue', day)
  } else if (pending.value === undefined || reasonOf(pending.value) !== undefined) {
    // Also where the first end was closed while the other one was looked for.
    pending.value = day
    emit('begin', day)
  } else {
    const [from, to] = [pending.value, day].sort() as [Day, Day]
    pending.value = undefined
    mine = { from, to }
    heard.value = [formatDays(mine, locale.value), props.count && days(mine)].filter(Boolean).join(', ')
    emit('update:range', mine)
  }
}
/** Takes back the first end of a range. */
function cancel(): void {
  if (pending.value === undefined) return
  pending.value = undefined
  emit('cancel')
}
/** The first Escape takes back the first end, wherever in the calendar the keyboard is; the next one closes the panel. */
function onEscape(event: KeyboardEvent): void {
  if (pending.value === undefined) return
  event.preventDefault()
  event.stopPropagation()
  cancel()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || !(event.target as Element).closest('[data-day]')) return
  const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl'
  const day = event.key === 't' ? today.value : moveDay(active.value, event, first.value, rtl)
  if (!day) return
  event.preventDefault()
  if (!isDay(day)) return
  // The pointer lies where it was left: from here on the keys show where the range would end.
  pointed.value = undefined
  focusDay(day)
}

// ---- the line under the days: what the day under the pointer or the keys is about, or how long the range
// is. For the eye: a screen reader has the same words in the name of the day ----
const told = ref<Day>()
const ranged = computed(() => props.mode === 'range')
const speaks = computed(() => ranged.value || Boolean(props.min || props.max || props.blocked || props.marks))
const ask = computed(() => (pending.value ? t('ui.chooseLastDay', { day: formatDay(pending.value, locale.value, { day: 'numeric', month: 'long' }) }) : ''))
const line = computed((): { text: string; mark?: DayMark | undefined } => {
  const day = pointed.value ?? (focused.value ? active.value : undefined) ?? told.value ?? (ranged.value ? undefined : props.modelValue)
  const mark = day ? props.marks?.(day) : undefined
  const about = [mark?.label, day && reasonOf(day)].filter(Boolean).join('. ')
  return about ? { text: about, mark } : ranged.value && length.value ? { text: length.value } : legend.value ? { text: legend.value.label, mark: legend.value } : { text: limits.value }
})
/** At rest: what the dots mean, where all of them mean the same. A finger points at nothing before it chooses. */
const legend = computed(() => {
  if (!props.marks) return undefined
  const [from, to] = [`${shown.value}-01`, `${plusMonths(shown.value, props.months)}-01`]
  const seen = Array.from({ length: daysBetween(from, to) }, (_, index) => plus(from, { days: index })).flatMap((day) => (reasonOf(day) === undefined ? props.marks!(day) ?? [] : []))
  return seen.every(({ label }) => label === seen[0]?.label) ? seen[0] : undefined
})
const days = ({ from, to }: Days): string => new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(daysBetween(from, to) + 1)
/** "12 days": what everybody counts who asks for leave. While the second end is missing, what to do, or which days it would be. */
const length = computed(() => {
  const { from, to } = span.value
  if (pending.value && from === to) return ask.value
  if (!from || !to) return ''
  const which = pending.value ? formatBetween({ from, to }, locale.value, { day: 'numeric', month: 'short' }) : ''
  return [which, props.count && days({ from, to })].filter(Boolean).join(', ')
})
/** Else: from when, or until when. */
const limits = computed(() => (props.min ? t('ui.notBefore', { day: formatDay(props.min, region.value) }) : props.max ? t('ui.notAfter', { day: formatDay(props.max, region.value) }) : ''))

function onPoint(event: PointerEvent): void {
  if (event.pointerType === 'touch') return
  const day = pointed.value = dayUnder(event)
  // While the last day is looked for the keyboard goes along with the pointer: Enter means the range that is shown.
  if (day && pending.value !== undefined && focused.value && day !== active.value) (event.target as Element).closest<HTMLElement>('[data-day]')!.focus({ preventScroll: true })
}
function onFocus(event: FocusEvent): void {
  const day = dayUnder(event)
  focused.value = day !== undefined
  told.value = undefined
  if (day) active.value = day
}

// ---- months and years, for a day that is far away ----
/** Which of the months is being changed. */
const zoomed = ref<number>()
async function zoom(index: number): Promise<void> {
  zoomed.value = index
  await nextTick()
  root.value?.querySelector<HTMLElement>('.ui-calendar__years [tabindex="0"]')?.focus()
}
function choose(month?: Month): void {
  const index = zoomed.value ?? 0
  zoomed.value = undefined
  if (month) {
    show(plusMonths(month, -index))
    if (monthOfDay(active.value) !== month) active.value = inLimits(`${month}-01`)
  }
  // With Escape the month stays that was looked at, and not the one of the chosen day.
  focusDay(stop.value)
}

/** The button goes with the month it brings, so the keyboard goes to the day. */
function goToday(): void {
  show(plusMonths(monthOfDay(today.value), 1 - props.months), true)
  focusDay(today.value)
}

const title = (month: Month): string => formatDay(`${month}-01`, locale.value, { month: 'long', year: 'numeric' })
const before = computed(() => startOf(low.value, 'month') < `${shown.value}-01`)
const after = computed(() => startOf(high.value, 'month') > `${visible.value.at(-1)!}-01`)
const away = computed(() => !visible.value.includes(monthOfDay(today.value)) && inLimits(today.value) === today.value)

defineExpose({
  /** Puts the focus on the chosen day, else on today, whatever month was looked at last. With `month` it stays there. */
  focus: () => {
    zoomed.value = undefined
    focusDay(props.month === undefined ? start() : stop.value)
  },
  cancel,
  /** Shows a month, `yyyy-MM`. */
  show: (month: Month) => show(month),
})
</script>

<template>
  <div ref="root" class="ui-calendar" role="group" :data-numbers="weekNumbers || undefined" :aria-label="label ?? t('ui.calendar')" @keydown.esc="onEscape">
    <CalendarYears v-if="zoomed !== undefined" :month="visible[zoomed]!" :today="today" :min="min" :max="max" :wide="months > 1" @choose="choose" @close="choose()" />
    <div class="ui-calendar__days" :inert="zoomed !== undefined || undefined">
      <div class="ui-calendar__nav">
        <Button v-if="away" size="sm" variant="ghost" @click="goToday">{{ t('ui.today') }}</Button>
        <Button size="sm" variant="ghost" :label="t('ui.previousMonth')" :disabled="!before" @click="show(plusMonths(shown, -1), true)"><template #icon><Icon name="chevron-left" class="ui-calendar__arrow" /></template></Button>
        <Button size="sm" variant="ghost" :label="t('ui.nextMonth')" :disabled="!after" @click="show(plusMonths(shown, 1), true)"><template #icon><Icon name="chevron-right" class="ui-calendar__arrow" /></template></Button>
      </div>
      <div class="ui-calendar__months" @click="press(dayUnder($event))" @keydown="onKeydown" @pointermove="onPoint" @pointerleave="pointed = undefined" @focusin="onFocus" @focusout="focused = false">
        <div v-for="(month, index) in visible" :key="index" class="ui-calendar__month">
          <div class="ui-calendar__title" aria-live="polite">
            <button :id="`${id}-${index}`" type="button" class="ui-calendar__zoom" @click="zoom(index)">{{ title(month) }}<Icon name="chevron-down" size="sm" /></button>
          </div>
          <CalendarMonth :key="month" class="ui-turn" :data-turn="turn" :month="month" :first="first" :week-numbers="weekNumbers" :around="months === 1" :active="stop" :several="mode === 'range'" :state="stateOf" :labelledby="`${id}-${index}`" />
        </div>
      </div>
    </div>
    <p v-if="speaks" class="ui-calendar__line" aria-hidden="true"><template v-if="zoomed === undefined"><CalendarMark v-if="line.mark" :tone="line.mark.tone" />{{ line.text }}</template></p>
    <p v-if="mode === 'range'" class="ui-visually-hidden" role="status">{{ ask || heard }}</p>
  </div>
</template>

<style scoped>
/* A day is as high as a control: denser in a compact application, 44px under a finger. */
.ui-calendar { --_cell: var(--ui-control-h); --_closed: color-mix(in srgb, var(--ui-placeholder) 78%, transparent); position: relative; width: fit-content; max-width: 100%; }
.ui-calendar__days { position: relative; }
/* Under the months of a year: it keeps the room. */
.ui-calendar__days[inert] { visibility: hidden; }
.ui-calendar__nav { position: absolute; inset-block-start: 0; inset-inline-end: 0; z-index: 1; display: flex; }
[dir="rtl"] .ui-calendar__arrow { scale: -1 1; }
/* The months slide in from their side; the room around them keeps the focus rings of the outer days. */
.ui-calendar__months { display: flex; flex-wrap: wrap; gap: var(--ui-space-4) var(--ui-space-6); margin-inline: calc(-1 * var(--ui-space-1)); padding-inline: var(--ui-space-1); overflow-x: clip; }
.ui-calendar__month { flex: 1 1 auto; width: calc(7 * var(--_cell) + var(--_numbers, 0px)); min-width: 0; }
.ui-calendar[data-numbers] { --_numbers: var(--ui-space-8); }
/* Seven days for a finger and the weeks, on a phone, in a card. */
@media (max-width: 30rem) {
  .ui-calendar[data-numbers] { --_numbers: var(--ui-space-5); }
}
.ui-calendar__title { display: flex; min-height: var(--ui-control-h-sm); }
.ui-calendar__zoom {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-1);
  padding: 0 var(--ui-space-2);
  background: none;
  border: 0;
  border-radius: var(--ui-radius-control);
  font-weight: var(--ui-weight-semibold);
}
.ui-calendar__zoom .ui-icon { color: var(--ui-muted); }
/* "September 2027", Today and two arrows for a finger: the smallest phones have no room for the sign. */
@media (max-width: 22rem) {
  .ui-calendar__zoom .ui-icon { display: none; }
}
/* A phone with large letters: the arrows have a line of their own. */
@media (max-width: 18rem) {
  .ui-calendar__nav { position: static; justify-content: end; }
}
@media (hover: hover) {
  .ui-calendar__zoom:hover { background: var(--ui-surface-2); }
}
/* There from the start, so nothing jumps when a day has something to say; the days decide its width. */
.ui-calendar__line > .ui-calendar__mark { margin-inline-end: var(--ui-space-2); vertical-align: middle; }
.ui-calendar__line { width: 0; min-width: 100%; min-height: 1lh; margin-block-start: var(--ui-space-2); padding-inline: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
