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
    chat('count', 'Stock count in hall 3'),
    chat('late', 'Why were three trucks late?', { mark: { icon: 'clock', label: 'Still working' } }),
    chat('labels', 'Labels of order 20418', { unread: true, mark: { icon: 'circle-exclamation-point', label: 'Failed: no printer answered', tone: 'danger' } }),
  ] },
  { label: 'Last week', folded: true, items: [
    chat('shift', 'Shift plan over the holidays'), chat('oil', 'Oil change of the two forklifts', { unread: true, count: 1 }),
    chat('tour', 'Shortest tour through hall 1'), chat('pallets', 'Pallet deposit owed to us', { count: 4 }),
  ] },
]
const talks: Record<string, string[]> = {
  dock: ['Which doors take the trucks next week?', 'Doors 1 to 4 take the inbound trucks until noon, 5 to 8 the parcels. On Wednesday door 3 is closed for the service.'],
  returns: ['What do I do with a box that arrives crushed?', 'Take a photo before you open it, then count. Over 200 euros the customer is asked first, below that you decide.'],
  count: ['Which places in hall 3 differ by more than five units?', 'Two of 64. 3-14-B has 12 mooring lines fewer than booked, 3-20-A has 8 fenders more.', 'Who counted them?', 'Lotte, both at 16:40. The shelves stand side by side, so eight of the twelve may have been put one place too far. Shall I ask for a second count of the two?'],
  late: ['Why were three trucks late this morning?', 'Reading the gate times of the last two days.'],
  labels: ['Print the labels of order 20418 again.', 'No printer answered. The eight labels wait and go out as soon as one is on.'],
  shift: ['Who works between Christmas and New Year?', 'Eight people until Wednesday, four on Thursday. On Friday the halls are closed.'],
  oil: ['When is the next service due?', 'Both forklifts in January. The workshop has room on the 7th: shall I book it?'],
  tour: ['In which order do I pick order 20431?', 'Aisles 2, 5, 4, 7. That is 410 m instead of 560 m.'],
  pallets: ['Who owes us pallets?', 'Four carriers, 126 pallets together. The oldest are from October.'],
}
/** The one that is open: as the address says, at first the stock count. */
const open = computed(() => {
  const all = itemsOf(history)
  return all.find(item => item.id === route.query['chat']) ?? all.find(item => item.id === 'count')!
})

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
  { label: 'Lotte Vermeer', to: { query: { with: 'lotte' } }, unread: false },
]

const names = ['Labels in two languages', 'Night shift trial', 'Second packing table']
const projects = ref(['New hall in Bremen', 'Scanner replacement'])
const folders = computed<NavEntry[]>(() => [
  { label: 'Projects', items: projects.value.map(label => ({ label, to: { query: { project: label } } })) },
  { label: 'Archive', folded: true, items: [{ label: 'Move to hall 3', to: { query: { project: 'move' } } }, { label: 'Pick by light', to: { query: { project: 'light' } } }] },
])
const add = (): void => { projects.value = [...projects.value, names[projects.value.length - 2] ?? `Project ${projects.value.length + 1}`] }

const areas: NavEntry[] = [
  { label: 'Orders', icon: 'list', to: { query: { area: 'orders' } }, count: 12 },
  { label: 'Trucks', icon: 'truck', to: { query: { area: 'trucks' } }, count: 2, mark: { icon: 'triangle-exclamation-point', label: 'One is late', tone: 'warning' } },
  { label: 'Scanners', icon: 'scan-barcode', to: { query: { area: 'scanners' } }, mark: { icon: 'circle-exclamation-point', label: 'One does not answer', tone: 'danger' } },
  { label: 'Reports', icon: 'folder', items: [{ label: 'Turnover', to: { query: { area: 'turnover' } } }, { label: 'Delays', to: { query: { area: 'delays' } } }] },
]
/** Before anything is chosen, the one that would be. */
const first = (entries: readonly NavEntry[], key: string, at = 0) => route.query[key] ? undefined : itemsOf(entries)[at]
</script>

<template>
  <section>
    <h2>The conversations of an assistant, folded by age</h2>
    <div class="app">
      <div class="side"><NavList :entries="history" label="Conversations" size="sm" :current="open" /></div>
      <div class="main">
        <h3>{{ open.label }}</h3>
        <p v-for="(line, at) in talks[open.id!]" :key="line" :class="at % 2 ? 'answer' : 'ask'">{{ line }}</p>
      </div>
    </div>
  </section>

  <section>
    <h2>The sections of the settings</h2>
    <div class="column"><NavList :entries="sections" label="Settings" :current="first(sections, 'section', 1)" /></div>
  </section>

  <section>
    <h2>Colleagues with a picture instead of an icon</h2>
    <div class="column">
      <NavList :entries="colleagues" label="Messages" :current="first(colleagues, 'with', 1)">
        <template #lead="{ item }"><Avatar :name="item.label" size="sm" aria-hidden="true" /></template>
      </NavList>
    </div>
  </section>

  <section>
    <h2>A group with a button that adds to it</h2>
    <div class="column">
      <NavList :entries="folders" label="Projects" :current="first(folders, 'project')">
        <template #groupEnd="{ group }"><Button v-if="group.label === 'Projects'" variant="ghost" size="sm" label="New project" @click="add"><template #icon><Icon name="plus" size="sm" /></template></Button></template>
      </NavList>
    </div>
  </section>

  <section>
    <h2>Names under the icons, for a rail and for hands with gloves</h2>
    <div class="shapes">
      <div class="rail"><NavList :entries="areas" label="Areas" shape="rail" :current="first(areas, 'area')" /></div>
      <div class="tiles"><NavList :entries="areas" label="Areas, large" shape="tiles" :current="first(areas, 'area')" /></div>
    </div>
  </section>
</template>

<style scoped>
.app { display: grid; grid-template-columns: 17rem minmax(0, 1fr); height: 28rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: hidden; }
.side { padding: var(--ui-space-3); background: var(--ui-bg); border-inline-end: var(--ui-border-width) solid var(--ui-divider); overflow: auto; }
.main { display: grid; align-content: start; gap: var(--ui-space-4); padding: var(--ui-space-5) var(--ui-space-6); overflow: auto; }
.main h3 { font-size: var(--ui-text-lg); }
.main p { max-width: 56ch; margin: 0; text-wrap: pretty; }
.ask { justify-self: end; padding: var(--ui-space-2) var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); }
.answer { color: var(--ui-ink-2); }
.column { width: min(100%, 17rem); margin-inline-start: calc(var(--ui-nav-inset) * -1); }
.shapes { display: flex; gap: var(--ui-space-8); }
.rail { width: 5.5rem; }
.tiles { width: 7rem; }
@media (max-width: 40rem) {
  .app { grid-template-columns: minmax(0, 1fr); height: auto; }
  .side { border-inline-end: 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); }
}
</style>
