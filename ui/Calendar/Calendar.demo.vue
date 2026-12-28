<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Calendar from './Calendar.vue'
import type { DayMark } from './calendar'
import { formatDay, formatDays, plus, startOf, today, weekdayOf, type Day, type Days } from '../dates'

const { locale } = useI18n()
const now = today()
const month = startOf(now, 'month')

/** Deliveries of a wholesaler: Tuesdays and Fridays, nothing on the weekend. Late in a month people ask for the next one. */
const collection = ref<Day>(plus(startOf(plus(now.slice(8) > '14' ? startOf(plus(month, { months: 1 }), 'month') : now, { days: 9 }), 'week'), { days: 1 }))
const marks = (day: Day): DayMark | undefined => (day < now ? undefined : weekdayOf(day) === 2 ? { label: 'Van to the north, 14 places left' } : weekdayOf(day) === 5 ? { label: 'Van to the harbour, 2 places left', tone: 'warning' } : undefined)
const closed = (day: Day): string | undefined => (weekdayOf(day) >= 6 ? 'The warehouse is closed at the weekend' : undefined)

/** Monday to Friday of the week after. */
const monday = startOf(plus(month, { days: 13 }), 'week')
const leave = ref<Days>({ from: monday, to: plus(monday, { days: 11 }) })
const plain = ref<Day | null>(null)
const week = ref<Day>(plus(month, { days: 16 }))
</script>

<template>
  <section>
    <h2>When the van comes</h2>
    <div class="card">
      <Calendar v-model="collection" label="Day of the delivery" :marks="marks" :blocked="closed" :min="now" :max="plus(now, { months: 4 })" />
    </div>
    <p class="said">Delivery on {{ formatDay(collection, locale, { weekday: 'long', day: 'numeric', month: 'long' }) }}</p>
  </section>
  <section>
    <h2>From one day to another, over two months</h2>
    <div class="card">
      <Calendar v-model:range="leave" mode="range" :months="2" label="Leave" />
    </div>
    <p class="said">On leave {{ formatDays(leave, locale) }}</p>
  </section>
  <section>
    <h2>With the numbers of the weeks, for planning</h2>
    <div class="card">
      <Calendar v-model="week" week-numbers :first-day="1" label="Start of the work" />
    </div>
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
