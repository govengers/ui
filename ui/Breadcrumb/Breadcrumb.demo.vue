<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Breadcrumb, { type Crumb } from './Breadcrumb.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { formatDate } from '../format'

const { locale } = useI18n()
const here = { query: {} }
/** The drawings of a building, by folder: this one lies seven levels deep. */
const folder: Crumb[] = [
  { label: 'Documents', to: here }, { label: 'Buildings', to: here }, { label: 'Hall 3', to: here },
  { label: 'Structural work', to: here }, { label: 'Approvals 2026', to: here }, { label: 'Fire protection', to: here },
  { label: 'Second floor and roof' },
]
const columns: TableColumn[] = [{ key: 'name', label: 'Drawing' }, { key: 'by', label: 'By' }, { key: 'day', label: 'Changed', kind: 'date', align: 'end' }]
const drawings = [['Escape routes', 'Tomasz Wrona', '2026-12-09'], ['Smoke vents and shutters', 'Aylin Demir', '2026-12-11'], ['Extinguishers and hydrants', 'Aylin Demir', '2026-12-11'], ['Doors that close by themselves', 'Tomasz Wrona', '2026-12-14']] as const
const rows = computed(() => drawings.map(([name, by, day]) => ({ name, by, day: formatDate(day, locale.value) })))
</script>

<template>
  <section>
    <h2>A folder seven levels deep, on a page and in a panel</h2>
    <div class="places">
      <div v-for="place in ['page', 'panel']" :key="place">
        <Breadcrumb :items="folder" />
        <Table :columns="columns" :rows="rows" row-key="name" />
      </div>
    </div>
  </section>
  <section>
    <h2>Two levels, and the page itself</h2>
    <Breadcrumb :items="[{ label: 'Customers', to: here }, { label: 'Lindqvist Boats', to: here }, { label: 'Order 2612-0148' }]" />
  </section>
  <section>
    <h2>The levels above alone, where the title of the page follows</h2>
    <Breadcrumb :items="[{ label: 'Customers', to: here }, { label: 'Lindqvist Boats', to: here }]" />
    <h3>Contract for ropes and fenders</h3>
  </section>
  <section>
    <h2>A name that is longer than its place</h2>
    <div class="narrow"><Breadcrumb :items="[{ label: 'Suppliers', to: here }, { label: 'Vereinigte Werkstätten für Schiffsausrüstung Bremerhaven', to: here }, { label: 'Contract' }]" /></div>
  </section>
</template>

<style scoped>
.places { display: grid; grid-template-columns: minmax(0, 40rem) minmax(0, 20rem); gap: var(--ui-space-10); }
.places > div { display: grid; align-content: start; gap: var(--ui-space-3); }
.narrow { max-width: 30rem; }
h3 { margin-block-start: var(--ui-space-1); font-size: var(--ui-text-xl); }
@media (max-width: 64rem) { .places { grid-template-columns: minmax(0, 1fr); } .places > div + div { display: none; } }
</style>
