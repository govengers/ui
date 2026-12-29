<script setup lang="ts">
import Card from '../Card/Card.vue'
import Disclosure from '../Disclosure/Disclosure.vue'
import AvatarGroup, { type AvatarPerson } from './AvatarGroup.vue'
import aylin from '@/faces/aylin-demir.webp'
import jonas from '@/faces/jonas-kraus.webp'
import mei from '@/faces/mei-lin.webp'
import samuel from '@/faces/samuel-osei.webp'

const crew: AvatarPerson[] = [
  { name: 'Aylin Demir', src: aylin, detail: 'Site manager' },
  { name: 'Jonas Kraus', src: jonas, detail: 'Glazier' },
  { name: 'Nora Berg', detail: 'Driver, crane' },
  { name: 'Samuel Osei', src: samuel, detail: 'Glazier' },
  { name: 'Tim Vogt', detail: 'Apprentice, second year' },
  { name: 'Ingrid Solberg', detail: 'Purchasing' },
]

const jobs = [
  { day: 'Jan 6, 2027', what: 'Roof glazing, hall 2', where: 'Kulturhaus Kranspeicher', crew },
  { day: 'Jan 7, 2027', what: 'Side panes, both boats', where: 'Lindqvist Boats', crew: [crew[3]!, crew[2]!, crew[4]!] },
  { day: 'Jan 11, 2027', what: 'Measuring the showroom', where: 'Bo Li Keramik', crew: [crew[0]!] },
  { day: 'Jan 14, 2027', what: 'Door closer, side entrance', where: 'Sundpapir ApS', crew: [] },
]

const reading: AvatarPerson[] = [
  { name: 'Mei Lin', src: mei, status: 'online', detail: 'Changes position 4' },
  { name: 'Jonas Kraus', src: jonas, status: 'busy', detail: 'On a call until 11:30' },
  { name: 'Invoice reader', kind: 'agent', icon: 'receipt-text', status: 'online', detail: 'Compares it with the order' },
  { name: 'Ingrid Solberg', status: 'offline', detail: 'Read it on Dec 22, 2026' },
]

const suppliers: AvatarPerson[] = ['Brightwater Labs', 'Kulturhaus Kranspeicher', 'Sundpapir ApS', 'Müller & Söhne GmbH & Co. KG', 'Lindqvist Boats'].map(name => ({ name, kind: 'company' }))
const first = ['Lea', 'Omar', 'Eva', 'Max', 'Karin', 'Bo', 'Anna', 'Henrik', 'Sofia', 'Per', 'Ida', 'Yusuf', 'Marta', 'Jens', 'Priya', 'Emil', 'Rosa', 'Tom', 'Agnes', 'Viktor', 'Nele', 'Hugo']
const last = ['Weber', 'Holt', 'Wu', 'Kowalczyk', 'Lund', 'Aydin', 'Moreau', 'Falk', 'Ruiz', 'Thomsen', 'Brandt', 'Seidel', 'Okafor', 'Petersen', 'Novak', 'Rossi', 'Hansen', 'Iyer', 'Vogel', 'Marques', 'Jansen', 'Lindgren', 'Bauer', 'Costa', 'Dubois', 'Krause', 'Nilsen', 'Sato', 'Ebert', 'Tanaka', 'Winter', 'Yilmaz', 'Horvat', 'Clausen', 'Pohl']
/** 22 and 35 have no common part: 132 different people. The five of the shift first, then all by family name, to find one. */
const everybody = Array.from({ length: 132 }, (_, n) => ({ name: `${first[n % 22]!} ${last[n % 35]!}`, family: last[n % 35]! }))
const staff: AvatarPerson[] = [...everybody.slice(0, 5), ...everybody.slice(5).sort((a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name))]
const sizes = ['xs', 'sm', 'md', 'lg'] as const
const uses = { xs: 'In a line of text', sm: 'In a table, on a card', md: 'At the head of a job', lg: 'On a page of its own' }
</script>

<template>
  <section>
    <h2>Who goes there</h2>
    <Card class="jobs" title="Jobs in January">
      <ul>
        <li v-for="{ day, what, where, crew: people } in jobs" :key="day">
          <time>{{ day }}</time>
          <span><strong>{{ what }}</strong><small>{{ where }}</small></span>
          <AvatarGroup :people label="Crew" />
        </li>
      </ul>
    </Card>
  </section>
  <section>
    <h2>As many as you like: 132 have read the safety briefing</h2>
    <AvatarGroup :people="staff" label="Has read the safety briefing" size="md" :max="6" />
  </section>
  <section>
    <h2>Four sizes</h2>
    <dl class="sizes">
      <template v-for="size in sizes" :key="size">
        <dt><code>{{ size }}</code></dt>
        <dd><AvatarGroup :people="crew" label="Crew" :size="size" /></dd>
        <dd class="use">{{ uses[size] }}</dd>
      </template>
    </dl>
  </section>
  <section>
    <h2>People, agents and companies, with their presence in the list</h2>
    <div class="row">
      <AvatarGroup :people="reading" label="In this offer now" size="md" />
      <AvatarGroup :people="suppliers" label="Asked for a price" size="md" />
    </div>
  </section>
  <section>
    <h2>On any ground</h2>
    <div class="row grounds">
      <span><AvatarGroup :people="crew" label="Crew" size="md" />A chosen row</span>
      <span><AvatarGroup :people="reading" label="In this offer now" size="md" />A dark bar</span>
    </div>
  </section>
  <section>
    <h2>Within something that is pressed as a whole</h2>
    <div class="opens">
      <Disclosure v-for="{ what, crew: people } in jobs.slice(0, 3)" :key="what" :label="what">
        <template #hint><AvatarGroup :people label="Crew" static /></template>
        <ul><li v-for="{ name, detail } in people" :key="name">{{ name }}, <span class="use">{{ detail }}</span></li></ul>
      </Disclosure>
    </div>
  </section>
</template>

<style scoped>
.jobs { max-width: 44rem; }
.jobs ul { display: grid; margin: 0; padding: 0; list-style: none; }
.jobs li { display: grid; grid-template-columns: minmax(5.5rem, auto) 1fr auto; align-items: center; column-gap: var(--ui-space-5); padding-block: var(--ui-space-3); font-size: var(--ui-text-sm); }
.jobs li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.jobs li:last-child { padding-block-end: 0; }
.jobs time, .jobs small { color: var(--ui-muted); }
.jobs time { font-variant-numeric: tabular-nums; }
.jobs li > span:nth-child(2) { display: grid; }
.jobs strong { font-weight: var(--ui-weight-medium); }
.jobs small { font-size: inherit; }
@media (width < 30rem) {
  .jobs li { grid-template-columns: minmax(0, 1fr) auto; overflow-wrap: anywhere; }
  .jobs time { grid-column: 1 / -1; }
}
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-4) var(--ui-space-6); }
.sizes { display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: center; gap: var(--ui-space-6) var(--ui-space-5); margin: 0; }
.sizes dd { margin: 0; }
.use { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (width < 30rem) {
  .sizes { grid-template-columns: auto minmax(0, 1fr); }
  .use { grid-column: 2; margin-block-start: calc(-1 * var(--ui-space-4)); }
}
.grounds > span { display: inline-flex; align-items: center; gap: var(--ui-space-4); padding: var(--ui-space-3) var(--ui-space-4); border-radius: var(--ui-radius-control); font-size: var(--ui-text-sm); }
.grounds > :nth-child(1) { background: var(--ui-selected); color: var(--ui-on-selected); }
/* What stands on it takes its night colours, as in the frame of an application. */
.grounds > :nth-child(2) { color-scheme: var(--ui-chrome-scheme); background: var(--ui-chrome); color: var(--ui-on-chrome); }
.opens { max-width: 36rem; }
.opens ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
</style>
