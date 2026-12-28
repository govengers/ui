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
const compact = ref(false)
const dock = ref(false)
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
    <h2>Label at the end, in a toolbar</h2>
    <div class="row">
      <Switch v-model="online" label="Take orders" />
      <Switch v-model="compact" size="sm" label="Only late ones" />
      <Switch v-model="dock" size="sm" aria-label="Show the dock plan" />
    </div>
  </section>
  <section>
    <h2>With a field's label and hint</h2>
    <Field label="Night mode of the display" hint="Dark from 22:00 to 06:00."><Switch v-model="compact" name="night" /></Field>
  </section>
  <section>
    <h2>Every state</h2>
    <div class="row">
      <Switch label="Off" />
      <Switch label="On" :model-value="true" />
      <Switch label="Off, not to be changed" disabled />
      <Switch label="On, not to be changed" :model-value="true" disabled />
      <Switch label="Press it: no answer yet" :save="never" />
      <Switch label="Press it: the server refuses" :save="refuse" />
    </div>
  </section>
</template>

<style scoped>
.card { max-width: 32rem; }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-6); align-items: flex-start; }
</style>
