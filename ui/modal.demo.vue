<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from './Button/Button.vue'
import DateField from './DateField/DateField.vue'
import Dialog from './Dialog/Dialog.vue'
import Field from './Field/Field.vue'
import Icon from './Icon/Icon.vue'
import Select from './Select/Select.vue'
import Sheet from './Sheet/Sheet.vue'
import { formatCurrency, formatDate } from './format'
import { useSubmit } from './submit'

const { locale } = useI18n()
const day = (date: string) => formatDate(date, locale.value)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface Booking { id: string; guest: string; room: string; from: string; to: string; total: number }
const bookings = ref<Booking[]>([
  { id: 'B-2291', guest: 'Aleksandra Wiśniewska-Kowalczyk', room: 'Room 12, garden side', from: '2027-01-14', to: '2027-01-17', total: 387 },
  { id: 'B-2294', guest: 'Bo Li', room: 'Room 3', from: '2027-01-14', to: '2027-01-15', total: 96.5 },
  { id: 'B-2297', guest: 'Henrike Aldag', room: 'Room 7, two beds', from: '2027-01-15', to: '2027-01-19', total: 498.4 },
  { id: 'B-2301', guest: 'Matteo Brisk', room: 'Room 4', from: '2027-01-16', to: '2027-01-18', total: 204 },
])
const rooms = ['Room 3', 'Room 4', 'Room 5', 'Room 7, two beds', 'Room 12, garden side'].map((room) => ({ value: room, label: room }))

const details = ref(false)
const draft = reactive<Booking>({ ...bookings.value[0]! })
const { form, busy, error, errors, clear } = useSubmit(async () => {
  await wait(700)
  // What the server says when somebody else sleeps there.
  const taken = bookings.value.find(({ id, room, from, to }) => id !== draft.id && room === draft.room && from < draft.to && to > draft.from)
  if (taken) throw Object.assign(new Error('taken'), { status: 422, fields: { room: `${taken.guest} has it from ${day(taken.from)} to ${day(taken.to)}.` } })
  Object.assign(bookings.value.find(({ id }) => id === draft.id)!, draft)
  details.value = false
})
function open(booking: Booking) {
  Object.assign(draft, booking)
  clear()
  details.value = true
}

const asking = ref(false)
/** What is cancelled is the booking as it was kept, not what stands in the fields. */
const kept = computed(() => bookings.value.find(({ id }) => id === draft.id) ?? draft)
const leaving = ref(false)
/** A call that takes its time: nothing closes the question meanwhile. */
async function cancel() {
  const { id: gone } = kept.value
  leaving.value = true
  await wait(1400)
  leaving.value = false
  asking.value = false
  details.value = false
  await nextTick()
  bookings.value = bookings.value.filter(({ id }) => id !== gone)
}
</script>

<template>
  <section>
    <h2>Cancelling a booking from its details</h2>
    <ul v-if="bookings.length > 0" class="list">
      <li v-for="booking in bookings" :key="booking.id" class="row">
        <button type="button" class="open" @click="open(booking)">
          <span class="guest">{{ booking.guest }}</span>
          <span class="muted">{{ booking.room }}</span>
          <span class="muted arrival">{{ day(booking.from) }} to {{ day(booking.to) }}</span>
        </button>
        <span class="muted dates">{{ day(booking.from) }} to {{ day(booking.to) }}</span>
        <span class="total">{{ formatCurrency(booking.total, locale, 'EUR') }}</span>
        <Icon name="chevron-right" size="sm" class="muted" />
      </li>
    </ul>
    <p v-else class="muted">No arrivals this week.</p>

    <Sheet v-model="details" :title="draft.guest" :description="`Booking ${draft.id}, ${formatCurrency(draft.total, locale, 'EUR')}`" :form="form" :busy="busy" :error="error">
      <div class="fields">
        <Field label="Arrival" :error="errors['from']" required><DateField v-model="draft.from" name="from" min="2026-12-28" /></Field>
        <Field label="Departure" :error="errors['to']" required><DateField v-model="draft.to" name="to" :min="draft.from" /></Field>
        <Field label="Room" :error="errors['room']"><Select v-model="draft.room" name="room" :options="rooms" /></Field>
        <div><Button variant="danger-quiet" @click="asking = true">Cancel this booking</Button></div>
      </div>
      <template #actions>
        <Button type="submit" variant="primary" data-action="updateBooking" :loading="busy">Save booking</Button>
      </template>
    </Sheet>
    <Dialog v-model="asking" size="sm" variant="danger" :busy="leaving" :title="`Cancel booking ${draft.id}?`" :description="`From ${day(kept.from)} on ${kept.room.split(',')[0]} is free again. ${kept.guest} gets a mail.`">
      <template #actions>
        <Button :disabled="leaving" @click="asking = false">Keep booking</Button>
        <Button variant="danger" data-action="cancelBooking" :loading="leaving" @click="cancel">Cancel booking</Button>
      </template>
    </Dialog>
  </section>
</template>

<style scoped>
.list { max-width: 56rem; margin: 0; padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
.row { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto 5.5rem auto; align-items: center; gap: var(--ui-space-4); padding: var(--ui-space-3) var(--ui-space-2); }
.row + .row { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.open { display: grid; min-width: 0; padding: 0; border: 0; background: none; text-align: start; }
.open::after { content: ""; position: absolute; inset: 0; }
.open:focus-visible { outline: none; }
.row:has(.open:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
@media (hover: hover) {
  .row:hover { background: var(--ui-surface-2); }
}
.guest { font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.total { text-align: end; }
.arrival { display: none; }
.fields { display: grid; gap: var(--ui-space-4); }
@media (max-width: 40rem) {
  .row { grid-template-columns: minmax(0, 1fr) auto; }
  .dates, .row > :last-child { display: none; }
  .arrival { display: inline; }
}
</style>
