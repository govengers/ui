<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import DescriptionList from '../DescriptionList/DescriptionList.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import { goOnAt, rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import Menu from '../Menu/Menu.vue'
import Meter from '../Meter/Meter.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import Textarea from '../Textarea/Textarea.vue'
import Card from './Card.vue'

// What was opened stands in the address, so the way back works.
const route = useRoute()
const at = (open?: string) => ({ query: { ...route.query, open } })
const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })

const columns: TableColumn[] = [{ key: 'customer', label: 'Customer' }, { key: 'due', label: 'Due' }, { key: 'total', label: 'Total', align: 'end' }]
const invoices = [
  { number: '2026-0417', customer: 'Halvorsen Timber', due: 'Dec 14', amount: 4218.6, late: true },
  { number: '2026-0422', customer: 'Okafor and Sons', due: 'Jan 4', amount: 1960, late: false },
  { number: '2026-0431', customer: 'Lindqvist Boats', due: 'Jan 11', amount: 742.35, late: false },
]
const onlyLate = ref(false)
const listed = computed(() => invoices.filter(({ late }) => late || !onlyLate.value).map(each => ({ ...each, total: euro.format(each.amount) })))
const sum = computed(() => euro.format(listed.value.reduce((all, { amount }) => all + amount, 0)))

const projects = reactive([
  { id: 'crane', name: 'Crane way, hall 3', text: 'Steel is up, the rails arrive on Tuesday.', lead: 'Tove Berg', hours: 312, planned: 380, watched: true, archived: false },
  { id: 'paint', name: 'Paint shop, new extraction and fire dampers for both lines', text: 'Waiting for the approval of the city.', lead: 'Jon Aune', hours: 41, planned: 160, watched: false, archived: false },
  { id: 'gate', name: 'Gate 2', text: 'Done but for the handover.', lead: 'Marit Lindqvist', hours: 58, planned: 52, watched: false, archived: false },
])
/** Its own Button goes with it: the focus goes on to what is next. */
async function bringBack(each: { archived: boolean }): Promise<void> {
  const back = rememberFocus()
  each.archived = false
  await nextTick()
  back()
}
const project = computed(() => projects.find(({ id }) => id === route.query['open']))
const archived = computed(() => projects.filter(each => each.archived))

const delivery = ref('Quay 4, 28217 Bremen. Ring at the gate, the crane is free from 7:00.')
const draft = ref<string>()
const saved = ref('Saved at 09:44')
// The Button that was pressed goes: the focus goes on into the field, and back to "Edit" at the end.
const place = ref<HTMLElement>()
async function edit(on: boolean): Promise<void> {
  draft.value = on ? delivery.value : undefined
  await nextTick()
  goOnAt(place.value?.querySelector(on ? 'textarea' : 'button'))
}
function save(): void {
  delivery.value = draft.value ?? delivery.value
  saved.value = 'Saved just now'
  void edit(false)
}

const firms = reactive([
  { name: 'Rechtsschutzversicherungsgesellschaften', text: 'Payment by direct debit on the 15th.', held: false, more: true },
  { name: 'Vereinigte Werkstätten für Schiffsausrüstung und Maschinenbau Bremerhaven', text: '14 open invoices, 3 of them overdue.', held: false, more: true },
  { name: 'Bo Li', text: 'No order since March.', held: true, more: false },
])

const panes = [
  { id: 'waiting', title: 'Waiting for you', text: 'Refund of €218.40 to Kestrel Coffee, since 08:51.', then: 'The customer paid twice on Dec 20. The bank has the second payment.' },
  { id: 'running', title: 'Running', description: '4 of 12 agents', text: 'Next check of the fuel prices at 09:42.', then: 'Fuel prices, timetables, the inbox of the harbour office, and the stock count of hall 2.' },
  { id: 'failed', title: 'Failed today', text: 'Timetable import, twice. The server of the port answered with an empty file.', then: 'Tried at 07:10 and 08:10. The timetable of Dec 14 stays in use.' },
]
const pane = computed(() => panes.find(({ id }) => id === route.query['open']))
</script>

<template>
  <section>
    <h2>Open invoices, down to the sum</h2>
    <Card title="Open invoices" :description="onlyLate ? '1 overdue' : '3 open, 1 overdue'" flush>
      <template #actions><Button size="sm" :aria-pressed="onlyLate" @click="onlyLate = !onlyLate">Only overdue</Button></template>
      <Table :columns="columns" :rows="listed" row-key="number" caption="Open invoices">
        <template #cell-due="{ row }"><strong v-if="row.late" class="late">{{ row.due }}, overdue</strong><template v-else>{{ row.due }}</template></template>
        <template #total-total>{{ sum }}</template>
      </Table>
      <template #footer><p>€5,034.10 came in last week</p></template>
    </Card>
  </section>
  <section>
    <h2>The whole card is the link, the bell and the menu are not</h2>
    <Card v-if="project" :title="project.name">
      <template #actions><Button size="sm" :to="at()">All projects</Button></template>
      <DescriptionList :columns="1" :items="[{ key: 'state', label: 'State', value: project.text }, { key: 'lead', label: 'Led by', value: project.lead }, { key: 'hours', label: 'Hours', value: `${project.hours} of ${project.planned}` }]" />
    </Card>
    <div v-else class="grid" data-few>
      <Card v-for="each in projects.filter(({ archived: gone }) => !gone)" :key="each.id" as="article" :title="each.name" :level="3" :to="at(each.id)">
        <template #actions>
          <Button size="sm" variant="ghost" :label="`Watch ${each.name}`" :aria-pressed="each.watched" @click="each.watched = !each.watched"><template #icon><Icon :name="each.watched ? 'bell' : 'bell-off'" /></template></Button>
          <Menu :items="[{ label: 'Archive', icon: 'archive', run: () => { each.archived = true } }]" :label="`Actions for ${each.name}`" />
        </template>
        <div class="project">
          <p>{{ each.text }}</p>
          <Meter label="Hours" :value="each.hours" :limit="each.planned" unit="h" size="sm" />
        </div>
      </Card>
    </div>
    <p v-for="each in archived" :key="each.id" class="after">{{ each.name }} is archived. <Button size="sm" @click="bringBack(each)">Bring it back</Button></p>
  </section>
  <section>
    <h2>Parts of one topic, with a rule between them</h2>
    <div ref="place" class="narrow">
      <Card title="Lindqvist Boats" description="Customer since 2019">
        <template v-if="draft === undefined" #actions><Button size="sm" @click="edit(true)">Edit</Button></template>
        <section><h3>Delivery</h3><Textarea v-if="draft !== undefined" v-model="draft" name="delivery" aria-label="Delivery" :rows="2" /><p v-else>{{ delivery }}</p></section>
        <section><h3>Payment</h3><p>30 days net, by transfer. A reminder goes out after 7 days.</p></section>
        <template #footer><p role="status">{{ saved }}</p><template v-if="draft !== undefined"><Button size="sm" @click="edit(false)">Cancel</Button><Button size="sm" variant="primary" data-action="updateCustomer" @click="save">Save</Button></template></template>
      </Card>
    </div>
  </section>
  <section>
    <h2>A long name keeps its actions</h2>
    <div class="grid" data-few>
      <Card v-for="firm in firms" :key="firm.name" lang="de" :title="firm.name">
        <template #actions>
          <Badge v-if="firm.held" lang="en" variant="warning">On hold</Badge>
          <Button v-if="firm.more" lang="en" size="sm" @click="firm.held = !firm.held">{{ firm.held ? 'Release' : 'Put on hold' }}</Button>
        </template>
        <p lang="en" class="text">{{ firm.text }}</p>
      </Card>
    </div>
  </section>
  <section>
    <h2>Panes that touch</h2>
    <Card v-if="pane" :title="pane.title" :description="pane.text">
      <template #actions><Button size="sm" :to="at()">Back to all three</Button></template>
      <p class="text">{{ pane.then }}</p>
    </Card>
    <div v-else class="panes">
      <Card v-for="each in panes" :key="each.id" :title="each.title" :description="each.description" :to="at(each.id)"><p class="text">{{ each.text }}</p></Card>
    </div>
  </section>
  <section>
    <h2>Loading, and nothing to show</h2>
    <div class="grid" data-few>
      <Card title="Largest customers"><Skeleton :loading="true" shape="row" lead="none" :lines="1" :count="4" /></Card>
      <Card title="Jobs"><EmptyState kind="all-clear" title="Nothing is running" description="An import or an export shows its progress here." /></Card>
    </div>
  </section>
  <section>
    <h2>With a drawing from edge to edge</h2>
    <Card title="Hall 3, ground floor" :description="route.query['open'] === 'plan' ? '18 by 5.5 m, three doors, drawn by Jon Aune' : 'Version 4 of Dec 14'" :to="route.query['open'] === 'plan' ? undefined : at('plan')" :class="{ narrow: route.query['open'] !== 'plan' }">
      <template v-if="route.query['open'] === 'plan'" #actions><Button size="sm" :to="at()">Smaller</Button></template>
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
.late { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
.narrow { max-width: 30rem; }
.project { height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: var(--ui-space-4); }
.project p, .text, .narrow p { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.narrow h3 { margin-block-end: var(--ui-space-1); font-size: var(--ui-text-sm); }
.after { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); margin-block-start: var(--ui-space-4); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.panes { --ui-card-box: 1; --ui-card-link: box; --ui-card-line: transparent; --ui-card-link-line: transparent; --ui-card-shadow: none; --ui-radius-card: 0px; display: grid; grid-template-columns: repeat(auto-fit, minmax(clamp(100% / 3 - 1px, (51rem - 100%) * 999, 100%), 1fr)); gap: 1px; padding: 1px; background: var(--ui-border); }
.plan { background: var(--ui-paper); fill: none; stroke: var(--ui-on-paper); stroke-width: 3; }
.plan .thin { stroke-width: 1; }
</style>
