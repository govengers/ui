<script setup lang="ts">
import { ref } from 'vue'
import Badge from './Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Icon from '../Icon/Icon.vue'

const invoices = [
  { number: '2026-0198', customer: 'Kulturhaus Kranspeicher', total: '4,571.60', state: 'Sent' },
  { number: '2026-0197', customer: 'Bo Li Keramik', total: '386.75', state: 'Paid' },
  { number: '2026-0191', customer: 'Lindqvist Boats', total: '1,240.00', state: '12 days late', late: true },
  { number: '2026-0188', customer: 'Aleksandra Wiśniewska-Kowalczyk', total: '92.40', state: 'Paid' },
  { number: '2026-0184', customer: 'Sundpapir ApS', total: '2,808.11', state: 'Paid' },
]

const colours = [
  { variant: 'danger', word: '12 days late', says: 'Late, failed or refused.' },
  { variant: 'warning', word: 'Due tomorrow', says: 'Waits for somebody: due soon, an answer is missing.' },
  { variant: 'info', word: 'In review', says: 'In work: a person is reading it, or a job runs.' },
  { variant: 'success', word: 'Released', says: 'Good, and worth knowing.' },
  { variant: 'accent', word: 'New', says: 'Chosen, or not seen before.' },
  { variant: 'neutral', word: 'Draft', says: 'Worth knowing, without a judgement.' },
] as const

const steps = [['Draft', 'neutral'], ['In review', 'info'], ['Needs an answer', 'warning'], ['Refused', 'danger'], ['Released', 'success']] as const
const step = ref(1)

/** The heaps of a desk: a press on one says what lies in it. */
const heaps = [
  { name: 'To check', count: 3, label: '3 bills', says: 'Weserpapier, Haas Gummi and Brunner Stahl' },
  { name: 'Late', count: 12, label: '12 bills', variant: 'danger', says: 'The oldest since Nov 4, 2026: Lindqvist Boats' },
  { name: 'Archive', count: 1284, label: '1,284 bills', says: 'From Jan 2, 2019 to today' },
] as const
const heap = ref<string>('To check')

const all = ['Ropes, fenders and deck equipment', 'Printing', 'Kiel', '2027']
const tags = ref([...all])
</script>

<template>
  <section>
    <h2>Only what is late stands out</h2>
    <Card class="list" title="Invoices">
      <table>
        <thead><tr><th>Number</th><th>Customer</th><th class="end">Total €</th><th>State</th></tr></thead>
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
    <dl class="says">
      <div v-for="{ variant, word, says } in colours" :key="variant"><dt><Badge :variant>{{ word }}</Badge></dt><dd>{{ says }}</dd></div>
    </dl>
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
    <h3 class="head">Waiting for you <Badge :count="15" label="15 bills" /></h3>
    <div class="row">
      <Button v-for="{ name, count, label, ...more } in heaps" :key="name" :aria-pressed="heap === name" @click="heap = name">{{ name }}<template #trailing><Badge :count :label :max="999" size="sm" :variant="'variant' in more ? more.variant : undefined" /></template></Button>
    </div>
    <p class="quiet" role="status">{{ heaps.find(({ name }) => name === heap)!.says }}</p>
  </section>
  <section>
    <h2>Beside a title, with a sign, and small in a dense row</h2>
    <h3 class="head">Frame contract 2027 <Badge variant="warning">Due tomorrow</Badge> <Badge plain><template #icon><Icon name="lock" /></template>Locked</Badge></h3>
    <p class="dense"><span>Offer 2026-118, version 3</span><Badge size="sm" variant="info">In review</Badge><Badge plain><template #icon><Icon name="lock" /></template>Locked</Badge></p>
  </section>
  <section>
    <h2>One that can be taken away</h2>
    <div class="row">
      <TransitionGroup tag="div" name="ui-list" class="row row--tags" @before-leave="($event as HTMLElement).inert = true">
        <Badge v-for="tag in tags" :key="tag" removable @remove="tags = tags.filter((each) => each !== tag)">{{ tag }}</Badge>
      </TransitionGroup>
      <Button size="sm" variant="ghost" :disabled="tags.length === all.length" @click="tags = [...all]"><template #icon><Icon name="undo-2" /></template>Put them back</Button>
    </div>
  </section>
  <section>
    <h2>The state changes: the colour goes over</h2>
    <div class="row">
      <Button size="sm" @click="step = (step + 1) % steps.length">Next step</Button>
      <span role="status"><Badge :variant="steps[step]![1]">{{ steps[step]![0] }}</Badge></span>
    </div>
  </section>
  <section>
    <h2>Words too long for their place end in dots, so the whole stands beside them</h2>
    <div class="narrow"><Badge variant="warning">Waits for the signature of both owners</Badge></div>
    <p class="quiet">Both owners have to sign. Kirsten Lund signed on Dec 14, 2026, Per Lindqvist has not.</p>
  </section>
</template>

<style scoped>
.list { max-width: 44rem; }
.list table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.list th { color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
.list :is(th, td) { padding: var(--ui-space-2) var(--ui-space-4) var(--ui-space-2) 0; text-align: start; }
.list :is(th, td):last-child { padding-inline-end: 0; white-space: nowrap; }
.list tbody tr { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.list .end { white-space: nowrap; padding-inline-end: var(--ui-space-8); text-align: end; }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; }
.row + .row { margin-block-start: var(--ui-space-3); }
.says { display: grid; max-width: 32rem; margin: 0; font-size: var(--ui-text-sm); }
.says div { display: grid; grid-template-columns: 7rem 1fr; align-items: baseline; padding-block: var(--ui-space-2); }
.says div + div { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.says dd { margin: 0; color: var(--ui-muted); }
.head { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-2); margin: 0; font-size: var(--ui-text-lg); }
.head > [data-plain] { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.head + .row { margin-block-start: var(--ui-space-3); }
.quiet { margin: var(--ui-space-3) 0 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.dense { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); margin: var(--ui-space-3) 0 0; font-size: var(--ui-text-sm); }
.row--tags { position: relative; gap: var(--ui-space-2); min-width: 0; max-width: 30rem; }
.row--tags > * { max-width: 12rem; }
.states { display: grid; max-width: 20rem; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.states li { display: grid; grid-template-columns: 1fr 6rem; align-items: baseline; padding-block: var(--ui-space-2); }
.states li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.narrow { max-width: 14rem; }
@media (max-width: 30rem) {
  .list :is(th, td):first-child { display: none; }
  .list .end { padding-inline-end: var(--ui-space-5); }
}
</style>
