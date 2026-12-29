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
/** Those that took bookings when the filter was set. One that is closed there stays: it can be opened again. */
const free = ref<string[]>()
const shown = computed(() => docks.value.filter(dock => free.value?.includes(dock.name) ?? true))
const closed = computed(() => (free.value ? shown.value.filter(dock => !dock.open).map(dock => dock.name) : []))
const narrow = (on: boolean) => { free.value = on ? docks.value.filter(dock => dock.open).map(dock => dock.name) : undefined }
const off = ref(false)
const on = ref(true)
const never = () => new Promise(() => {})
const refuse = () => Promise.reject(Object.assign(new Error('Only the owner may change this.'), { status: 403 }))
</script>

<template>
  <section>
    <h2>Settings of a warehouse</h2>
    <Card title="Warehouse Kassel" class="card">
      <Switch v-model="stock" name="stockAlerts" label="Warn when stock runs low" description="An email each morning with the items below their minimum" label-side="start" :save="store" data-action="updateSettings" />
      <Switch v-model="saturday" name="saturday" label="Open on Saturday" description="Docks can be booked from 06:00 to 14:00." label-side="start" :save="storeSaturday" data-action="updateSettings" />
      <Switch v-model="orders" name="selfOrder" label="Drivers choose their own dock" label-side="start" :save="store" data-action="updateSettings" />
      <Switch :model-value="true" label="Keep a log of changes" description="Your administrator has turned this on for everyone." label-side="start" disabled />
    </Card>
  </section>
  <section>
    <h2>In rows under one heading, and over a list</h2>
    <Switch :model-value="free !== undefined" size="sm" label="Only docks that take bookings" @update:model-value="narrow" />
    <p v-if="shown.length === 0" class="use none">No dock takes bookings now.</p>
    <table v-else class="docks">
      <thead><tr><th scope="col">Dock</th><th scope="col">For</th><th scope="col" class="open">Takes bookings</th></tr></thead>
      <tbody>
        <tr v-for="dock in shown" :key="dock.name"><th scope="row">{{ dock.name }}</th><td class="use">{{ dock.use }}</td><td><Switch v-model="dock.open" size="sm" label-side="start" :aria-label="`${dock.name} takes bookings`" /></td></tr>
      </tbody>
    </table>
    <p class="use none" role="status">{{ closed.length > 0 ? `Closed: ${closed.join(', ')}. Not in this list when the filter is set again.` : '' }}</p>
  </section>
  <section>
    <h2>With a field's label and hint</h2>
    <Field label="Night mode of the display" hint="Dark from 22:00 to 06:00."><Switch v-model="night" name="night" /></Field>
  </section>
  <section>
    <h2>Every state</h2>
    <div class="row">
      <Switch v-model="off" label="Siren at the gate" />
      <Switch v-model="on" label="Light at the gate" />
      <Switch label="Off, locked" disabled />
      <Switch label="On, locked" :model-value="true" disabled />
      <Switch label="Report to customs" description="The server takes its time." :save="never" />
      <Switch label="Work on holidays" description="The server refuses." :save="refuse" />
    </div>
  </section>
</template>

<style scoped>
.card { max-width: 32rem; }
.docks { width: min(24rem, 100%); border-collapse: collapse; font-size: var(--ui-text-sm); }
.docks tr { border-bottom: var(--ui-border-width) solid var(--ui-divider); }
.docks :is(th, td) { padding: 0; font-weight: inherit; text-align: start; }
.docks thead th { height: var(--ui-control-h-sm); color: var(--ui-muted); font-size: var(--ui-text-xs); }
.docks thead .open { text-align: end; }
.none { margin-top: var(--ui-space-2); font-size: var(--ui-text-sm); }
.use { color: var(--ui-muted); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-6); align-items: flex-start; }
</style>
