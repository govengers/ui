<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Calendar from './Calendar.vue'
import type { DayMark } from './calendar'
import { daysBetween, endOf, formatDay, formatDays, plus, startOf, today, weekdayOf, weekNumber, type Day, type Days } from '../dates'

const { locale } = useI18n()
const now = today()
const month = startOf(now, 'month')
/** Late in a month people ask for the next one. */
const ahead = now.slice(8) > '14' ? plus(month, { months: 1 }) : month

/** The van of a wholesaler drives from Monday to Friday; some days are full, on some there is little room left. */
const load = (day: Day): number => (Date.parse(day) / 86_400_000 * 5) % 13
const marks = (day: Day): DayMark | undefined => (closed(day) === undefined && day > now && load(day) < 3 ? { label: '2 places left on the van', tone: 'warning' } : undefined)
const closed = (day: Day): string | undefined => (['01-01', '12-25', '12-26'].includes(day.slice(5)) ? 'No deliveries on a public holiday' : weekdayOf(day) >= 6 ? 'No deliveries at the weekend' : day > now && load(day) > 11 ? 'The van is full' : undefined)
const delivery = ref<Day>(Array.from({ length: 28 }, (_, index) => plus(ahead > now ? ahead : now, { days: index + 2 })).find((day) => marks(day)) ?? now)

/** Two weeks from Monday to Friday. */
const monday = startOf(plus(ahead, { days: 13 }), 'week')
const leave = ref<Days>({ from: monday, to: plus(monday, { days: 11 }) })
/** While other days are being chosen, the ones that were asked for are the old ones. */
const anew = ref(false)
const working = computed(() => Array.from({ length: daysBetween(leave.value.from, leave.value.to) + 1 }, (_, index) => plus(leave.value.from, { days: index })).filter((day) => weekdayOf(day) < 6).length)
const plain = ref<Day | null>(null)
const week = ref<Day>(plus(month, { days: 16 }))
</script>

<template>
  <section>
    <h2>The day of a delivery</h2>
    <div class="card">
      <Calendar v-model="delivery" label="Day of the delivery" :marks="marks" :blocked="closed" :min="now" :max="plus(now, { months: 4 })" />
    </div>
    <p class="said">Delivery on {{ formatDay(delivery, locale, { weekday: 'long', day: 'numeric', month: 'long' }) }}</p>
  </section>
  <section>
    <h2>Annual leave</h2>
    <div class="card">
      <Calendar v-model:range="leave" mode="range" :months="2" label="Leave" @begin="anew = true" @cancel="anew = false" @update:range="anew = false" />
    </div>
    <p class="said">{{ anew ? 'Until now' : 'Asked for' }}: {{ formatDays(leave, locale) }}, {{ working }} working days</p>
  </section>
  <section>
    <h2>The week a job starts in</h2>
    <div class="card">
      <Calendar v-model="week" week-numbers :first-day="1" label="Start of the work" />
    </div>
    <p class="said">Week {{ weekNumber(week) }}, {{ formatDays({ from: startOf(week, 'week'), to: endOf(week, 'week') }, locale) }}</p>
  </section>
  <section>
    <h2>Nothing chosen yet</h2>
    <div class="card">
      <Calendar v-model="plain" />
    </div>
  </section>
</template>

<style scoped>
.card { width: fit-content; max-width: 100%; padding: var(--ui-space-3); background: var(--ui-surface); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
.said { margin-block-start: var(--ui-space-3); color: var(--ui-ink-2); }
</style>
