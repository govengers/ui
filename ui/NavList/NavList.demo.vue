<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import NavList from './NavList.vue'
import { itemsOf, type NavEntry, type NavItem } from './nav'
import Avatar from '../Avatar/Avatar.vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'

const route = useRoute()

// The history of a warehouse assistant: what is new stands out, the rest is quiet.
const chat = (id: string, label: string, more: Partial<NavItem> = {}): NavItem => ({ id, label, to: { query: { chat: id } }, unread: false, ...more })
const history: NavEntry[] = [
  { label: 'Pinned', items: [chat('dock', 'Dock plan for week 1'), chat('returns', 'Rules for damaged returns')] },
  { label: 'Today', items: [
    chat('count', 'Stock count hall 3, differences over 5 units', { unread: true, count: 2 }),
    chat('late', 'Why were three trucks late?', { mark: { icon: 'loader-circle', label: 'Still working' } }),
    chat('labels', 'Reprint the labels of order 20418', { mark: { icon: 'circle-exclamation-point', label: 'Failed: no printer answered', tone: 'danger' } }),
  ] },
  { label: 'Last week', folded: true, items: [
    chat('shift', 'Shift plan over the holidays'), chat('oil', 'Oil change of the two forklifts', { unread: true, count: 1 }),
    chat('tour', 'Shortest tour through hall 1'), chat('pallets', 'Pallet deposit owed to us', { count: 4 }),
  ] },
]
const answers: Record<string, string> = {
  dock: 'Doors 1 to 4 take the inbound trucks until noon, 5 to 8 the parcels.',
  returns: 'Take a photo before you open the box. Over 200 EUR the customer is asked first.',
  count: 'Two places differ by more than 5 units: 3-14-B has 12 fewer than booked, 3-20-A has 8 more.',
  late: 'Reading the gate times of yesterday.',
  labels: 'No printer answered. The labels wait and go out as soon as one is on.',
  shift: 'Eight people from 28.12. to 30.12., four on 31.12.',
  oil: 'Both are due in January. Shall I book Thursday, 07.01.?',
  tour: 'Aisles 2, 5, 4, 7: 410 m instead of 560 m.',
  pallets: 'Four carriers owe 126 pallets together.',
}
/** The one that is open: as the address says, at first the one with something new. */
const open = computed(() => itemsOf(history).find(item => item.id === (route.query['chat'] ?? 'count'))!)

const sections: NavEntry[] = [
  { label: 'Company', icon: 'building-complex', to: { query: { section: 'company' } } },
  { label: 'People and roles', icon: 'users', to: { query: { section: 'people' } }, count: 3 },
  { label: 'Notifications', icon: 'bell', to: { query: { section: 'notifications' } } },
  { label: 'API keys', icon: 'key', to: { query: { section: 'keys' } }, mark: { icon: 'triangle-exclamation-point', label: 'One key ends on Friday', tone: 'warning' } },
  { label: 'Security', icon: 'lock', to: { query: { section: 'security' } } },
]

const colleagues: NavEntry[] = [
  { label: 'Bo Lindqvist', to: { query: { with: 'bo' } }, unread: true, count: 2 },
  { label: 'Aylin Demir', to: { query: { with: 'aylin' } }, unread: false },
  { label: 'Tomasz Wrona', to: { query: { with: 'tomasz' } }, unread: false },
]

const projects = ref<NavEntry[]>([
  { label: 'Projects', items: [{ label: 'New hall in Bremen', to: { query: { project: 'bremen' } } }, { label: 'Scanner replacement', to: { query: { project: 'scanners' } } }] },
])
function add(): void {
  const [group] = projects.value
  if (group && 'items' in group) projects.value = [{ ...group, items: [...group.items, { label: `Untitled ${group.items.length - 1}`, to: { query: { project: `new-${group.items.length}` } } }] }]
}

const areas: NavEntry[] = [
  { label: 'Overview', icon: 'house', to: { query: { area: 'overview' } } },
  { label: 'Orders', icon: 'list', to: { query: { area: 'orders' } }, count: 12 },
  { label: 'Customers', icon: 'users', to: { query: { area: 'customers' } } },
  { label: 'Reports', icon: 'folder', items: [{ label: 'Turnover', to: { query: { area: 'turnover' } } }, { label: 'Delays', to: { query: { area: 'delays' } } }] },
]
const area = computed(() => route.query['area'] ? undefined : itemsOf(areas)[1])
</script>

<template>
  <section>
    <h2>The conversations of an assistant, folded by age</h2>
    <div class="app">
      <div class="side"><NavList :entries="history" label="Conversations" size="sm" :current="open" /></div>
      <div class="main">
        <strong>{{ open.label }}</strong>
        <p>{{ answers[open.id!] }}</p>
      </div>
    </div>
  </section>

  <section>
    <h2>The sections of the settings</h2>
    <div class="column"><NavList :entries="sections" label="Settings" :current="route.query['section'] ? undefined : itemsOf(sections)[1]" /></div>
  </section>

  <section>
    <h2>Colleagues with a picture instead of an icon</h2>
    <div class="column">
      <NavList :entries="colleagues" label="Messages">
        <template #lead="{ item }"><Avatar :name="item.label" size="sm" aria-hidden="true" /></template>
      </NavList>
    </div>
  </section>

  <section>
    <h2>A group with a button that adds to it</h2>
    <div class="column">
      <NavList :entries="projects" label="Projects">
        <template #groupEnd><Button variant="ghost" size="sm" label="New project" @click="add"><template #icon><Icon name="plus" size="sm" /></template></Button></template>
      </NavList>
    </div>
  </section>

  <section>
    <h2>Names under the icons, for a rail and for hands with gloves</h2>
    <div class="shapes">
      <div class="rail"><NavList :entries="areas" label="Areas" shape="rail" :current="area" /></div>
      <div class="tiles"><NavList :entries="areas" label="Areas, large" shape="tiles" :current="area" /></div>
    </div>
  </section>
</template>

<style scoped>
.app { display: grid; grid-template-columns: 17rem minmax(0, 1fr); height: 28rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: hidden; }
.side { padding: var(--ui-space-3); background: var(--ui-bg); border-inline-end: var(--ui-border-width) solid var(--ui-divider); overflow: auto; }
.main { padding: var(--ui-space-6); }
.main p { max-width: 60ch; margin: var(--ui-space-2) 0 0; color: var(--ui-ink-2); }
.column { width: min(100%, 17rem); }
.shapes { display: flex; gap: var(--ui-space-8); }
.rail { width: 5.5rem; }
.tiles { width: 7rem; }
@media (max-width: 40rem) {
  .app { grid-template-columns: minmax(0, 1fr); height: auto; }
  .main { display: none; }
}
</style>
