<script setup lang="ts">
import { ref } from 'vue'
import Badge from './Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Icon from '../Icon/Icon.vue'

const invoices = [
  { number: '2026-0198', customer: 'Kulturhaus Kranspeicher', total: '4.571,60', state: 'Sent' },
  { number: '2026-0197', customer: 'Bo Li Keramik', total: '386,75', state: 'Paid' },
  { number: '2026-0191', customer: 'Lindqvist Boats', total: '1.240,00', state: '12 days late', late: true },
  { number: '2026-0188', customer: 'Aleksandra Wiśniewska-Kowalczyk', total: '92,40', state: 'Paid' },
  { number: '2026-0184', customer: 'Sundpapir ApS', total: '2.808,11', state: 'Paid' },
]

const steps = [['Draft', 'neutral'], ['In review', 'info'], ['Needs an answer', 'warning'], ['Refused', 'danger'], ['Released', 'success']] as const
const step = ref(1)

const all = ['Frame contract', 'Printing', 'Kiel', '2027']
const tags = ref([...all])
</script>

<template>
  <section>
    <h2>Only what is late stands out</h2>
    <Card class="list" title="Invoices">
      <table>
        <thead><tr><th>Number</th><th>Customer</th><th class="end">Total</th><th>State</th></tr></thead>
        <tbody>
          <tr v-for="{ number, customer, total, state, late } in invoices" :key="number">
            <td>{{ number }}</td>
            <td>{{ customer }}</td>
            <td class="end">{{ total }}</td>
            <td><Badge :variant="late ? 'danger' : 'neutral'" :plain="!late">{{ state }}</Badge></td>
          </tr>
        </tbody>
      </table>
    </Card>
  </section>
  <section>
    <h2>What each colour says</h2>
    <div class="row">
      <Badge>Draft</Badge>
      <Badge variant="info">In review</Badge>
      <Badge variant="success">Released</Badge>
      <Badge variant="warning">Due tomorrow</Badge>
      <Badge variant="danger">12 days late</Badge>
      <Badge variant="accent">New</Badge>
      <Badge><template #icon><Icon name="lock" /></template>Locked</Badge>
    </div>
    <div class="row">
      <Badge size="sm">Draft</Badge>
      <Badge size="sm" variant="info">In review</Badge>
      <Badge size="sm" variant="success">Released</Badge>
      <Badge size="sm" variant="warning">Due tomorrow</Badge>
      <Badge size="sm" variant="danger">12 days late</Badge>
      <Badge size="sm" variant="accent">New</Badge>
      <Badge size="sm"><template #icon><Icon name="lock" /></template>Locked</Badge>
    </div>
  </section>
  <section>
    <h2>In a list where every row has a state: a dot and the word</h2>
    <ul class="states">
      <li>Night shift <Badge plain dot variant="info">Running</Badge></li>
      <li>Stocktaking <Badge plain dot>Waiting</Badge></li>
      <li>Price update <Badge plain dot variant="success">Done</Badge></li>
      <li>Label printer <Badge plain dot variant="danger">Stopped</Badge></li>
    </ul>
  </section>
  <section>
    <h2>A number, read out as a sentence</h2>
    <div class="row">
      <Button>To check<template #trailing><Badge :count="3" label="3 bills" size="sm" /></template></Button>
      <Button>Late<template #trailing><Badge :count="12" label="12 bills" size="sm" variant="danger" /></template></Button>
      <Button>Archive<template #trailing><Badge :count="1284" :max="999" label="1,284 bills" size="sm" /></template></Button>
      <Badge :count="7" />
      <Badge :count="148" variant="accent" />
      <Badge :count="1284" />
    </div>
  </section>
  <section>
    <h2>One that can be taken away</h2>
    <div class="row">
      <TransitionGroup tag="div" name="ui-list" class="row row--tags">
        <Badge v-for="tag in tags" :key="tag" removable @remove="tags = tags.filter((each) => each !== tag)">{{ tag }}</Badge>
      </TransitionGroup>
      <Button size="sm" variant="ghost" :disabled="tags.length === all.length" @click="tags = [...all]"><template #icon><Icon name="undo-2" /></template>Put them back</Button>
    </div>
  </section>
  <section>
    <h2>The state changes: the colour goes over</h2>
    <div class="row">
      <Badge :variant="steps[step]![1]">{{ steps[step]![0] }}</Badge>
      <Button size="sm" @click="step = (step + 1) % steps.length">Next step</Button>
    </div>
  </section>
  <section>
    <h2>A name longer than its place stays on one line</h2>
    <div class="narrow"><Badge>Frame contract for ropes, fenders and deck equipment</Badge></div>
    <div class="narrow"><Badge removable>Frame contract for ropes, fenders and deck equipment</Badge></div>
  </section>
</template>

<style scoped>
.list { max-width: 44rem; --ui-badge-hang: var(--ui-space-2); }
.list table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.list th { color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
.list :is(th, td) { padding: var(--ui-space-2) var(--ui-space-4) var(--ui-space-2) 0; text-align: start; }
.list :is(th, td):last-child { padding-inline-end: 0; white-space: nowrap; }
.list tbody tr { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.list .end { padding-inline-end: var(--ui-space-8); text-align: end; }
tbody tr { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; }
.row + .row { margin-block-start: var(--ui-space-3); }
.row--tags { position: relative; gap: var(--ui-space-2); }
.states { display: grid; max-width: 20rem; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.states li { display: grid; grid-template-columns: 1fr 6rem; align-items: baseline; padding-block: var(--ui-space-2); }
.states li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.narrow { max-width: 14rem; }
.narrow + .narrow { margin-block-start: var(--ui-space-3); }
@media (max-width: 30rem) {
  .list :is(th, td):first-child { display: none; }
  .list .end { padding-inline-end: var(--ui-space-5); }
}
</style>
