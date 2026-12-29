<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import CellGrid, { type Cell, type CellGroup, type CellState } from './CellGrid.vue'

/** Forty old quotes, priced again by the new rules. */
const customers = ['Hansen Roofing', 'Bo Li Ceramics', 'Lindqvist Boats', 'Aleksandra Wiśniewska-Kowalczyk', 'Café Zwieback', 'Tarnholm Ferries', 'Brauerei Siebenfaden', 'Orchard School', 'Meyer & Sons', 'Studio Vogt']
const loads = ['2 pallets', '1 crate, fragile', '14 pallets', '1 long item, 6 m', '3 boxes']
const outcomes: CellState[] = [
  { key: 'broken', label: 'Newly wrong', icon: 'arrow-down', tone: 'danger' },
  { key: 'fixed', label: 'Now right', icon: 'arrow-up', tone: 'success' },
  { key: 'wrong', label: 'Still wrong', icon: 'x', tone: 'warning' },
  { key: 'right', label: 'Right as before' },
]
const first: Record<number, string> = { 4: 'fixed', 9: 'fixed', 22: 'fixed', 12: 'broken', 31: 'broken', 35: 'wrong' }
const second: Record<number, string> = { 4: 'fixed', 9: 'fixed', 22: 'fixed', 35: 'wrong' }
/** What is wrong with a price stands in the name of its cell, where the line below the grid says it. */
const prices: Record<number, string> = { 12: '€38 instead of €96', 31: '€112 instead of €148', 35: '€64 instead of €71' }
const results = shallowRef(first)
const done = ref(40)
const quotes = computed<CellGroup[]>(() => [{ key: 'quotes', label: 'Quotes 4101 to 4140', cells: Array.from({ length: 40 }, (_, index): Cell => {
  const number = index + 1
  const state = number <= done.value ? results.value[number] ?? 'right' : undefined
  const price = state === 'broken' || state === 'wrong' ? `, ${prices[number]}` : ''
  return { key: String(number), text: String(number).padStart(2, '0'), label: `Quote ${4100 + number}, ${customers[(index * 7) % 10]}, ${loads[(index * 3) % 5]}${price}`, state }
}) }])
const archive: CellGroup[] = [{ key: 'archive', label: 'Quotes 3981 to 3994', cells: Array.from({ length: 14 }, (_, index) => ({ key: `a${index}`, text: String(3981 + index).slice(-2), label: `Quote ${3981 + index}, ${customers[index % 10]}`, state: index === 5 ? 'broken' : index === 9 ? 'fixed' : 'right' })) }]
let run: ReturnType<typeof setInterval> | undefined
function again(): void {
  clearInterval(run)
  results.value = second
  done.value = 0
  run = setInterval(() => {
    done.value += 1
    if (done.value === 40) clearInterval(run)
  }, 90)
}
onUnmounted(() => clearInterval(run))
const outcome = ref<string | null>(null)
const quote = ref<string | null>(null)

/** Two buildings: the racks as they stand, the top level first. */
interface Place { item: string; number: string; amount: string; level: number; state?: string }
const steel = 'Steel tube 60 x 60 x 3'
const stock: Record<string, Place> = {
  'A-03-3': { item: 'Control box', number: 'CB-2', amount: '6', level: 0.3 }, 'A-04-3': { item: 'Castor with brake, 100 mm', number: 'CS-100B', amount: '52', level: 0.65 },
  'A-01-2': { item: 'Drawer runner, 500 mm', number: 'DR-500', amount: '60', level: 0.5 }, 'A-03-2': { item: 'Lifting column, 650 mm', number: 'AC-650', amount: '12', level: 0.6 }, 'A-04-2': { item: 'Castor, 100 mm', number: 'CS-100', amount: '36', level: 0.45 }, 'A-06-2': { item: 'Hand switch', number: 'HS-4', amount: '19', level: 0.2 },
  'A-01-1': { item: 'Angle bracket', number: 'AB-40', amount: '190', level: 0.95 }, 'A-05-1': { item: 'Table foot, height-adjustable', number: 'TF-H', amount: '30', level: 0.4 }, 'A-06-1': { item: 'Lifting column, 650 mm', number: 'AC-650', amount: '24', level: 1.2 },
  'B-01-1': { item: 'Oak top 1800 x 800', number: 'TO-1800', amount: '5', level: 0.25 }, 'B-02-1': { item: 'Oak top 1500 x 750', number: 'TO-1500', amount: '9', level: 0.45 }, 'B-03-1': { item: 'Beech top 1500 x 750', number: 'TB-1500', amount: '18', level: 0.9 }, 'B-04-1': { item: 'Laminate top, grey', number: 'TL-G', amount: '25', level: 1 }, 'B-05-1': { item: 'Laminate top, white', number: 'TL-W', amount: '22', level: 0.88 },
  'C-01-1': { item: steel, number: 'TU-6060', amount: '180 m', level: 0.9 }, 'C-02-1': { item: 'Steel tube 40 x 40 x 2', number: 'TU-4040', amount: '140 m', level: 0.7 }, 'C-03-1': { item: steel, number: 'TU-6060', amount: '96 m', level: 0.48, state: 'check' },
  'D-02-1': { item: steel, number: 'TU-6060', amount: '160 m', level: 0.8 },
}
const holds: CellState[] = [{ key: 'stock', label: 'Can be taken' }, { key: 'check', label: 'In inspection', icon: 'search', tone: 'warning' }, { key: 'free', label: 'Free place' }]
const rack = (part: string, aisle: string, bays: number, levels: number): CellGroup => ({
  key: aisle, part, label: `Aisle ${aisle}`, columns: bays, across: Array.from({ length: bays }, (_, bay) => String(bay + 1)), down: Array.from({ length: levels }, (_, level) => String(levels - level)),
  cells: Array.from({ length: bays * levels }, (_, index): Cell => {
    const key = `${aisle}-0${(index % bays) + 1}-${levels - Math.floor(index / bays)}`
    const place = stock[key]
    return { key, label: place ? `${key}: ${place.item}, ${place.amount}` : key, text: place?.amount, note: place?.number, level: place?.level ?? 0, state: place ? place.state ?? 'stock' : 'free' }
  }),
})
const hall = [rack('Hall 2', 'A', 6, 3), rack('Hall 2', 'B', 5, 2), rack('Hall 2', 'C', 4, 1), rack('Across the yard', 'D', 4, 1)]
const search = ref('')
const found = computed(() => (search.value.trim() === '' ? null : hall.flatMap(({ cells }) => cells.flatMap(cell => (cell?.label.toLowerCase().includes(search.value.trim().toLowerCase()) ? [cell.key] : [])))))
const bin = ref<string | null>('A-03-2')
const hold = ref<string | null>(null)
const reads = ref<Record<'first' | 'later', 'failed' | 'trying' | 'done'>>({ first: 'failed', later: 'failed' })
function read(which: 'first' | 'later'): void {
  reads.value[which] = 'trying'
  setTimeout(() => { reads.value[which] = 'done' }, 900)
}

const rowStates: CellState[] = [{ key: 'new', label: 'Added' }, { key: 'changed', label: 'Changed', icon: 'pencil', tone: 'info' }, { key: 'double', label: 'There twice', icon: 'copy', tone: 'warning' }, { key: 'refused', label: 'Refused', icon: 'x', tone: 'danger' }]
/** Spread as in a real file: here and there, and a run of rows that somebody pasted twice. */
function stateOfRow(index: number): string {
  if (index >= 301 && index <= 308) return 'double'
  const roll = (index * 7919 + (index * index * 31) % 977) % 1000
  return roll < 11 ? 'refused' : roll < 95 ? 'changed' : 'new'
}
const reasons = ['no item number', 'the amount is no number', 'no such supplier', 'the date is in 2062']
let refused = 0
const imported: CellGroup[] = [{ key: 'rows', cells: Array.from({ length: 480 }, (_, index): Cell => {
  const state = stateOfRow(index)
  return { key: `r${index + 1}`, label: state === 'refused' ? `Row ${index + 1}, ${reasons[refused++ % 4]}` : `Row ${index + 1}`, state }
}) }]
const rowState = ref<string | null>(null)

const runStates: CellState[] = [{ key: 'done', label: 'Done' }, { key: 'stopped', label: 'Stopped', tone: 'warning' }, { key: 'failed', label: 'Failed', tone: 'danger' }]
const runs = (failed: number[], stopped: number[] = [], length = 30): CellGroup[] => [{ key: 'runs', cells: Array.from({ length }, (_, index) => ({ key: String(index), label: `Run ${index + 1}`, state: failed.includes(index) ? 'failed' : stopped.includes(index) ? 'stopped' : 'done' })) }]
const jobs = [
  { name: 'Nightly backup', last: '02:14', faults: 'None', runs: runs([]) }, { name: 'Exchange rates', last: '06:00', faults: '4 failed, 1 stopped', runs: runs([11, 12, 13, 26], [14]) },
  { name: 'Price list to the shop', last: 'Yesterday', faults: '3 failed, 2 stopped', runs: runs([3, 28, 29], [9, 21]) }, { name: 'Stock count, aisle A', last: 'Saturday', faults: '1 stopped', runs: runs([], [2], 6) },
]
const jobColumns: TableColumn[] = [{ key: 'name', label: 'Job' }, { key: 'runs', label: 'Last 30 runs' }, { key: 'faults', label: 'Failed or stopped' }, { key: 'last', label: 'Last run', align: 'end' }]
</script>

<template>
  <section>
    <h2>Old quotes, priced by the new rules</h2>
    <div class="stack">
      <div class="verdict">
        <p>{{ done < 40 ? `${done} of 40 quotes checked` : results === first ? '37 of 40 right, but 2 are newly wrong' : '39 of 40 right, nothing newly wrong' }}</p>
        <Button :disabled="done < 40" @click="again">Correct the rule and check again</Button>
      </div>
      <CellGrid v-model="quote" v-model:state="outcome" label="Quotes" :groups="quotes" :states="outcomes" />
    </div>
  </section>
  <section>
    <h2>Where the lifting columns are, and where there is room</h2>
    <div class="stack">
      <Field label="Find an item or a bin" class="search"><Input v-model="search" name="q" type="search" placeholder="Lifting column" /></Field>
      <CellGrid v-model="bin" v-model:state="hold" label="Bins in hall 2" :groups="hall" :states="holds" :found="found" size="lg" />
    </div>
  </section>
  <section>
    <h2>What became of 480 imported rows</h2>
    <CellGrid v-model:state="rowState" label="Imported rows" :groups="imported" :states="rowStates" size="sm" />
  </section>
  <section>
    <h2>Which job stops again and again</h2>
    <Table :columns="jobColumns" :rows="jobs" row-key="name" caption="Jobs">
      <template #cell-runs="{ row }"><CellGrid show="cells" :label="row.name" :groups="row.runs" :states="runStates" /></template>
    </Table>
  </section>
  <section>
    <h2>Loading, nothing there, not answered</h2>
    <div class="grid">
      <CellGrid label="Quotes" :groups="[]" loading :loading-cells="14" />
      <CellGrid label="Quotes" :groups="[]"><template #empty>No quotes to check yet. Take them from the archive.</template></CellGrid>
      <CellGrid label="Quotes" :groups="reads.first === 'done' ? archive : []" :states="outcomes" :loading="reads.first === 'trying'" :error="reads.first === 'done' ? undefined : 'The quotes could not be read.'" @retry="read('first')" />
      <CellGrid label="Quotes" :groups="archive" :states="outcomes" :loading="reads.later === 'trying'" :error="reads.later === 'done' ? undefined : 'Not updated since 08:52.'" @retry="read('later')" />
    </div>
  </section>
</template>

<style scoped>
.stack { display: grid; gap: var(--ui-space-4); }
.verdict { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3) var(--ui-space-6); }
.stack p { margin: 0; font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.search { max-width: 20rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); gap: var(--ui-space-8); }
</style>
