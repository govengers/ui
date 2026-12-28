<script setup lang="ts">
import { computed, ref } from 'vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Switch from './Switch.vue'

const after = (ms: number) => new Promise<void>(done => setTimeout(done, ms))

const stock = ref(true)
const saturday = ref(true)
const orders = ref(true)
/** The server of the demo answers after a moment. */
const store = () => after(700)
async function storeSaturday(value: boolean): Promise<void> {
  await after(900)
  if (!value) throw Object.assign(new Error('Saturday has 4 deliveries. Move them first.'), { status: 409 })
}

const night = ref(false)
const docks = ref([{ name: 'Dock 1', use: 'Pallets', open: true }, { name: 'Dock 2', use: 'Pallets', open: true }, { name: 'Dock 3', use: 'Chilled goods', open: false }])
const free = ref(false)
const shown = computed(() => docks.value.filter(dock => dock.open || !free.value))
const off = ref(false)
const on = ref(true)
const never = () => new Promise(() => {})
const refuse = () => Promise.reject(Object.assign(new Error('Only the owner may change this.'), { status: 403 }))
</script>

<template>
  <section>
    <h2>Settings of a warehouse</h2>
    <Card title="Warehouse Kassel" class="card">
      <Switch v-model="stock" name="stockAlerts" label="Warn when stock runs low" description="Below the smallest quantity of each item, once a day" label-side="start" :save="store" data-action="updateSettings" />
      <Switch v-model="saturday" name="saturday" label="Open on Saturday" description="Docks can be booked from 06:00 to 14:00." label-side="start" :save="storeSaturday" data-action="updateSettings" />
      <Switch v-model="orders" name="selfOrder" label="Drivers choose their own dock" label-side="start" :save="store" data-action="updateSettings" />
      <Switch :model-value="true" label="Keep a log of changes" description="Your administrator has turned this on for everyone." label-side="start" disabled />
    </Card>
  </section>
  <section>
    <h2>In rows under one heading, and over a list</h2>
    <Switch v-model="free" size="sm" label="Only docks that take bookings" />
    <ul class="docks">
      <li class="names"><span>Dock</span><span>For</span><span class="open">Takes bookings</span></li>
      <li v-for="dock in shown" :key="dock.name"><span>{{ dock.name }}</span><span class="use">{{ dock.use }}</span><Switch v-model="dock.open" size="sm" label-side="start" :aria-label="`${dock.name} takes bookings`" /></li>
    </ul>
  </section>
  <section>
    <h2>With a field's label and hint</h2>
    <Field label="Night mode of the display" hint="Dark from 22:00 to 06:00."><Switch v-model="night" name="night" /></Field>
  </section>
  <section>
    <h2>Every state</h2>
    <div class="row">
      <Switch v-model="off" label="Off" />
      <Switch v-model="on" label="On" />
      <Switch label="Off, locked" disabled />
      <Switch label="On, locked" :model-value="true" disabled />
      <Switch label="Report to customs" description="The server takes its time." :save="never" />
      <Switch label="Work on holidays" description="The server refuses." :save="refuse" />
    </div>
  </section>
</template>

<style scoped>
.card { max-width: 32rem; }
.docks { max-width: 24rem; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.docks li { display: grid; grid-template-columns: 5rem minmax(0, 1fr) auto; align-items: center; border-bottom: var(--ui-border-width) solid var(--ui-divider); }
.docks .names { min-height: var(--ui-control-h-sm); color: var(--ui-muted); font-size: var(--ui-text-xs); }
.open { text-align: end; }
.use { color: var(--ui-muted); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-6); align-items: flex-start; }
</style>
