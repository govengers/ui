<script setup lang="ts">
import { ref } from 'vue'
import Avatar from './Avatar.vue'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import aylin from '@/faces/aylin-demir.webp'
import jonas from '@/faces/jonas-kraus.webp'
import mei from '@/faces/mei-lin.webp'
import samuel from '@/faces/samuel-osei.webp'

const crew = [
  { name: 'Aylin Demir', role: 'Site manager, since 07:10 in Kiel', src: aylin, status: 'online' },
  { name: 'Jonas Kraus', role: 'Glazier, on a call until 11:30', src: jonas, status: 'busy' },
  { name: 'Ingrid Solberg', role: 'Purchasing, back on Jan 4, 2027', src: undefined, status: 'offline' },
  { name: 'Mei Lin', role: 'Workshop, since 06:55 in Rendsburg', src: mei, status: 'online' },
  { name: 'Nora Berg', role: 'Driver, on the road to Eckernförde', src: undefined, status: 'busy' },
] as const

/** Titles, "van" and the legal form are no names; other scripts have their own first letters. */
const names = [
  { name: 'Dr. Anna van der Meer' }, { name: 'Müller & Söhne GmbH & Co. KG', kind: 'company' }, { name: 'Émile Zola Durand' },
  { name: 'Weber, Karin' }, { name: '王小明' }, { name: 'ليلى حداد' },
] as const

const offer = [
  { name: 'Mei Lin', src: mei, kind: 'person', icon: undefined, what: 'Changed position 4 at 09:12' },
  { name: 'Invoice reader', src: undefined, kind: 'agent', icon: 'receipt-text', what: 'Compared it with the order at 09:14' },
  { name: 'Brightwater Labs', src: undefined, kind: 'company', icon: undefined, what: 'Sent its price on Dec 21, 2026' },
] as const

const unknown = [
  { shown: 'Tim Vogt', name: 'Tim Vogt', kind: 'person', icon: undefined, what: 'His picture did not load' },
  { shown: 'Lindqvist Boats', name: 'Lindqvist Boats', kind: 'company', icon: undefined, what: 'Neither did its logo' },
  { shown: 'Unknown caller', name: '', kind: 'person', icon: undefined, what: 'Rang at 08:52, left no name' },
  { shown: 'Unknown sender', name: '', kind: 'company', icon: undefined, what: 'A delivery note without a letterhead' },
  { shown: 'Support', name: 'Support', kind: 'person', icon: 'inbox', what: 'An address that several people read' },
] as const

const sizes = ['xs', 'sm', 'md', 'lg'] as const
const uses = { xs: 'In a line of text', sm: 'In a table, on a card', md: 'In a list, beside two lines', lg: 'At the head of a profile' }

const presence = ref<'online' | 'busy' | 'offline'>('online')
const statuses = [{ value: 'online', label: 'Online' }, { value: 'busy', label: 'Busy' }, { value: 'offline', label: 'Offline' }]
</script>

<template>
  <section>
    <h2>Beside a name</h2>
    <ul class="people">
      <li v-for="{ name, role, src, status } in crew" :key="name">
        <Avatar :name :src :status aria-hidden="true" />
        <span><strong>{{ name }}</strong><small>{{ role }}</small><span class="ui-visually-hidden">{{ statuses.find(({ value }) => value === status)!.label }}</span></span>
      </li>
    </ul>
  </section>
  <section>
    <h2>A person is round, a company and an agent are square</h2>
    <ul class="people">
      <li v-for="{ name, src, kind, icon, what } in offer" :key="name">
        <Avatar :name :src :kind :icon aria-hidden="true" />
        <span><strong>{{ name }}</strong><small>{{ what }}</small></span>
      </li>
    </ul>
  </section>
  <section>
    <h2>The letters come from the name, also from a difficult one</h2>
    <ul class="names">
      <li v-for="person in names" :key="person.name"><Avatar v-bind="person" size="sm" aria-hidden="true" />{{ person.name }}</li>
    </ul>
  </section>
  <section>
    <h2>Four sizes</h2>
    <dl class="sizes">
      <template v-for="size in sizes" :key="size">
        <dt><code>{{ size }}</code></dt>
        <dd class="row"><Avatar name="Jonas Kraus" :src="jonas" :size /><Avatar name="Nora Berg" :size /><Avatar name="Brightwater Labs" kind="company" :size /><Avatar name="Assistant" kind="agent" :size /></dd>
        <dd class="use">{{ uses[size] }}</dd>
      </template>
    </dl>
  </section>
  <section>
    <h2>Presence: a dot, a dot with a bar, a ring</h2>
    <SegmentedControl v-model="presence" label="Presence" :options="statuses" />
    <div class="pairs">
      <div class="row"><Avatar v-for="size in sizes" :key="size" name="Samuel Osei" :src="samuel" :size="size" :status="presence" /></div>
      <div class="row"><Avatar v-for="size in sizes" :key="size" name="Nora Berg" :size="size" :status="presence" /></div>
    </div>
  </section>
  <section>
    <h2>On any ground</h2>
    <div class="row grounds">
      <span><Avatar name="Nora Berg" status="online" />A chosen row</span>
      <span><Avatar name="Mei Lin" :src="mei" status="busy" />A dark bar</span>
      <span><Avatar name="Paul Holt" status="offline" />The page</span>
    </div>
  </section>
  <section>
    <h2>A picture that fails, and nobody known</h2>
    <ul class="people">
      <li v-for="{ shown, name, kind, icon, what } in unknown" :key="shown">
        <Avatar :name :kind :icon :src="name && !icon ? '/does-not-exist.webp' : undefined" aria-hidden="true" />
        <span><strong>{{ shown }}</strong><small>{{ what }}</small></span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.people { display: grid; gap: var(--ui-space-4); max-width: 24rem; margin: 0; padding: 0; list-style: none; }
.people li { display: flex; align-items: center; gap: var(--ui-space-3); }
.people li > span:last-child { display: grid; min-width: 0; }
.people strong { font-weight: var(--ui-weight-medium); }
.people small { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-4); align-items: center; }
.pairs { margin-top: var(--ui-space-4); }
.pairs { display: flex; flex-wrap: wrap; gap: var(--ui-space-4) var(--ui-space-8); }
.pairs > .row { flex-wrap: nowrap; margin: 0; }
.names { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--ui-space-3) var(--ui-space-6); max-width: 40rem; margin: 0; padding: 0; list-style: none; }
.names li { display: flex; align-items: center; gap: var(--ui-space-3); min-width: 0; overflow-wrap: anywhere; }
.sizes { display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: center; gap: var(--ui-space-4) var(--ui-space-5); margin: 0; }
.sizes dd { margin: 0; }
.use { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (width < 30rem) {
  .sizes { grid-template-columns: auto minmax(0, 1fr); }
  .use { grid-column: 2; margin-block-start: calc(-1 * var(--ui-space-3)); }
}
.grounds > span { display: inline-flex; align-items: center; gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-control); font-size: var(--ui-text-sm); }
.grounds > :nth-child(1) { background: var(--ui-selected); color: var(--ui-on-selected); }
/* What stands on it takes its night colours, as in the frame of an application. */
.grounds > :nth-child(2) { color-scheme: var(--ui-chrome-scheme); background: var(--ui-chrome); color: var(--ui-on-chrome); }
</style>
