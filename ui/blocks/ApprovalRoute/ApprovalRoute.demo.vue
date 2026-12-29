<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import ApprovalRoute from './ApprovalRoute.vue'
import { waitingFor, type RoutePerson, type RouteStep } from './route'
import Button from '../../Button/Button.vue'
import Table from '../../Table/Table.vue'
import { dueIn } from '../../due'
import { useNow } from '../../now'

const ago = (days: number, clock = '09:12'): string => {
  const [hours = 0, minutes = 0] = clock.split(':').map(Number)
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}
const on = (days: number): string => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// A new forklift: checked, agreed by two who both have to, then signed.
const forklift = ref<RouteStep[]>([
  { title: 'Budget', people: [{ name: 'Lena Ostrowski', answer: 'approved', at: ago(5, '10:31'), comment: 'It is in the budget for hall 2. The dealer takes the old one back for 4,180 EUR.' }] },
  { people: [{ name: 'Tomasz Wrona', answer: 'approved', at: ago(4, '07:48') }, { name: 'Mira Hoffmann', handedFrom: { name: 'Henrik Falk', reason: 'on holiday until Friday', at: ago(3, '16:05') } }] },
  { people: [{ name: 'Ruth Zellmer' }] },
])
const answered = computed(() => waitingFor(forklift.value)[0])
const route = ref<HTMLElement | null>(null)
async function answer(answer: 'approved' | 'sentBack', comment?: string): Promise<void> {
  const person = answered.value
  forklift.value = forklift.value.map((step) => ({ ...step, people: step.people.map((each) => (each === person ? { ...each, answer, at: new Date().toISOString(), comment } : each)) }))
  await nextTick()
  if (!answered.value) route.value?.focus()
}
function remind(person: RoutePerson): void {
  forklift.value = forklift.value.map((step) => ({ ...step, people: step.people.map((each) => (each === person ? { ...each, remindedAt: new Date().toISOString() } : each)) }))
}

const meter: RouteStep[] = [
  { people: [{ name: 'Bo Li', answer: 'approved', at: ago(6) }] },
  { people: [{ name: 'Aylin Demir', answer: 'sentBack', at: ago(1, '16:20'), comment: 'The meter reading for hall 3 is missing. Without it, 1,180 kWh are unaccounted for.' }] },
  { people: [{ name: 'Ruth Zellmer' }] },
]
const pool: RouteStep[] = [
  { people: [{ name: 'Lena Ostrowski' }, { name: 'Jonas Eide' }, { name: 'Bo Li' }], need: 'one' },
  { people: [{ name: 'Ruth Zellmer' }] },
]
const done = (name: string, days: number): RoutePerson => ({ name, answer: 'approved', at: ago(days) })
interface Row { id: string; what: string; steps: RouteStep[]; due: string; asked: string; by?: { name: string } }
const rows = computed<Row[]>(() => [
  { id: 'r1', what: 'Lease of hall 4', asked: ago(8), due: on(-2), steps: [{ people: [done('Lena Ostrowski', 8)] }, { people: [{ name: 'Henrik Falk' }] }, { people: [{ name: 'Ruth Zellmer' }] }] },
  { id: 'r2', what: 'Forklift, electric, 1.6 t', asked: ago(6, '14:02'), due: on(1), steps: forklift.value, by: { name: 'Bo Li' } },
  { id: 'r3', what: 'Electricity, November', asked: ago(6, '08:40'), due: on(5), steps: meter, by: { name: 'Jonas Eide' } },
  { id: 'r4', what: 'Safety instructions, version 7', asked: ago(6), due: on(12), steps: ['Lena Ostrowski', 'Tomasz Wrona', 'Aylin Demir', 'Jonas Eide', 'Bo Li'].map((name, index): RouteStep => ({ people: [done(name, 5 - index)] })).concat([{ people: [{ name: 'Mira Hoffmann' }] }, { people: [{ name: 'Ruth Zellmer' }] }]) },
  { id: 'r5', what: 'Cleaning, second half-year', asked: ago(9), due: on(1), steps: [{ people: [done('Jonas Eide', 7)] }, { people: [done('Ruth Zellmer', 6)] }] },
])
const now = useNow()
const columns = [{ key: 'what', label: 'Request' }, { key: 'waits', label: 'Waiting for' }, { key: 'route', label: 'Route' }, { key: 'due', label: 'Deadline', align: 'end' as const }]
</script>

<template>
  <section>
    <h2>A new forklift, one approval still to come in the second step</h2>
    <div ref="route" tabindex="-1"><ApprovalRoute :steps="forklift" :asked-by="{ name: 'Bo Li' }" :asked-at="ago(6, '14:02')" :due="on(1)">
      <template #actions="{ person }"><Button size="sm" data-action="remindApprover" :disabled="person.remindedAt !== undefined" @click="remind(person)">Remind</Button></template>
    </ApprovalRoute></div>
    <div v-if="answered" class="answers">
      <Button size="sm" @click="answer('approved')">Approve as {{ answered.name }}</Button>
      <Button size="sm" @click="answer('sentBack', 'Please add a quote from a second dealer.')">Send back as {{ answered.name }}</Button>
    </div>
  </section>
  <section>
    <h2>In a table: overdue, waiting, sent back, a long route, finished</h2>
    <Table :rows="rows" :columns="columns" row-key="id" caption="Open approvals">
      <template #cell-route="{ row }"><ApprovalRoute compact :steps="row.steps" :asked-by="row.by" :asked-at="row.asked" :due="row.due" /></template>
      <template #cell-waits="{ row }">{{ waitingFor(row.steps, row.by).map(({ name }) => name).join(', ') || 'Nobody' }}</template>
      <template #cell-due="{ row }"><span v-if="waitingFor(row.steps, row.by).length > 0" class="until" :data-late="dueIn(row.due, 'en', now).state === 'late' || undefined">due {{ dueIn(row.due, 'en', now).text }}</span><span v-else class="until">approved</span></template>
    </Table>
  </section>
  <section>
    <h2>Sent back, and one of three is enough</h2>
    <div class="two">
      <ApprovalRoute :steps="meter" :asked-by="{ name: 'Jonas Eide' }" :asked-at="ago(6, '08:40')" :due="on(5)" />
      <ApprovalRoute :steps="pool" :asked-by="{ name: 'Mira Hoffmann' }" :asked-at="ago(8, '11:15')" :due="on(-2)" />
    </div>
  </section>
</template>

<style scoped>
.answers { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-5); }
.until { color: var(--ui-ink-2); white-space: nowrap; }
.until[data-late] { color: var(--ui-danger); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--ui-space-8); }
</style>
