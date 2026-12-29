<script setup lang="ts">
// One month of Calendar: a table that is a grid, one button per day. What a day is, Calendar says.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDay, isDay, weekdayNames, weekNumber, type Day, type Weekday } from '../dates'
import { monthOfDay, weeksOf, type DayMark, type Month } from './calendar'
import CalendarMark from './CalendarMark.vue'

/** What Calendar knows about a day. */
export interface DayState {
  chosen: boolean
  /** Between the ends of a range, or on one of them. */
  within: boolean
  /** The range is not chosen yet: it is where it would go. */
  trial: boolean
  from: boolean
  to: boolean
  today: boolean
  /** Why it cannot be chosen. */
  reason: string | undefined
  /** The page refused it, not the limits of the calendar. */
  blocked: boolean
  mark: DayMark | undefined
}

const props = defineProps<{
  month: Month
  first: Weekday
  weekNumbers: boolean
  /** The days of the months beside it are there too. */
  around: boolean
  /** The day the keyboard stands on: the one tab stop of the calendar. */
  active: Day
  /** A range can be chosen in it. */
  several: boolean
  state: (day: Day) => DayState
  labelledby: string
}>()

const { t, locale } = useI18n()
const names = computed(() => weekdayNames(locale.value, 'long', props.first))
const heads = computed(() => weekdayNames(locale.value, 'short', props.first))
/** Days of another month where they are shown; after the 31.12.9999 comes none. */
const there = (day: Day | undefined): day is Day => isDay(day) && (props.around || monthOfDay(day) === props.month)
const weeks = computed(() => weeksOf(props.month, props.first).map((days) => ({
  key: days[0]!,
  number: days.some(there) ? weekNumber(days[(4 - props.first + 7) % 7]!) : '', // The Thursday names the week.
  days: days.map((day, column) => {
    if (!there(day)) return { day }
    const state = props.state(day)
    const joins = (neighbour: Day | undefined): boolean => there(neighbour) && props.state(neighbour).within
    return { day, shown: {
      ...state,
      outside: monthOfDay(day) !== props.month,
      number: Number(day.slice(8)),
      weekend: [6, 7].includes((props.first + column - 1) % 7 + 1),
      begins: state.within && (state.from || !joins(days[column - 1])),
      ends: state.within && (state.to || !joins(days[column + 1])),
      label: [formatDay(day, locale.value, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), props.several && !state.trial && (state.from ? t('ui.firstDay') : state.to && t('ui.lastDay')), state.mark?.label, state.reason].filter(Boolean).join(', '),
    } }
  }),
})))
</script>

<template>
  <table class="ui-calendar__grid" role="grid" :aria-labelledby="labelledby" :aria-multiselectable="several || undefined">
    <thead>
      <tr>
        <th v-if="weekNumbers" scope="col" class="ui-calendar__number" :aria-label="t('ui.week')">{{ t('ui.weekShort') }}</th>
        <th v-for="(name, index) in names" :key="name" scope="col" :aria-label="name">{{ heads[index] }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="week in weeks" :key="week.key">
        <th v-if="weekNumbers" scope="row" class="ui-calendar__number" :aria-label="`${t('ui.week')} ${week.number}`">{{ week.number }}</th>
        <template v-for="{ day, shown } in week.days" :key="day">
          <td v-if="!shown" />
          <td v-else role="gridcell" :aria-selected="shown.chosen || (shown.within && !shown.trial)" :data-within="shown.within || undefined" :data-trial="shown.trial || undefined" :data-begins="shown.begins || undefined" :data-ends="shown.ends || undefined">
            <button
              type="button"
              class="ui-calendar__day"
              :data-day="day"
              :data-chosen="shown.chosen || undefined"
              :data-aimed="(shown.trial && !shown.chosen && (shown.from || shown.to)) || undefined"
              :data-today="shown.today || undefined"
              :data-quiet="shown.outside || shown.weekend || undefined"
              :data-outside="shown.outside || undefined"
              :data-blocked="shown.blocked || undefined"
              :tabindex="day === active ? 0 : -1"
              :aria-label="shown.label"
              :aria-current="shown.today ? 'date' : undefined"
              :aria-disabled="shown.reason !== undefined || undefined"
            >
              {{ shown.number }}
              <CalendarMark v-if="shown.mark" class="ui-calendar__dot" :tone="shown.mark.tone" />
            </button>
          </td>
        </template>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
/* --_cell comes from Calendar. The rows stand apart, so a range over two weeks reads as two lines. */
.ui-calendar__grid { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0 var(--ui-border-width); }
.ui-calendar__grid :is(th, td) { padding: 0; text-align: center; }
.ui-calendar__grid th { height: var(--ui-space-8); color: var(--ui-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); overflow: clip; }
.ui-calendar__grid .ui-calendar__number { width: var(--_numbers); }
@media (max-width: 30rem) {
  .ui-calendar__grid .ui-calendar__number { text-align: start; }
}
.ui-calendar__grid td { height: var(--_cell); }

/* Of the colour of its ends, so that a look with two colours does not show both. */
.ui-calendar__grid td[data-within] { background: color-mix(in srgb, var(--ui-primary) 16%, transparent); }
/* Not chosen yet: paler, and its other end has a frame instead of a ground. */
.ui-calendar__grid td[data-within][data-trial] { background: color-mix(in srgb, var(--ui-primary) 9%, transparent); }
.ui-calendar__grid td[data-begins] { border-start-start-radius: var(--ui-radius-control); border-end-start-radius: var(--ui-radius-control); }
.ui-calendar__grid td[data-ends] { border-start-end-radius: var(--ui-radius-control); border-end-end-radius: var(--ui-radius-control); }

.ui-calendar__day {
  position: relative;
  display: block;
  width: 100%;
  height: var(--_cell);
  padding: 0;
  background: none;
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  line-height: 1;
}
.ui-calendar__day[data-quiet] { color: var(--ui-muted); }
td[data-within] .ui-calendar__day[data-quiet]:not([data-chosen], [aria-disabled]) { color: var(--ui-ink-2); }
.ui-calendar__day[data-outside] { font-size: var(--ui-text-xs); }
.ui-calendar__day[data-aimed][data-aimed] { border-color: var(--ui-primary); border-style: dashed; color: var(--ui-ink); }
.ui-calendar__day[data-today] { border-color: var(--ui-accent); font-weight: var(--ui-weight-semibold); }
/* Paler than the others and still to be read: somebody looks for the day before or after it. */
.ui-calendar__day[aria-disabled] { color: var(--_closed); cursor: not-allowed; }
.ui-calendar__day[data-blocked] { text-decoration: line-through; }
.ui-calendar__day[data-chosen] { background: var(--ui-primary); color: var(--ui-on-primary); font-weight: var(--ui-weight-semibold); }
/* Today and chosen: the ring moves inside the fill. */
.ui-calendar__day[data-chosen][data-today] { border-color: var(--ui-primary); box-shadow: inset 0 0 0 var(--ui-border-width) var(--ui-on-primary); }
@media (hover: hover) {
  .ui-calendar__day:hover:not([data-chosen], [aria-disabled]) { background: var(--ui-surface-3); color: var(--ui-ink); }
}
.ui-calendar__day:active:not([data-chosen], [aria-disabled]) { background: var(--ui-primary); color: var(--ui-on-primary); }
.ui-calendar__day:focus-visible { z-index: 1; outline-offset: 1px; }

.ui-calendar__dot { position: absolute; inset-block-end: 14%; inset-inline: 0; margin-inline: auto; }
.ui-calendar__day[aria-disabled] .ui-calendar__dot { background: var(--_closed); }
.ui-calendar__day[data-chosen] .ui-calendar__dot { background: var(--ui-on-primary); }
@media (forced-colors: active) {
  /* 42 boxes are no month: only today has one, a closed day is grey, a range is one frame around its days. */
  .ui-calendar__day { border-color: Canvas; }
  .ui-calendar__day[data-today] { border-color: CanvasText; }
  .ui-calendar__day[aria-disabled] { color: GrayText; }
  .ui-calendar__day[aria-disabled] .ui-calendar__dot { background: GrayText; }
  .ui-calendar__day[data-chosen] { background: Highlight; border-color: Highlight; color: HighlightText; forced-color-adjust: none; }
  .ui-calendar__grid td[data-within] { border-block: 2px solid Highlight; }
  .ui-calendar__day[data-aimed][data-aimed] { border-color: Highlight; }
}
/* Two months under each other: a week with none of its days is a hole between them. */
@media (max-width: 40rem) {
  .ui-calendar__grid tr:not(:has(> [role="gridcell"], > th[scope="col"])) { display: none; }
}
</style>
