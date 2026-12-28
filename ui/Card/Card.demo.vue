<script setup lang="ts">
import { reactive, ref } from 'vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Icon from '../Icon/Icon.vue'
import Menu from '../Menu/Menu.vue'
import Meter from '../Meter/Meter.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import Card from './Card.vue'

const columns: TableColumn[] = [{ key: 'customer', label: 'Customer' }, { key: 'due', label: 'Due' }, { key: 'total', label: 'Total', align: 'end' }]
const invoices = [
  { number: '2026-0417', customer: 'Halvorsen Timber', due: 'Dec 14', total: '€4,218.60' },
  { number: '2026-0422', customer: 'Okafor and Sons', due: 'Dec 21', total: '€1,960.00' },
  { number: '2026-0431', customer: 'Lindqvist Boats', due: 'Jan 4', total: '€742.35' },
]

const projects = reactive([
  { id: 'crane', name: 'Crane way, hall 3', text: 'Steel is up, the rails arrive on Tuesday.', hours: 312, planned: 380, watched: true },
  { id: 'paint', name: 'Paint shop, new extraction and fire dampers for both lines', text: 'Waiting for the approval of the city.', hours: 41, planned: 160, watched: false },
  { id: 'gate', name: 'Gate 2', text: 'Done but for the handover.', hours: 58, planned: 52, watched: false },
])
const more = [{ label: 'Rename', icon: 'pencil' as const }, { label: 'Archive', icon: 'archive' as const }]

const here = { query: {} }
const saved = ref('Saved at 09:44')
</script>

<template>
  <section>
    <h2>Open invoices of a week, down to the sum</h2>
    <Card title="Open invoices" description="3 open, 1 overdue since Dec 14" flush>
      <template #actions><Button size="sm" data-action="createInvoice"><template #icon><Icon name="plus" /></template>New invoice</Button></template>
      <Table :columns="columns" :rows="invoices" row-key="number" caption="Open invoices"><template #total-total>€6,920.95</template></Table>
      <template #footer><p>€5,034.10 came in last week</p><Button size="sm" variant="ghost" :to="here">All invoices</Button></template>
    </Card>
  </section>
  <section>
    <h2>The whole card is the link, the bell and the menu are not</h2>
    <div class="grid" data-few>
      <Card v-for="project in projects" :key="project.id" as="article" :title="project.name" :level="3" :to="here">
        <template #actions>
          <Button size="sm" variant="ghost" :label="project.watched ? 'Stop watching' : 'Watch'" :aria-pressed="project.watched" @click="project.watched = !project.watched"><template #icon><Icon :name="project.watched ? 'bell' : 'bell-off'" /></template></Button>
          <Menu :items="more" :label="`Actions for ${project.name}`" />
        </template>
        <div class="project">
          <p>{{ project.text }}</p>
          <Meter label="Hours" :value="project.hours" :limit="project.planned" unit="h" size="sm" />
        </div>
      </Card>
    </div>
  </section>
  <section>
    <h2>Parts of one topic, with a rule between them</h2>
    <Card title="Lindqvist Boats" description="Customer since 2019" class="narrow">
      <template #actions><Button size="sm">Edit</Button></template>
      <section><h3>Delivery</h3><p>Quay 4, 28217 Bremen. Ring at the gate, the crane is free from 7:00.</p></section>
      <section><h3>Payment</h3><p>30 days net, by transfer. A reminder goes out after 7 days.</p></section>
      <template #footer><p>{{ saved }}</p><Button size="sm" variant="primary" data-action="updateCustomer" @click="saved = 'Saved just now'">Save</Button></template>
    </Card>
  </section>
  <section>
    <h2>A long name keeps its actions</h2>
    <div class="grid" data-few>
      <Card lang="de" title="Rechtsschutzversicherungsgesellschaften"><template #actions><Button size="sm">Edit</Button></template><p class="text">Payment by direct debit on the 15th.</p></Card>
      <Card lang="de" title="Vereinigte Werkstätten für Schiffsausrüstung und Maschinenbau Bremerhaven"><template #actions><Button size="sm">Edit</Button><Button size="sm">New order</Button></template><p class="text">14 open invoices, 3 of them overdue.</p></Card>
      <Card title="Bo Li"><template #actions><Badge variant="warning">On hold</Badge></template><p class="text">No order since March.</p></Card>
    </div>
  </section>
  <section>
    <h2>Panes that touch: the look sets the gap, the grid shows its line</h2>
    <div class="panes">
      <Card title="Running" description="4 of 12 agents" :to="here"><p class="text">Next check of the fuel prices at 09:42.</p></Card>
      <Card title="Waiting for you" :to="here"><p class="text">Refund of €218.40 to Kestrel Coffee, since 08:51.</p></Card>
      <Card title="Failed today" :to="here"><p class="text">Timetable import, twice. The server of the port answered with an empty file.</p></Card>
    </div>
  </section>
  <section>
    <h2>Loading, and nothing to show</h2>
    <div class="grid" data-few>
      <Card title="Largest customers"><Skeleton shape="row" lead="none" :lines="1" :count="4" /></Card>
      <Card title="Jobs"><EmptyState kind="all-clear" title="Nothing is running" description="An import or an export shows its progress here." /></Card>
    </div>
  </section>
  <section>
    <h2>With a drawing from edge to edge</h2>
    <Card title="Hall 3, ground floor" description="Version 4 of Dec 14" :to="here" class="narrow">
      <template #media>
        <svg viewBox="0 0 360 150" class="plan" aria-hidden="true">
          <path d="M20 20h320v110H20zM20 76h96M150 20v44M150 92v38M248 20v64M248 112v18M248 84h36M312 84h28" />
          <path d="M116 76a34 34 0 0 1 34-34M150 92a28 28 0 0 1 28-28M284 84a28 28 0 0 1 28 28" class="thin" />
        </svg>
      </template>
    </Card>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.grid[data-few] { grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); }
.narrow { max-width: 30rem; }
.project { height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: var(--ui-space-4); }
.project p, .text, .narrow p { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.narrow h3 { margin-block-end: var(--ui-space-1); font-size: var(--ui-text-sm); }
.panes { --ui-card-box: 1; --ui-card-link: box; --ui-grid-gap: 1px; --ui-grid-line: var(--ui-border); --ui-card-line: transparent; --ui-card-shadow: none; --ui-radius-card: 0px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: var(--ui-grid-gap); padding: var(--ui-grid-gap); background: var(--ui-grid-line); }
.plan { background: var(--ui-paper); fill: none; stroke: var(--ui-on-paper); stroke-width: 3; }
.plan .thin { stroke-width: 1; }
</style>
