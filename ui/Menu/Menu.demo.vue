<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import { formatCurrency } from '../format'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import { useShortcuts } from '../shortcuts'
import ContextMenu from './ContextMenu.vue'
import Menu, { type MenuEntry } from './Menu.vue'

const { locale } = useI18n()
/** What was just done, and the way back where there is one. */
const said = ref<{ text: string; undo?: () => void }>({ text: '' })
const tell = (text: string, undo?: () => void): void => { said.value = undo ? { text, undo: () => { undo(); tell('Taken back') } } : { text } }

// Invoices that were sent. The menu of one stands open from the start, so the page shows it.
const open = ref(true)
const states = ['Waiting', 'Disputed', 'Written off']
interface Invoice { number: string; customer: string; amount: number; state: string; /** Nobody has sent a draft yet. */ by?: string; reminded?: string }
const invoices = ref<Invoice[]>([
  { number: '2026-0418', customer: 'Harbour Books', amount: 5703.67, state: 'Waiting', by: 'Nele Voss' },
  { number: '2026-0417', customer: 'Lindqvist Boats', amount: 4218.6, state: 'Waiting', by: 'Kofi Mensah', reminded: 'on 9 December' },
  { number: '2026-0415', customer: 'Café Lindgrün', amount: 312.4, state: 'Waiting', by: 'Nele Voss' },
  { number: '2026-0412', customer: 'Osteria Quattro Mani', amount: 1880.15, state: 'Disputed', by: 'Mara Lindqvist', reminded: 'on 2 December' },
  { number: '2026-0409', customer: 'Tidewater Tools', amount: 96.9, state: 'Waiting', by: 'Kofi Mensah' },
  { number: '2026-0406', customer: 'Studio Marlow', amount: 2450.35, state: 'Waiting', by: 'Nele Voss' },
  { number: '2026-0402', customer: 'Kletterhalle Überhang', amount: 740.8, state: 'Waiting', by: 'Mara Lindqvist' },
])
function duplicate(invoice: Invoice): void {
  const number = `2026-${String(Number(invoices.value[0]!.number.slice(5)) + 1).padStart(4, '0')}`
  invoices.value.unshift({ number, customer: invoice.customer, amount: invoice.amount, state: 'Draft' })
  tell(`${number} is a draft with the lines of ${invoice.number}`)
}
function removeDraft(draft: Invoice): void {
  const before = invoices.value
  invoices.value = before.filter((each) => each !== draft)
  tell(`The draft ${draft.number} is gone`, () => { invoices.value = before })
}
function voidIt(invoice: Invoice): void {
  const before = invoice.state
  invoice.state = 'Void'
  tell(`${invoice.number} is void`, () => { invoice.state = before })
}
const invoiceMenu = (invoice: Invoice): MenuEntry[] => invoice.state === 'Draft' ? [
  { label: 'Send', icon: 'send', action: 'sendInvoice', run: () => { Object.assign(invoice, { state: 'Waiting', by: 'you' }); tell(`${invoice.number} went to ${invoice.customer}`) } },
  { label: 'Duplicate', icon: 'copy', action: 'duplicateInvoice', run: () => duplicate(invoice) },
  { label: 'Delete the draft', icon: 'trash', danger: true, action: 'deleteInvoice', run: () => removeDraft(invoice) },
] : [
  { label: 'Send a reminder', icon: 'send', hint: invoice.reminded ? `The last one went out ${invoice.reminded}` : 'None has gone out yet', disabled: invoice.state === 'Void', action: 'remindInvoice', run: () => { invoice.reminded = 'today'; tell(`Reminder for ${invoice.number} sent to ${invoice.customer}`) } },
  { label: 'Edit', icon: 'pencil', disabled: true, hint: 'A sent invoice is corrected by a credit note' },
  { label: 'Duplicate', icon: 'copy', action: 'duplicateInvoice', run: () => duplicate(invoice) },
  { label: 'State', icon: 'flag', detail: invoice.state, disabled: invoice.state === 'Void', items: [{ single: true, items: states.map((label) => ({ label, checked: label === invoice.state, action: 'setInvoiceState', run: () => { invoice.state = label } })) }] },
  { label: 'Void', icon: 'ban', danger: true, disabled: invoice.state === 'Void', action: 'voidInvoice', run: () => voidIt(invoice) },
]

// What the list shows.
const sort = ref('Number')
const columns = ref(['Customer', 'Amount'])
const compact = ref(true)
const display = computed<MenuEntry[]>(() => [
  { heading: 'Sort by', single: true, items: ['Number', 'Amount', 'Customer'].map((label) => ({ label, checked: sort.value === label, run: () => { sort.value = label } })) },
  { heading: 'Columns', items: ['Customer', 'Amount', 'Sent by', 'Reminders'].map((label) => ({ label, checked: columns.value.includes(label), run: () => { columns.value = columns.value.includes(label) ? columns.value.filter((each) => each !== label) : [...columns.value, label] } })) },
  { label: 'Dense rows', keys: 'd', checked: compact.value, run: () => { compact.value = !compact.value } },
])
const shown = computed(() => [...invoices.value].sort((a, b) => sort.value === 'Amount' ? b.amount - a.amount : sort.value === 'Customer' ? a.customer.localeCompare(b.customer) : b.number.localeCompare(a.number)))
/** The second line of an invoice. */
const about = ({ by, reminded }: Invoice): string => by === undefined ? '' : [columns.value.includes('Sent by') ? `Sent by ${by}` : '', columns.value.includes('Reminders') ? (reminded ? `reminded ${reminded}` : 'no reminder yet') : ''].filter(Boolean).join(', ')
useShortcuts('Invoices', [{ keys: 'd', label: 'Dense rows', run: () => { compact.value = !compact.value } }])

// Longer than it may get.
const project = ref('2612 Quay wall, Bremen')
const projects = ['2601 Office and overhead', '2603 Canteen, Hall 2', '2604 Crane rails', '2607 Fire doors', '2609 Parking deck', '2610 Roof, Hall 3', '2612 Quay wall, Bremen', '2613 Pump house', '2615 Stairwell B', '2618 Loading ramp', '2620 Switch room', '2621 Water supply', '2624 Noise barrier', '2626 Weighbridge', '2630 Archive']
const move = computed<MenuEntry[]>(() => [{ heading: 'Book on', single: true, items: projects.map((label) => ({ label, checked: label === project.value, action: 'moveCost', run: () => { project.value = label } })) }])

// Files, with the same menu on the row and behind its button.
interface File { id: string; name: string; size: string; icon: IconName; folder: string; pinned: boolean }
const files = ref<File[]>([
  { id: 'file-1', name: 'Quay wall, section 4.pdf', size: '2.4 MB', icon: 'file-text', folder: 'Drawings', pinned: false },
  { id: 'file-2', name: 'Soil report, Weserport.pdf', size: '11.8 MB', icon: 'file-text', folder: 'Reports', pinned: false },
  { id: 'file-3', name: 'Quantities.xlsx', size: '184 kB', icon: 'file-spreadsheet', folder: 'Contract', pinned: false },
])
const listed = computed(() => [...files.value].sort((a, b) => Number(b.pinned) - Number(a.pinned)))
const noted = ref('')
const removed = ref<File[]>([])
const folders = ['Contract', 'Drawings', 'Reports']
async function copyLink(file: File): Promise<void> {
  const link = `${location.origin}${location.pathname}#${file.id}`
  noted.value = await navigator.clipboard.writeText(link).then(() => `The link to ${file.name} is copied`, () => 'The browser did not let the link be copied')
}
// Where a copied link leads.
const linked = ref('')
function arrive(): void {
  linked.value = location.hash.slice(1)
  if (files.value.some(({ id }) => id === linked.value)) document.getElementById(linked.value)?.scrollIntoView({ block: 'center' })
}
onMounted(() => {
  arrive()
  window.addEventListener('hashchange', arrive)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', arrive))
function remove(file: File): void {
  files.value = files.value.filter((each) => each !== file)
  removed.value.push(file)
  noted.value = `${file.name} is in the trash`
}
function putBack(): void {
  const file = removed.value.pop()!
  files.value.push(file)
  noted.value = `${file.name} is back`
}
const fileMenu = (file: File): MenuEntry[] => [
  { label: 'Copy link', icon: 'link', run: () => void copyLink(file) },
  { label: 'Keep at the top', icon: 'pin', checked: file.pinned, action: 'pinFile', run: () => { file.pinned = !file.pinned } },
  { label: 'Move to', icon: 'folder', detail: file.folder, items: [{ single: true, items: folders.map((label) => ({ label, checked: label === file.folder, action: 'moveFile', run: () => { file.folder = label } })) }] },
  { label: 'Delete', icon: 'trash', danger: true, action: 'deleteFile', run: () => remove(file) },
]
</script>

<template>
  <section>
    <h2>What can be done with an invoice</h2>
    <div class="head">
      <span class="quiet">{{ shown.length }} invoices, by {{ sort.toLowerCase() }}</span>
      <Menu :items="display" align="end" label="Display">
        <template #trigger="{ toggle, expanded }"><Button size="sm" v-bind="expanded" @click="toggle"><template #icon><Icon name="sliders-horizontal" /></template>Display</Button></template>
      </Menu>
    </div>
    <ul class="list" :data-compact="compact || undefined">
      <li v-for="invoice in shown" :key="invoice.number" class="row">
        <span class="grow"><strong>{{ invoice.number }}</strong>{{ columns.includes('Customer') ? ` ${invoice.customer}` : '' }} <Badge v-if="invoice.state !== 'Waiting'" size="sm" :variant="invoice.state === 'Disputed' ? 'warning' : 'neutral'">{{ invoice.state }}</Badge><span v-if="about(invoice)" class="quiet folder">{{ about(invoice) }}</span></span>
        <span v-if="columns.includes('Amount')" class="quiet figure">{{ formatCurrency(invoice.amount, locale, 'EUR') }}</span>
        <Menu v-if="invoice.number === '2026-0417'" v-model="open" :items="invoiceMenu(invoice)" :label="`Actions for invoice ${invoice.number}`" />
        <Menu v-else :items="invoiceMenu(invoice)" :label="`Actions for invoice ${invoice.number}`" />
      </li>
    </ul>
    <p class="quiet said"><span role="status">{{ said.text }}</span> <Button v-if="said.undo" size="sm" variant="ghost" @click="said.undo()">Take it back</Button></p>
  </section>
  <section>
    <h2>Booking a cost on another project</h2>
    <Menu :items="move" align="start" label="Book on another project">
      <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle">{{ project }}<template #trailing><Icon name="chevron-down" size="sm" /></template></Button></template>
    </Menu>
    <p class="quiet">By key: open it and type the number or a word, such as "roof"</p>
  </section>
  <section>
    <h2>Files of a building site</h2>
    <ul class="list">
      <ContextMenu v-for="file in listed" :key="file.name" v-slot="{ open: marked }" :items="fileMenu(file)" :label="`Actions for ${file.name}`">
        <li :id="file.id" class="row" :data-marked="marked || file.id === linked || undefined">
          <Icon :name="file.icon" /><span class="grow">{{ file.name }}<span class="quiet folder">{{ file.folder }}</span></span><Icon v-if="file.pinned" name="pin" size="sm" label="Kept at the top" /><span class="quiet">{{ file.size }}</span>
          <Menu :items="fileMenu(file)" :label="`Actions for ${file.name}`" />
        </li>
      </ContextMenu>
    </ul>
    <p class="quiet">The right button on a file, or a finger that rests on it, opens the same menu</p>
    <p class="quiet said"><span role="status">{{ noted }}</span> <Button v-if="removed.length > 0" size="sm" variant="ghost" @click="putBack">Put {{ removed.at(-1)!.name }} back</Button></p>
  </section>
</template>

<style scoped>
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-2); max-width: 34rem; }
.head .quiet { margin: 0; }
.row { display: flex; align-items: center; gap: var(--ui-space-3); max-width: 34rem; padding: var(--ui-space-2) var(--ui-space-1) var(--ui-space-2) var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.list[data-compact] .row { padding-block: var(--ui-space-1); }
/* The row a menu belongs to, also where that covers half of it. */
.row:is([data-marked], :has([aria-expanded="true"])) { background: var(--ui-surface-2); }
.figure { font-variant-numeric: tabular-nums; }
.list { margin: 0; padding: 0; list-style: none; }
.grow { flex: 1; min-width: 0; }
.quiet { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row .quiet { margin: 0; }
.folder { display: block; }
.said { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); }
</style>
