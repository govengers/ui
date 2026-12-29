<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import DateField from './DateField.vue'
import { daysBetween, endOf, formatDay, plus, startOf, today, weekdayOf, type Day } from '../dates'
import Field from '../Field/Field.vue'
import { useSubmit } from '../submit'

const { locale } = useI18n()
const now = today()

const invoice = reactive<{ date: Day | null; due: Day | null }>({ date: now, due: plus(now, { days: 30 }) })
const terms = computed(() => {
  const from = invoice.date ?? now
  return [{ label: '14 days net', day: plus(from, { days: 14 }) }, { label: '30 days net', day: plus(from, { days: 30 }) }, { label: 'End of next month', day: endOf(plus(startOf(from, 'month'), { months: 1 }), 'month') }]
})
const time = computed(() => (invoice.date && invoice.due && invoice.due >= invoice.date ? `${daysBetween(invoice.date, invoice.due)} days to pay` : ''))

/** The books: everything before this month is filed. */
const open = startOf(now, 'month')
const closed = (day: Day): string | undefined => (day < open ? `${formatDay(day, locale.value, { month: 'long', year: 'numeric' })} is filed with the tax office. The first open day is ${formatDay(open, locale.value)}.` : undefined)
const entry = ref<Day | null>(null)
const booked = ref('')
// What was posted is said until another date stands there, or none that can be taken.
watch(entry, () => (booked.value = ''))
const { form, busy, errors } = useSubmit(async () => {
  await new Promise((resolve) => setTimeout(resolve, 600))
  booked.value = `Posted on ${formatDay(entry.value!, locale.value)}.`
})

const words = ref<Day | null>(null)
const born = ref<Day | null>('1987-05-04')
const visit = ref<Day | null>(null)
const free = (day: Day) => (weekdayOf(day) === 3 ? { label: 'Two technicians free', tone: 'success' as const } : undefined)
const away = (day: Day): string | undefined => (weekdayOf(day) > 5 ? 'No visits at the weekend' : weekdayOf(day) === 1 ? 'Everybody is away on Mondays' : undefined)

// Opened on load, so that one sees what is in it; not while somebody is typing already.
const due = ref<InstanceType<typeof DateField> | null>(null)
onMounted(() => setTimeout(() => matchMedia('(min-width: 48rem)').matches && document.activeElement === document.body && void due.value?.open(), 300))
</script>

<template>
  <section>
    <h2>The dates of an invoice</h2>
    <div class="pair">
      <Field label="Invoice date" required><DateField v-model="invoice.date" name="invoiceDate" /></Field>
      <Field label="Due" :hint="time"><DateField ref="due" v-model="invoice.due" name="dueDate" :min="invoice.date ?? undefined" :after="invoice.date ?? undefined" :choices="terms" /></Field>
    </div>
  </section>
  <section>
    <h2>A reminder, in your own words</h2>
    <div class="one">
      <Field label="Remind me" hint="Try 1/3, +14, tomorrow or next fri"><DateField v-model="words" name="remindAt" :min="now" inputmode="text" /></Field>
    </div>
  </section>
  <section>
    <h2>An entry in the books, after the last closed month</h2>
    <form class="one" v-bind="form">
      <Field label="Posting date" :error="errors['bookedOn']" :hint="booked" required><DateField v-model="entry" name="bookedOn" :blocked="closed" /></Field>
      <Button type="submit" variant="primary" data-action="book" :loading="busy">Post entry</Button>
    </form>
  </section>
  <section>
    <h2>A date of birth, only typed</h2>
    <div class="one">
      <Field label="Date of birth"><DateField v-model="born" name="bornOn" :max="now" :calendar="false" autocomplete="bday" /></Field>
    </div>
  </section>
  <section>
    <h2>A visit, on a day with somebody free</h2>
    <div class="one">
      <Field label="Visit of the technician"><DateField v-model="visit" name="visit" :min="now" :marks="free" :blocked="away" week-numbers :first-day="1" /></Field>
    </div>
  </section>
  <section>
    <h2>Sizes, disabled, read-only</h2>
    <div class="row">
      <DateField v-model="invoice.date" size="sm" aria-label="Small" class="narrow" />
      <DateField v-model="invoice.date" aria-label="Medium" class="narrow" />
      <DateField v-model="invoice.date" size="lg" aria-label="Large" class="wider" />
      <DateField :model-value="invoice.date" disabled aria-label="Disabled" class="narrow" />
      <DateField :model-value="invoice.date" readonly aria-label="Read-only" class="narrow" />
    </div>
  </section>
</template>

<style scoped>
.pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: var(--ui-space-4); max-width: 36rem; align-content: start; }
@media (min-width: 48rem) {
  .pair { min-height: 28rem; }
}
.one { display: grid; justify-items: start; gap: var(--ui-space-4); width: min(100%, 20rem); }
.one > .ui-field { width: 100%; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.narrow { width: 11rem; }
.wider { width: 13rem; }
</style>
