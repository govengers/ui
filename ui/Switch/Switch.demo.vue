<script setup lang="ts">
import { ref } from 'vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Switch from './Switch.vue'

const after = (ms: number) => new Promise<void>(done => setTimeout(done, ms))

const stock = ref(true)
const holiday = ref(false)
const orders = ref(true)
/** The server of the demo answers after a moment. */
const store = () => after(700)
async function storeHoliday(value: boolean): Promise<void> {
  await after(900)
  if (value) throw Object.assign(new Error('Saturday has 4 deliveries. Move them first.'), { status: 409 })
}

const online = ref(true)
const late = ref(false)
const night = ref(false)
const docks = ref([{ name: 'Dock 1', use: 'Pallets', open: true }, { name: 'Dock 2', use: 'Pallets', open: true }, { name: 'Dock 3', use: 'Chilled goods', open: false }])
const never = () => new Promise(() => {})
const refuse = () => Promise.reject(Object.assign(new Error('Only the owner may change this.'), { status: 403 }))
</script>

<template>
  <section>
    <h2>Settings of a warehouse</h2>
    <Card title="Warehouse Kassel" class="card">
      <Switch v-model="stock" name="stockAlerts" label="Warn when stock runs low" description="Below the smallest quantity of each item, once a day" label-side="start" :save="store" data-action="updateSettings" />
      <Switch v-model="holiday" name="closed" label="Closed on Saturday" description="The gate stays shut and no dock can be booked." label-side="start" :save="storeHoliday" data-action="updateSettings" />
      <Switch v-model="orders" name="selfOrder" label="Drivers choose their own dock" label-side="start" :save="store" data-action="updateSettings" />
      <Switch :model-value="true" label="Keep a log of changes" description="Your administrator has turned this on for everyone." label-side="start" disabled />
    </Card>
  </section>
  <section>
    <h2>Beside other controls</h2>
    <div class="row">
      <Switch v-model="online" label="Take orders" />
      <Switch v-model="late" size="sm" label="Only late ones" />
    </div>
  </section>
  <section>
    <h2>In a row that names it already</h2>
    <ul class="docks">
      <li v-for="dock in docks" :key="dock.name"><span>{{ dock.name }}</span><span class="use">{{ dock.use }}</span><Switch v-model="dock.open" size="sm" label-side="start" :aria-label="`${dock.name} is open`" /></li>
    </ul>
  </section>
  <section>
    <h2>With a field's label and hint</h2>
    <Field label="Night mode of the display" hint="Dark from 22:00 to 06:00."><Switch v-model="night" name="night" /></Field>
  </section>
  <section>
    <h2>Every state</h2>
    <div class="row">
      <Switch label="Off" />
      <Switch label="On" :model-value="true" />
      <Switch label="Off, locked" disabled />
      <Switch label="On, locked" :model-value="true" disabled />
      <Switch label="The server takes its time" :save="never" />
      <Switch label="The server refuses" :save="refuse" />
    </div>
  </section>
</template>

<style scoped>
.card { max-width: 32rem; }
.docks { max-width: 24rem; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.docks li { display: grid; grid-template-columns: 5rem minmax(0, 1fr) auto; align-items: center; border-bottom: var(--ui-border-width) solid var(--ui-divider); }
.use { color: var(--ui-muted); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-6); align-items: flex-start; }
</style>
