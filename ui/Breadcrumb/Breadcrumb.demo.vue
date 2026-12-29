<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Breadcrumb, { type Crumb } from './Breadcrumb.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { formatDate } from '../format'

const { locale } = useI18n()
const route = useRoute()

/** Where somebody stands on a way down: at its end, until a level is pressed. `key` in the address holds how deep. */
function way(key: string, names: readonly string[]) {
  return computed(() => {
    const depth = route.query[key] === undefined ? names.length - 1 : Math.min(Math.max(0, Number(route.query[key]) || 0), names.length - 1)
    const to = (at: number) => ({ query: at === names.length - 1 ? {} : { [key]: String(at) } })
    const items: Crumb[] = names.slice(0, depth + 1).map((label, at) => at === depth ? { label } : { label, to: to(at) })
    return { items, here: names[depth]!, next: depth + 1 < names.length ? { label: names[depth + 1]!, to: to(depth + 1) } : undefined }
  })
}

/** The drawings of a building, by folder: they lie seven levels deep. */
const folder = way('folder', ['Documents', 'Buildings', 'Hall 3', 'Structural work', 'Approvals 2026', 'Fire protection', 'Second floor and roof'])
const order = way('order', ['Customers', 'Lindqvist Boats', 'Order 2612-0148'])
const contract = way('contract', ['Customers', 'Lindqvist Boats', 'Contract for ropes and fenders'])
const supplier = way('supplier', ['Suppliers', 'Vereinigte Werkstätten für Schiffsausrüstung Bremerhaven', 'Contract'])

const columns: TableColumn[] = [{ key: 'name', label: 'Name' }, { key: 'by', label: 'By' }, { key: 'day', label: 'Changed', kind: 'date', align: 'end' }]
const drawings = [['Escape routes', 'Tomasz Wrona', '2026-12-09'], ['Smoke vents and shutters', 'Aylin Demir', '2026-12-11'], ['Extinguishers and hydrants', 'Aylin Demir', '2026-12-11'], ['Doors that close by themselves', 'Tomasz Wrona', '2026-12-14']] as const
/** The last folder holds the drawings, one above it the folder on the way there. */
const rows = computed(() => (folder.value.next ? [[folder.value.next.label, 'Tomasz Wrona', '2026-12-14'] as const] : drawings).map(([name, by, day]) => ({ name, by, day: formatDate(day, locale.value) })))
</script>

<template>
  <section>
    <h2>A folder seven levels deep, on a page and in a panel</h2>
    <div class="places">
      <div v-for="place in ['page', 'panel']" :key="place">
        <Breadcrumb :items="folder.items" :label="place === 'page' ? 'Where the drawings are' : 'The same in a panel'" />
        <Table :columns="columns" :rows="rows" row-key="name" :row-to="() => folder.next?.to" />
      </div>
    </div>
  </section>
  <section>
    <h2>Two levels, and the page itself</h2>
    <Breadcrumb :items="order.items" label="Where the order is" />
  </section>
  <section>
    <h2>The levels above alone, where the title of the page follows</h2>
    <Breadcrumb :items="contract.items.slice(0, -1)" label="Above the contract" />
    <h3>{{ contract.here }}</h3>
  </section>
  <section>
    <h2>A name that is longer than its place</h2>
    <div class="narrow"><Breadcrumb :items="supplier.items" label="Where the contract with a supplier is" /></div>
  </section>
</template>

<style scoped>
.places { display: grid; grid-template-columns: minmax(0, 40rem) minmax(0, 20rem); gap: var(--ui-space-10); }
.places > div { display: grid; align-content: start; gap: var(--ui-space-3); }
.narrow { max-width: 30rem; }
h3 { margin-block-start: var(--ui-space-1); font-size: var(--ui-text-xl); }
@media (max-width: 64rem) { .places { grid-template-columns: minmax(0, 1fr); } .places > div + div { display: none; } }
</style>
