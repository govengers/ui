<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import Select from '../../Select/Select.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import type { DrivePlan } from '../../agent/types'
import Tour from './Tour.vue'
import { forgetTour, tourSeen } from './tour'

// ---- a workshop's list, and the tour through it ----
interface Repair { id: string; bike: string; owner: string; ready: string }
const repairs = ref<Repair[]>([
  { id: '1182', bike: 'Folding bike, new chain', owner: 'Mehmet Aksoy', ready: '29.12.2026' },
  { id: '1181', bike: 'Child seat, mounting', owner: 'Ida Sommer', ready: '29.12.2026' },
  { id: '1179', bike: 'City bike, wheel out of true', owner: 'Piotr Nowak', ready: '02.01.2027' },
])
const columns: TableColumn[] = [
  { key: 'id', label: 'No.', width: '4.5rem' },
  { key: 'bike', label: 'Bike and work' },
  { key: 'owner', label: 'Owner' },
  { key: 'ready', label: 'Ready', hideOnPhone: true },
]
const days = [{ value: '30.12.2026', label: 'Tomorrow' }, { value: '04.01.2027', label: 'Monday' }, { value: '05.01.2027', label: 'Tuesday' }]

const taking = ref(false)
const entry = reactive({ bike: '', owner: '', ready: '30.12.2026' })
function take(): void {
  repairs.value = [{ id: '1183', ...entry }, ...repairs.value.filter(repair => repair.id !== '1183')]
  taking.value = false
}

const firstRepair: DrivePlan = {
  goal: 'Take in a bike',
  steps: [
    { kind: 'spotlight', target: { selector: '[data-page="demo.repairs"] tbody' }, say: 'Every bike in the workshop, the newest on top.' },
    { kind: 'click', target: { action: 'takeRepair' }, say: 'A bike comes in: press here.' },
    { kind: 'fill', target: { field: 'repairBike' }, value: 'Cargo bike, rear brake', say: 'What kind of bike, and what is wrong with it?' },
    { kind: 'fill', target: { field: 'repairOwner' }, value: 'Johanna Thiele', say: 'Who brought it? We write to them when it is ready.' },
    { kind: 'click', target: { action: 'saveRepair' }, say: 'That is all it takes.' },
    { kind: 'spotlight', target: { selector: '[data-page="demo.repairs"] tbody tr' }, say: 'There it is. The number goes on the tag at the handlebar.' },
  ],
}
const plan = shallowRef<DrivePlan | null>(null)
const acts = ref(false)
function begin(doing = false): void {
  acts.value = doing
  taking.value = false
  Object.assign(entry, { bike: '', owner: '' })
  repairs.value = repairs.value.filter(repair => repair.id !== '1183')
  plan.value = { ...firstRepair }
}
onMounted(() => begin())

// ---- once per person ----
const key = 'demo.repair-search'
const seen = ref(tourSeen(key))
const hint: DrivePlan = { goal: 'Find a repair', steps: [
  { kind: 'fill', target: { field: 'repairSearch' }, value: '1179', say: 'New here: the number on the tag finds the bike.' },
] }
const search = ref('')
const found = computed(() => repairs.value.filter(({ id, owner }) => `${id} ${owner}`.toLowerCase().includes(search.value.trim().toLowerCase())))
const hinting = ref(false)
function forget(): void {
  forgetTour(key)
  seen.value = false
  search.value = ''
}
</script>

<template>
  <section>
    <h2>Taking in the first bike</h2>
    <div class="page" data-page="demo.repairs">
      <div class="bar">
        <Button :disabled="plan !== null" @click="begin()"><template #icon><Icon name="play" /></template>Start the tour</Button>
        <Button variant="primary" data-action="takeRepair" @click="taking = true"><template #icon><Icon name="plus" /></template>Take in a bike</Button>
      </div>
      <Table :columns="columns" :rows="repairs" row-key="id" caption="Repairs" />
    </div>
    <Dialog v-model="taking" title="Take in a bike">
      <form id="repair" class="form" @submit.prevent="take">
        <Field label="Bike and work"><Input v-model="entry.bike" name="repairBike" required /></Field>
        <Field label="Owner"><Input v-model="entry.owner" name="repairOwner" required autocomplete="off" /></Field>
        <Field label="Ready"><Select v-model="entry.ready" name="repairReady" :options="days" /></Field>
      </form>
      <template #actions>
        <Button @click="taking = false">Cancel</Button>
        <Button variant="primary" type="submit" form="repair" data-action="saveRepair">Take in</Button>
      </template>
    </Dialog>
    <Tour :plan="plan" :acts="acts" closing="That was the whole way in. Handing a bike back works the same." @done="plan = null" @close="plan = null" />
  </section>

  <section>
    <h2>The button does the step</h2>
    <Button :disabled="plan !== null" @click="begin(true)"><template #icon><Icon name="play" /></template>Show me with an example</Button>
  </section>

  <section>
    <h2>Once per person</h2>
    <div class="bar beside">
      <Input v-model="search" type="search" name="repairSearch" aria-label="Search repairs" placeholder="Number or owner" class="search" />
      <Button v-if="seen" variant="ghost" @click="forget">Forget that I have seen it</Button>
      <Button v-else :disabled="hinting" @click="hinting = true">Open the page as a new colleague</Button>
    </div>
    <p v-if="search" class="note">{{ found.length === 1 ? `1 bike: ${found[0]!.bike}` : `${found.length} bikes` }}</p>
    <Tour :plan="hinting && !seen ? hint : null" :remember="key" @done="hinting = false; seen = true" @close="hinting = false; seen = true" />
  </section>
</template>

<style scoped>
.page { display: grid; gap: var(--ui-space-4); max-width: 56rem; }
.bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); }
.beside { justify-content: flex-start; }
.form { display: grid; gap: var(--ui-space-4); }
.search { max-width: 20rem; }
.note { margin-block-start: var(--ui-space-3); color: var(--ui-muted); }
</style>
