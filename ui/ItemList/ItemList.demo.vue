<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import Avatar from '../Avatar/Avatar.vue'
import Button from '../Button/Button.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Input from '../Input/Input.vue'
import Menu from '../Menu/Menu.vue'
import PaneFoot from '../Panes/PaneFoot.vue'
import PaneHead from '../Panes/PaneHead.vue'
import Panes, { type PaneName } from '../Panes/Panes.vue'
import Toast from '../Toast/Toast.vue'
import { provideUndo } from '../undo'
import ItemList, { type ItemGroup, type ItemPulls, type ListItem } from './ItemList.vue'

// The morning of a company that looks after lifts.
interface Fault extends ListItem { group: 'stuck' | 'today' | 'plan'; since: string; what: string }
const morning: Fault[] = [
  { id: 'f1', group: 'stuck', icon: 'triangle-exclamation-point', title: 'Kelder Street 14, lift 2', end: '06:52', text: 'Stands between floors 3 and 4', note: '41 min', tone: 'danger', since: 'Reported by the caretaker, Bo Lindqvist, at 06:52.', what: 'Two people were let out at 07:10. The drive reports overheating; the same fault came up on 9 November.' },
  { id: 'f2', group: 'stuck', icon: 'triangle-exclamation-point', title: 'Clinic at the weir, bed lift', end: '07:18', text: 'Doors do not close', note: '15 min', tone: 'danger', since: 'Reported by the control room at 07:18.', what: 'The second bed lift runs. The clinic needs both by 10:00, when the theatres start.' },
  { id: 'f3', group: 'today', icon: 'wrench', title: 'Harbour Museum, goods lift', end: '09:00', text: 'New rope, 2 people', note: 'Aylin, Tomasz', since: 'Planned since 11 December.', what: 'The rope came on Friday. The museum opens at 10:00 and keeps the lift closed until 13:00.' },
  { id: 'f4', group: 'today', icon: 'wrench', title: 'Nordkai 3', end: '11:30', text: 'Yearly inspection with the inspector', note: 'Aylin', since: 'Planned since 2 December.', what: 'The inspector, Ms Weidner, comes at 11:30. The report of last year asked for a new emergency light.' },
  { id: 'f5', group: 'today', icon: 'wrench', title: 'School at the weir, lift to the library on the second floor', end: '14:00', text: 'Buttons on floor 2 stick', note: 'Jonas', since: 'Reported by the school on Friday.', what: 'The school holidays end on 7 January; until then the lift may stand still.' },
  { id: 'f6', group: 'plan', icon: 'calendar', title: 'Aldermann & Söhne', end: '4 Jan', text: 'Oil change', note: 'due 8 Jan', since: 'Due every two years.', what: 'Last changed on 8 January 2025.' },
  { id: 'f7', group: 'plan', icon: 'calendar', title: 'Bakery Lindqvist', end: '5 Jan', text: 'Door sensor, on order', note: 'arrives 30 Dec', since: 'Ordered on 18 December.', what: 'The part comes from the maker, 186.00 EUR.' },
]
const faults = ref(morning)
const names = { stuck: 'Standing still', today: 'Today', plan: 'Next week' }
const groups = computed<ItemGroup<Fault>[]>(() => (['stuck', 'today', 'plan'] as const).map((id) => ({ id, label: names[id], items: faults.value.filter(({ group }) => group === id) })))
const chosen = ref<string | null>('f1')
const pane = ref<PaneName>('list')
const open = computed(() => faults.value.find(({ id }) => id === chosen.value))
const list = useTemplateRef<{ next: () => void }>('list')
const { change } = provideUndo()
const rank = (id: string): number => morning.findIndex((fault) => fault.id === id)
const put = (fault: Fault): void => { faults.value = [...faults.value.filter(({ id }) => id !== fault.id), fault].sort((one, other) => rank(one.id) - rank(other.id)) }
/** The next one opens first, so what stands beside the list never empties. */
function done(id = chosen.value): void {
  const fault = faults.value.find((each) => each.id === id)
  if (!fault) return
  if (id === chosen.value) list.value?.next()
  void change({ text: `${fault.title} runs again`, do: () => { faults.value = faults.value.filter((each) => each.id !== id) }, undo: () => put(fault) })
}
function plan(id = chosen.value): void {
  const fault = faults.value.find((each) => each.id === id)
  if (!fault) return
  if (id === chosen.value) list.value?.next()
  void change({ text: `${fault.title} is planned for 4 January`, do: () => put({ ...fault, group: 'plan', end: '4 Jan', note: undefined, icon: 'calendar' }), undo: () => put(fault) })
}

/** On a phone the same two are a pull away. */
const pulls = ({ id, group }: Fault): ItemPulls => ({
  right: { label: 'It runs', icon: 'check', run: () => done(id) },
  left: group === 'plan' ? undefined : { label: 'Next week', icon: 'calendar', run: () => plan(id) },
})

// Bank lines, each with the one thing to do with it. The one nobody knows stays until somebody says what it is.
interface Line extends ListItem { could?: string[] }
const lines = ref<Line[]>([
  { id: 'l1', title: 'Kulturhaus Kranspeicher e.V.', end: '2,332.40', text: 'Invoice 2026-0187, 2 % discount' },
  { id: 'l2', title: 'Tankstelle Westring', end: '-86.40', text: 'Receipt in the inbox, diesel' },
  { id: 'l3', title: 'Edition Queller', end: '1,862.30', text: 'Invoices 0183 and 0189' },
  { id: 'l4', title: 'Marten Ahlers', end: '500.00', text: 'No match. What is it for?', could: ['Invoice 2026-0191, first part', 'Deposit for the van', 'Not ours, send it back'] },
  { id: 'l5', title: 'Packhof Verwaltungs GmbH', end: '-1,785.00', text: 'Bill M-12/26, rent' },
])
function place(line: Line, as = line.text): void {
  const before = lines.value
  void change({ text: `${line.title}: ${as}`, do: () => { lines.value = lines.value.filter(({ id }) => id !== line.id) }, undo: () => { lines.value = before.filter(({ id }) => id === line.id || lines.value.some((each) => each.id === id)) } })
}

// Messages: read and unread, faces, and new ones that come in.
const mail = ref<ListItem[]>([
  { id: 'm1', title: 'Petra Halloran', end: '08:41', text: 'Asks you to approve 1,840.00 EUR by 10:00', unread: true },
  { id: 'm2', title: 'Seun Adeyi', end: '08:23', text: 'Do you have five minutes before ten?', unread: true },
  { id: 'm3', title: 'Aleksandra Wiśniewska-Kowalczyk', end: '08:02', text: 'The crates left at 07:55', unread: false },
  { id: 'm4', title: 'Matteo Brisk', end: 'Yesterday', text: 'Plan set 4 is released', unread: false },
  { id: 'm5', title: 'Wiebke Ohm', end: 'Yesterday', text: 'Thank you, that is all I need', unread: false },
  { id: 'm6', title: 'Bo Li', end: 'Friday', text: 'Keys are with the porter', unread: false },
])
const arrivals: ListItem[] = [
  { id: 'n1', title: 'Tobias Renk', end: '08:52', text: 'The pane is on the van', unread: true },
  { id: 'n2', title: 'Ines Halvorsen', end: '08:54', text: 'Can we move the walk-through to 11:00?', unread: true },
  { id: 'n3', title: 'Harbour Museum', end: '08:57', text: 'The doorman lets you in at gate B', unread: true },
]
let came = 0
const post = (): void => {
  const next = arrivals[came]
  if (!next) return
  came += 1
  mail.value = [next, ...mail.value]
}
let timer: ReturnType<typeof setTimeout> | undefined
const later = (): void => { clearTimeout(timer); timer = setTimeout(post, 1200) }
onBeforeUnmount(() => clearTimeout(timer))

// Ticked rows.
const ticked = ref<string[]>(['b2', 'b3'])
const bills = ref<ListItem[]>([
  { id: 'b1', title: 'Papierkontor Eider GmbH', end: '2,191.98', text: '261254', note: 'due 10 Dec', tone: 'warning' },
  { id: 'b2', title: 'Farbwerk Lorenz GmbH', end: '609.76', text: 'L-4417', note: 'due 14 Dec' },
  { id: 'b3', title: 'Energiewerk Holtenau GmbH', end: '241.57', text: '88-20711', note: 'due 18 Dec' },
  { id: 'b4', title: 'Druckhaus Möwe', end: '1,130.50', text: 'R 1183', note: 'no due date' },
])
const cents = (text: string): number => Number(text.replace(',', ''))
const sum = (ids: readonly string[]): string => bills.value.filter(({ id }) => ids.includes(id)).reduce((total, { end }) => total + cents(end!), 0).toLocaleString('en', { minimumFractionDigits: 2 })
function pay(): void {
  const [before, these] = [bills.value, ticked.value]
  ticked.value = []
  void change({ text: these.length === 1 ? '1 bill put on the list of payments' : `${these.length} bills put on the list of payments`, do: () => { bills.value = before.filter(({ id }) => !these.includes(id)) }, undo: () => { bills.value = before } })
}

// 500 parts and a search.
const kinds = ['Door roller', 'Guide shoe', 'Rope', 'Brake lining', 'Button plate', 'Car light', 'Door belt', 'Relay', 'Buffer', 'Speed limiter']
const stock: ListItem[] = Array.from({ length: 500 }, (_, index) => ({
  id: `p${index}`, title: `${kinds[index % 10]} ${100 + ((index * 37) % 900)}`, end: `${(index * 13) % 47} pcs`, text: `Shelf ${String.fromCharCode(65 + (index % 6))}-${String((index * 7) % 30).padStart(2, '0')}`,
}))
const query = ref('')
const found = computed(() => stock.filter(({ title }) => title.toLowerCase().includes(query.value.toLowerCase())))
const part = ref<string | null>('p0')

const folded = ref<string[]>(['closed'])
const read = ref<'loading' | 'failed' | 'here'>('failed')
function again(): void {
  read.value = 'loading'
  setTimeout(() => { read.value = 'here' }, 1600)
}
</script>

<template>
  <section>
    <h2>The faults of the morning beside the one that is open</h2>
    <div class="desk">
      <Panes v-model="pane" :list="{ label: 'Faults', size: 22 }" :main="{ label: 'Fault', of: chosen ?? '' }">
        <template #list>
          <PaneHead title="This morning" :count="faults.length" />
          <ItemList ref="list" v-model="chosen" label="Faults" :groups="groups" :pulls="pulls" @open="pane = 'main'"><template #empty><EmptyState kind="all-clear" title="Every lift runs" /></template></ItemList>
        </template>
        <template #main>
          <template v-if="open">
            <PaneHead :title="open.title" :subtitle="open.since" />
            <p class="what">{{ open.what }}</p>
            <PaneFoot><Button variant="primary" data-action="closeFault" @click="done()">It runs again</Button><Button v-if="open.group !== 'plan'" data-action="planFault" @click="plan()">Plan for next week</Button></PaneFoot>
          </template>
        </template>
      </Panes>
    </div>
  </section>

  <section>
    <h2>Bank lines, each with the one thing to do with it</h2>
    <div class="box">
      <ItemList label="Bank lines" :items="lines">
        <template #action="{ item }">
          <Menu v-if="item.could" :label="`What ${item.title} paid for`" :items="item.could.map((as) => ({ label: as, action: 'placeLine', run: () => place(item, as) }))">
            <template #trigger="{ toggle, expanded }"><Button variant="ghost" v-bind="expanded" :aria-label="`Choose, ${item.title}`" @click="toggle">Choose</Button></template>
          </Menu>
          <Button v-else variant="ghost" data-action="placeLine" :aria-label="`Confirm, ${item.title}`" @click="place(item)">Confirm</Button>
        </template>
        <template #empty><EmptyState kind="all-clear" title="Every line has its place" description="Ledger and bank agree at 17,714.30." /></template>
      </ItemList>
    </div>
  </section>

  <section>
    <h2>Messages: what is new waits while somebody reads</h2>
    <p class="note"><Button size="sm" @click="later">Let one arrive in a second</Button></p>
    <div class="box low">
      <ItemList label="Messages" :items="mail"><template #lead="{ item }"><Avatar :name="item.title" size="sm" aria-hidden="true" /></template></ItemList>
    </div>
  </section>

  <section>
    <h2>Several bills at once</h2>
    <div class="box">
      <ItemList v-model:selected="ticked" label="Bills to pay" :items="bills" selectable>
        <template #bulk="{ selected }"><Button size="sm" variant="primary" data-action="payBills" @click="pay">Pay {{ sum(selected) }}</Button></template>
        <template #empty><EmptyState kind="all-clear" title="Nothing to pay" /></template>
      </ItemList>
    </div>
  </section>

  <section>
    <h2>500 parts in stock, with a search</h2>
    <div class="box low">
      <div class="find"><Input v-model="query" type="search" size="sm" aria-label="Search the stock" placeholder="Search the stock" /></div>
      <ItemList v-model="part" label="Stock" :items="found" :of="query"><template #empty><EmptyState :query="query"><template #action><Button size="sm" @click="query = ''">Clear search</Button></template></EmptyState></template></ItemList>
    </div>
  </section>

  <section>
    <h2>A group that folds, and one with nothing in it</h2>
    <div class="box">
      <ItemList v-model:folded="folded" label="Approvals" :groups="[
        { id: 'yours', label: 'Your turn', items: [], empty: 'Nothing waits for you.' },
        { id: 'others', label: 'With others', items: [{ id: 'a1', title: 'Purchase order 4712', end: '6,456.00', text: 'Marta Wieczorek, since Tuesday' }, { id: 'a2', title: 'Rental agreement Ostertor', text: 'Jonas Behrends, since 14:20', note: '1 day late', tone: 'danger' }] },
        { id: 'closed', label: 'Closed this week', folds: true, items: [{ id: 'a3', title: 'Travel to Tarnholt', end: '412.00', text: 'Approved' }, { id: 'a4', title: 'Second monitor', end: '289.00', text: 'Sent back' }] },
      ]" />
    </div>
  </section>

  <section>
    <h2>On its way, and not to be had</h2>
    <div class="two">
      <div class="box"><ItemList label="Faults, loading" loading :loading-rows="4" /></div>
      <div class="box"><ItemList label="Faults, failed" :items="read === 'here' ? morning.slice(0, 3) : []" :loading="read === 'loading'" :loading-rows="4" :error="read === 'failed' ? 'The list could not be read. The control room does not answer.' : undefined" @retry="again" /></div>
    </div>
  </section>

  <Toast />
</template>

<style scoped>
.desk { height: 27rem; max-width: 64rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: clip; }
.what { margin: 0; max-width: 55ch; }
.box { --ui-page-p: var(--ui-space-4); max-width: 30rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: auto; }
.low { height: 21rem; }
.find { --_h: calc(var(--ui-control-h-sm) + 2 * var(--ui-space-2)); position: sticky; top: 0; z-index: var(--ui-z-sticky); padding: var(--ui-space-2) var(--ui-space-4); background: var(--ui-surface); }
.note { margin-block-end: var(--ui-space-3); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: var(--ui-space-6); max-width: 62rem; align-items: start; }
</style>
