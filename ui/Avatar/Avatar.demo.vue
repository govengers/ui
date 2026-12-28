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
  { name: 'Ingrid Solberg', role: 'Purchasing, back on 04.01.2027', src: undefined, status: 'offline' },
  { name: 'Mei Lin', role: 'Workshop, since 06:55 in Rendsburg', src: mei, status: 'online' },
  { name: 'Nora Berg', role: 'Driver, on the road to Eckernförde', src: undefined, status: 'busy' },
] as const

const sizes = ['xs', 'sm', 'md', 'lg'] as const
const names = ['Aylin Demir', 'Jonas Kraus', 'Ingrid Solberg', 'Paul Holt', 'Nora Berg', 'Dr. Anna van der Meer', 'Bo Li', 'Émile Zola Durand', '王小明', 'ليلى حداد']
const firms = ['Kulturhaus Kranspeicher', 'Brightwater Labs', 'Brightwater Logistics GmbH', 'Müller & Söhne GmbH & Co. KG']

const presence = ref<'online' | 'busy' | 'offline'>('online')
const statuses = [{ value: 'online', label: 'Online' }, { value: 'busy', label: 'Busy' }, { value: 'offline', label: 'Offline' }]
</script>

<template>
  <section>
    <h2>Beside a name</h2>
    <ul class="people">
      <li v-for="{ name, role, src, status } in crew" :key="name">
        <Avatar :name :src :status />
        <span><strong>{{ name }}</strong><small>{{ role }}</small></span>
      </li>
    </ul>
  </section>
  <section>
    <h2>The same person has the same ground everywhere</h2>
    <div v-for="size in sizes" :key="size" class="row row--people">
      <Avatar v-for="name in names" :key="name" :name="name" :size="size" />
    </div>
  </section>
  <section>
    <h2>A person is round, a company and an agent are square</h2>
    <div class="row">
      <Avatar v-for="firm in firms" :key="firm" :name="firm" kind="company" />
      <Avatar name="Invoice reader" kind="agent" icon="receipt" />
      <Avatar name="Assistant" kind="agent" />
    </div>
    <div class="pairs">
      <div class="row"><Avatar v-for="size in sizes" :key="size" name="Brightwater Labs" kind="company" :size="size" /></div>
      <div class="row"><Avatar v-for="size in sizes" :key="size" name="Assistant" kind="agent" :size="size" status="online" /></div>
    </div>
  </section>
  <section>
    <h2>Presence: a dot, a dot with a bar, a ring</h2>
    <SegmentedControl v-model="presence" label="Status of Samuel Osei" :options="statuses" />
    <div class="pairs">
      <div class="row"><Avatar v-for="size in sizes" :key="size" name="Samuel Osei" :src="samuel" :size="size" :status="presence" /></div>
      <div class="row"><Avatar v-for="size in sizes" :key="size" name="Nora Berg" :size="size" :status="presence" /></div>
    </div>
    <div class="row grounds">
      <span><Avatar name="Nora Berg" status="online" />A chosen row</span>
      <span><Avatar name="Mei Lin" :src="mei" status="busy" />The bar on the side</span>
      <span><Avatar name="Paul Holt" status="offline" />The page</span>
    </div>
  </section>
  <section>
    <h2>A picture that fails, nobody known</h2>
    <div class="row">
      <Avatar name="Tim Vogt" src="/does-not-exist.webp" />
      <Avatar name="Lindqvist Boats" kind="company" src="/does-not-exist.webp" />
      <Avatar name="" />
      <Avatar name="" kind="company" />
      <Avatar name="Support" icon="inbox" />
    </div>
  </section>
</template>

<style scoped>
.people { display: grid; gap: var(--ui-space-4); max-width: 24rem; margin: 0; padding: 0; list-style: none; }
.people li { display: flex; align-items: center; gap: var(--ui-space-3); }
.people li > span:last-child { display: grid; min-width: 0; }
.people strong { font-weight: var(--ui-weight-medium); }
.people small { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-4); align-items: center; }
.row:not(:first-of-type), .pairs, .grounds { margin-top: var(--ui-space-4); }
.pairs { display: flex; flex-wrap: wrap; gap: var(--ui-space-4) var(--ui-space-8); }
.pairs > .row { flex-wrap: nowrap; margin: 0; }
/* Ten in one line, or five and five: nobody stands alone in the last line. */
@media (width < 40rem) { .row--people { display: grid; grid-template-columns: repeat(auto-fill, minmax(3.5rem, 1fr)); max-width: 22rem; } }
.grounds > span { display: inline-flex; align-items: center; gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-control); font-size: var(--ui-text-sm); }
.grounds > :nth-child(1) { background: var(--ui-selected); color: var(--ui-on-selected); }
.grounds > :nth-child(2) { background: var(--ui-chrome); color: var(--ui-on-chrome); }
</style>
