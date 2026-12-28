<script setup lang="ts">
// The rule as a sentence, and under it when that is: the proof that it says what was meant. A rule
// that is switched off keeps its dates, struck out.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { dayOf, daysBetween, formatClock, formatDay, type Day } from '../../dates'
import { useNow } from '../../now'
import { isComplete, nextDates, type Recurrence } from './recurrence'
import { recurrenceText } from './words'

const props = withDefaults(defineProps<{
  rule: Recurrence
  /** How many dates. */
  count?: number | undefined
  off?: boolean | undefined
}>(), { count: 3 })

const { t, locale } = useI18n()
const now = useNow()
const today = computed(() => dayOf(now.value))
const sentence = computed(() => recurrenceText(props.rule, t, locale.value, { today: today.value, off: props.off }))

function name(day: Day): string {
  return formatDay(day, locale.value, { weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) === today.value.slice(0, 4) ? {} : { year: 'numeric' }) })
}
/** "tomorrow", "in 3 days"; further away the date says it better. */
function near(day: Day): string {
  const days = daysBetween(today.value, day)
  return days < 7 ? new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' }).format(days, 'day') : ''
}
const dates = computed(() => {
  const clock = `${String(now.value.getHours()).padStart(2, '0')}:${String(now.value.getMinutes()).padStart(2, '0')}`
  return nextDates(props.rule, { day: today.value, time: clock }, props.count).map(({ day, time }) => ({ key: `${day} ${time}`, day: name(day), time: time && formatClock(time, locale.value), near: near(day) }))
})
</script>

<template>
  <div v-if="isComplete(rule)" class="ui-rule-dates" :data-off="off || undefined">
    <p class="ui-rule-dates__sentence" aria-live="polite">{{ sentence }}</p>
    <ol v-if="dates.length > 0" class="ui-rule-dates__list" :aria-label="t('ui.ruleNext')">
      <li v-for="date in dates" :key="date.key" class="ui-rule-dates__date"><span>{{ date.day }}</span><span class="ui-rule-dates__time">{{ date.time }}</span><span v-if="!off" class="ui-rule-dates__near">{{ date.near }}</span></li>
    </ol>
    <p v-else-if="count > 0" class="ui-rule-dates__none">{{ t('ui.ruleNone') }}</p>
  </div>
</template>

<style scoped>
.ui-rule-dates__sentence { font-weight: var(--ui-weight-semibold); text-wrap: pretty; }
.ui-rule-dates__list { display: grid; grid-template-columns: auto auto 1fr; margin: var(--ui-space-2) 0 0; padding: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); line-height: var(--ui-leading); list-style: none; }
.ui-rule-dates__date { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }
.ui-rule-dates__date > * { grid-row: 1; }
.ui-rule-dates__date > :first-child { grid-column: 1; }
.ui-rule-dates__time { grid-column: 2; padding-inline-start: var(--ui-space-4); font-variant-numeric: tabular-nums; text-align: end; }
.ui-rule-dates__near { grid-column: 3; padding-inline-start: var(--ui-space-4); color: var(--ui-muted); }
/* The smallest phones have room for the day and its time. */
@media (max-width: 22rem) {
  .ui-rule-dates__near { display: none; }
}
.ui-rule-dates__none { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* The line is drawn through the day and its time when the rule is switched off. */
.ui-rule-dates__date::after { grid-row: 1; grid-column: 1 / 3; align-self: center; height: var(--ui-border-width); background: currentColor; content: ""; scale: 0 1; transform-origin: 0 50%; transition: scale var(--ui-duration) var(--ui-ease-out); }
[dir="rtl"] .ui-rule-dates__date::after { transform-origin: 100% 50%; }
.ui-rule-dates[data-off] :is(.ui-rule-dates__sentence, .ui-rule-dates__date) { color: var(--ui-muted); }
.ui-rule-dates[data-off] .ui-rule-dates__date::after { scale: 1 1; }
</style>
