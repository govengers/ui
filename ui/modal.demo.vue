<script setup lang="ts">
import { nextTick, ref } from 'vue'
import Button from './Button/Button.vue'
import Dialog from './Dialog/Dialog.vue'
import Field from './Field/Field.vue'
import Icon from './Icon/Icon.vue'
import Input from './Input/Input.vue'
import Sheet from './Sheet/Sheet.vue'

interface Booking { id: string; guest: string; room: string; from: string; to: string; total: string }
const bookings = ref<Booking[]>([
  { id: 'B-2291', guest: 'Aleksandra Wiśniewska-Kowalczyk', room: 'Room 12, garden side', from: '14.01.', to: '17.01.', total: '387.00' },
  { id: 'B-2294', guest: 'Bo Li', room: 'Room 3', from: '14.01.', to: '15.01.', total: '96.50' },
  { id: 'B-2297', guest: 'Henrike Aldag', room: 'Room 7, two beds', from: '15.01.', to: '19.01.', total: '498.40' },
  { id: 'B-2301', guest: 'Matteo Brisk', room: 'Room 4', from: '16.01.', to: '18.01.', total: '204.00' },
])
const details = ref(false)
const asking = ref(false)
const busy = ref(false)
const chosen = ref<Booking>()
function open(booking: Booking) {
  chosen.value = booking
  details.value = true
}
/** A call that takes its time: nothing closes the question meanwhile. */
async function cancel() {
  busy.value = true
  await new Promise((resolve) => setTimeout(resolve, 1400))
  busy.value = false
  asking.value = false
  details.value = false
  await nextTick()
  bookings.value = bookings.value.filter((booking) => booking !== chosen.value)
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
        </button>
        <span class="muted dates">{{ booking.from }} to {{ booking.to }}</span>
        <span class="total">€{{ booking.total }}</span>
        <Icon name="chevron-right" size="sm" class="muted" />
      </li>
    </ul>
    <p v-else class="muted">No arrivals this week.</p>

    <Sheet v-model="details" :title="chosen?.guest ?? ''">
      <div class="fields">
        <Field label="Arrival"><Input :model-value="`${chosen?.from}2027`" name="from" /></Field>
        <Field label="Departure"><Input :model-value="`${chosen?.to}2027`" name="to" /></Field>
        <Field label="Room"><Input :model-value="chosen?.room" name="room" /></Field>
      </div>
      <template #actions>
        <Button @click="asking = true">Cancel booking</Button>
        <Button variant="primary" @click="details = false">Save</Button>
      </template>
    </Sheet>
    <Dialog v-model="asking" size="sm" variant="danger" :busy="busy" :title="`Cancel booking ${chosen?.id}?`" :description="`${chosen?.guest} gets a mail, and ${chosen?.room.split(',')[0]} is free again from ${chosen?.from}2027.`">
      <template #actions>
        <Button :disabled="busy" @click="asking = false">Keep it</Button>
        <Button variant="danger" data-action="cancelBooking" :loading="busy" @click="cancel">Cancel booking</Button>
      </template>
    </Dialog>
  </section>
</template>

<style scoped>
.list { margin: 0; padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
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
.fields { display: grid; gap: var(--ui-space-4); }
@media (max-width: 40rem) {
  .row { grid-template-columns: minmax(0, 1fr) auto; }
  .dates, .row > :last-child { display: none; }
}
</style>
