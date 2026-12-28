<script setup lang="ts">
// The rule as a sentence, and under it when that is: the proof that it says what was meant. A rule
// that is switched off keeps its dates, struck out. A rule that ends shows its last date as well.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { daysBetween, formatClock, formatDay, type Day } from '../../dates'
import { useNow } from '../../now'
import { allDates, clockIn, isComplete, isSkipped, nextDates, type Recurrence } from './recurrence'
import { recurrenceText } from './words'

const props = withDefaults(defineProps<{
  rule: Recurrence
  /** How many days; the times of one day stand in one line. */
  count?: number | undefined
  off?: boolean | undefined
  /** Where it runs, `Europe/Berlin`: that clock says what is over. Without it the clock of the browser. */
  zone?: string | undefined
}>(), { count: 3 })

const { t, locale } = useI18n()
const now = useNow()
const here = computed(() => clockIn(now.value, props.zone))
const today = computed(() => here.value.day)
const sentence = computed(() => recurrenceText(props.rule, t, locale.value, { today: today.value, off: props.off }))

function name(day: Day): string {
  return formatDay(day, locale.value, { weekday: 'long', day: 'numeric', month: 'short', ...(day.slice(0, 4) === today.value.slice(0, 4) ? {} : { year: 'numeric' }) })
}
/** "tomorrow", "in 3 days"; further away the date says it better. */
function near(day: Day): string {
  const days = daysBetween(today.value, day)
  return days < 7 ? new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' }).format(days, 'day') : ''
}
/** All of them, where there is an end: it is what somebody signs. */
const all = computed(() => allDates(props.rule, today.value))
const dates = computed(() => {
  const end = all.value?.at(-1)
  const days = new Map<Day, string[]>()
  for (const { day, time } of nextDates(props.rule, here.value, props.count * Math.max(1, props.rule.times.length))) days.set(day, [...days.get(day) ?? [], ...(time ? [time] : [])])
  const next = [...days].slice(0, props.count)
  if (end && next.length > 0 && end.day > next.at(-1)![0]) next.push([end.day, all.value!.flatMap(({ day, time }) => (day === end.day && time ? [time] : []))])
  return next.map(([day, times], index) => {
    const last = day === end?.day
    // What happens then the server decides; that the hour does not exist is said here.
    const skipped = times.some((time) => isSkipped({ day, time }, props.zone))
    return { day, last, apart: index === props.count, name: name(day), times: new Intl.ListFormat(locale.value, { type: 'unit', style: 'short' }).format(times.map((time) => formatClock(time, locale.value).replaceAll(' ', '\u00A0'))), near: [skipped && t('ui.ruleSkipped'), last ? t('ui.ruleEnd', { n: all.value!.length }, props.rule.from ? all.value!.length : 0) : near(day)].filter(Boolean).join(', '), told: last || skipped }
  })
})
/** Said after the sentence to those who do not see the dates: "every second week" is the same for both weeks. */
const heard = computed(() => (props.off || !dates.value[0] ? '' : `${t('ui.ruleNext')}: ${dates.value[0].name}`))
</script>

<template>
  <div v-if="isComplete(rule)" class="ui-rule-dates" :data-off="off || undefined">
    <p class="ui-rule-dates__sentence" aria-live="polite">{{ sentence }}</p>
    <span class="ui-visually-hidden" aria-live="polite">{{ heard }}</span>
    <ol v-if="dates.length > 0" class="ui-rule-dates__list" :aria-label="off ? t('ui.ruleNextOff') : t('ui.ruleNext')">
      <li v-for="date in dates" :key="date.day" class="ui-rule-dates__date" :data-apart="date.apart || undefined" :data-told="date.told || undefined"><span>{{ date.name }}</span><span class="ui-rule-dates__time">{{ date.times }}</span><span v-if="!off" class="ui-rule-dates__near">{{ date.near }}</span></li>
    </ol>
    <p v-else-if="count > 0" class="ui-rule-dates__none">{{ t('ui.ruleNone') }}</p>
  </div>
</template>

<style scoped>
.ui-rule-dates__sentence { font-weight: var(--ui-weight-semibold); text-wrap: pretty; }
.ui-rule-dates__list { display: grid; grid-template-columns: auto fit-content(45%) 1fr; margin: var(--ui-space-2) 0 0; padding: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); line-height: var(--ui-leading); list-style: none; }
.ui-rule-dates__date { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }
.ui-rule-dates__date > * { grid-row: 1; }
.ui-rule-dates__date > :first-child { grid-column: 1; white-space: nowrap; }
.ui-rule-dates__time { grid-column: 2; padding-inline-start: var(--ui-space-4); font-variant-numeric: tabular-nums; }
/* Time goes by between the next ones and the last one. */
.ui-rule-dates__date[data-apart] { margin-block-start: var(--ui-space-2); }
.ui-rule-dates__near { grid-column: 3; padding-inline-start: var(--ui-space-4); color: var(--ui-muted); }
/* The smallest phones have room for the day and its time. */
@media (max-width: 22rem) {
  .ui-rule-dates__date:not([data-told]) > .ui-rule-dates__near { display: none; }
}
/* With large letters the day takes two lines, the time stays whole, and what is said about it goes under both. */
@media (max-width: 18rem) {
  .ui-rule-dates__list { grid-template-columns: minmax(0, 1fr) auto; }
  .ui-rule-dates__date > :first-child { white-space: normal; }
  .ui-rule-dates__date > .ui-rule-dates__near { grid-row: 2; grid-column: 1 / -1; padding: 0; }
}
.ui-rule-dates__none { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* The line is drawn through the day and its time when the rule is switched off. */
.ui-rule-dates__date::after { grid-row: 1; grid-column: 1 / 3; align-self: center; height: var(--ui-border-width); background: currentColor; content: ""; scale: 0 1; transform-origin: 0 50%; transition: scale var(--ui-duration) var(--ui-ease-out); }
[dir="rtl"] .ui-rule-dates__date::after { transform-origin: 100% 50%; }
.ui-rule-dates[data-off] :is(.ui-rule-dates__sentence, .ui-rule-dates__date) { color: var(--ui-muted); }
.ui-rule-dates[data-off] .ui-rule-dates__date::after { scale: 1 1; }
</style>
