<script setup lang="ts">
import { computed, ref } from 'vue'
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
const said = ref('')

// Invoices that were sent. The menu of one stands open from the start, so the page shows it.
const open = ref(true)
const states = ['Waiting', 'Disputed', 'Written off']
interface Invoice { number: string; customer: string; amount: number; state: string; reminded?: string }
const invoices = ref<Invoice[]>([
  { number: '2026-0418', customer: 'Harbour Books', amount: 5703.67, state: 'Waiting' },
  { number: '2026-0417', customer: 'Lindqvist Boats', amount: 4218.6, state: 'Waiting', reminded: 'on 9 December' },
  { number: '2026-0415', customer: 'Café Lindgrün', amount: 312.4, state: 'Waiting' },
  { number: '2026-0412', customer: 'Osteria Quattro Mani', amount: 1880.15, state: 'Disputed', reminded: 'on 2 December' },
  { number: '2026-0409', customer: 'Tidewater Tools', amount: 96.9, state: 'Waiting' },
  { number: '2026-0406', customer: 'Studio Marlow', amount: 2450.35, state: 'Waiting' },
  { number: '2026-0402', customer: 'Kletterhalle Überhang', amount: 740.8, state: 'Waiting' },
])
function duplicate(invoice: Invoice): void {
  const number = `2026-${String(Number(invoices.value[0]!.number.slice(5)) + 1).padStart(4, '0')}`
  invoices.value.unshift({ number, customer: invoice.customer, amount: invoice.amount, state: 'Draft' })
  said.value = `${number} is a draft with the lines of ${invoice.number}`
}
const invoiceMenu = (invoice: Invoice): MenuEntry[] => invoice.state === 'Draft' ? [
  { label: 'Send', icon: 'send', action: 'sendInvoice', run: () => { invoice.state = 'Waiting'; said.value = `${invoice.number} went to ${invoice.customer}` } },
  { label: 'Duplicate', icon: 'copy', action: 'duplicateInvoice', run: () => duplicate(invoice) },
  { label: 'Delete the draft', icon: 'trash', danger: true, action: 'deleteInvoice', run: () => { invoices.value = invoices.value.filter((each) => each !== invoice); said.value = `The draft ${invoice.number} is gone` } },
] : [
  { label: 'Send a reminder', icon: 'send', hint: invoice.reminded ? `The last one went out ${invoice.reminded}` : 'None has gone out yet', disabled: invoice.state === 'Void', action: 'remindInvoice', run: () => { invoice.reminded = 'today'; said.value = `Reminder for ${invoice.number} sent to ${invoice.customer}` } },
  { label: 'Edit', icon: 'pencil', disabled: true, hint: 'A sent invoice is corrected by a credit note' },
  { label: 'Duplicate', icon: 'copy', action: 'duplicateInvoice', run: () => duplicate(invoice) },
  { label: 'State', icon: 'flag', detail: invoice.state, disabled: invoice.state === 'Void', items: [{ single: true, items: states.map((label) => ({ label, checked: label === invoice.state, action: 'setInvoiceState', run: () => { invoice.state = label } })) }] },
  { label: 'Void', icon: 'ban', danger: true, disabled: invoice.state === 'Void', action: 'voidInvoice', run: () => { invoice.state = 'Void'; said.value = `${invoice.number} is void` } },
]

// What a list shows.
const sort = ref('Due date')
const columns = ref(['Customer', 'Amount'])
const compact = ref(true)
const display = computed<MenuEntry[]>(() => [
  { heading: 'Sort by', single: true, items: ['Due date', 'Amount', 'Customer'].map((label) => ({ label, checked: sort.value === label, run: () => { sort.value = label } })) },
  { heading: 'Columns', items: ['Customer', 'Amount', 'Sent by', 'Reminders'].map((label) => ({ label, checked: columns.value.includes(label), run: () => { columns.value = columns.value.includes(label) ? columns.value.filter((each) => each !== label) : [...columns.value, label] } })) },
  { label: 'Compact rows', keys: 'c', checked: compact.value, run: () => { compact.value = !compact.value } },
])
useShortcuts('Invoices', [{ keys: 'c', label: 'Compact rows', run: () => { compact.value = !compact.value } }])

// Longer than it may get.
const project = ref('2612 Quay wall, Bremen')
const projects = ['2601 Office and overhead', '2603 Canteen, Hall 2', '2604 Crane rails', '2607 Fire doors', '2609 Parking deck', '2610 Roof, Hall 3', '2612 Quay wall, Bremen', '2613 Pump house', '2615 Stairwell B', '2618 Loading ramp', '2620 Switch room', '2621 Water supply', '2624 Noise barrier', '2626 Weighbridge', '2630 Archive']
const move = computed<MenuEntry[]>(() => [{ heading: 'Book on', single: true, items: projects.map((label) => ({ label, checked: label === project.value, action: 'moveCost', run: () => { project.value = label } })) }])

// Files, with the same menu on the row and behind its button.
interface File { name: string; size: string; icon: IconName; folder: string; pinned: boolean }
const files = ref<File[]>([
  { name: 'Quay wall, section 4.pdf', size: '2.4 MB', icon: 'file-text', folder: 'Drawings', pinned: false },
  { name: 'Soil report, Weserport.pdf', size: '11.8 MB', icon: 'file-text', folder: 'Reports', pinned: false },
  { name: 'Quantities.xlsx', size: '184 kB', icon: 'file-spreadsheet', folder: 'Contract', pinned: false },
])
const listed = computed(() => [...files.value].sort((a, b) => Number(b.pinned) - Number(a.pinned)))
const noted = ref('')
const removed = ref<File>()
const folders = ['Contract', 'Drawings', 'Reports']
async function copyLink(file: File): Promise<void> {
  const link = `${location.origin}${location.pathname}#${encodeURIComponent(file.name)}`
  noted.value = await navigator.clipboard.writeText(link).then(() => `The link to ${file.name} is copied`, () => 'The browser did not let the link be copied')
}
function remove(file: File): void {
  files.value = files.value.filter((each) => each !== file)
  removed.value = file
  noted.value = `${file.name} is in the trash`
}
function putBack(): void {
  files.value.push(removed.value!)
  noted.value = `${removed.value!.name} is back`
  removed.value = undefined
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
    <ul class="list">
      <li v-for="invoice in invoices" :key="invoice.number" class="row">
        <span class="grow"><strong>{{ invoice.number }}</strong> {{ invoice.customer }} <Badge v-if="invoice.state !== 'Waiting'" size="sm" :variant="invoice.state === 'Disputed' ? 'warning' : 'neutral'">{{ invoice.state }}</Badge></span>
        <span class="quiet figure">{{ formatCurrency(invoice.amount, locale, 'EUR') }}</span>
        <Menu v-if="invoice.number === '2026-0417'" v-model="open" :items="invoiceMenu(invoice)" :label="`Actions for invoice ${invoice.number}`" />
        <Menu v-else :items="invoiceMenu(invoice)" :label="`Actions for invoice ${invoice.number}`" />
      </li>
    </ul>
    <p class="quiet" role="status">{{ said }}</p>
  </section>
  <section>
    <h2>How a list is shown</h2>
    <Menu :items="display" align="start" label="Display">
      <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle"><template #icon><Icon name="sliders-horizontal" /></template>Display</Button></template>
    </Menu>
    <p class="quiet">By {{ sort.toLowerCase() }}, with {{ columns.join(', ').toLowerCase() || 'the number alone' }}, {{ compact ? 'compact' : 'comfortable' }} rows</p>
  </section>
  <section>
    <h2>Booking a cost on another project</h2>
    <Menu :items="move" align="start" label="Book on another project">
      <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle">{{ project }}<template #trailing><Icon name="chevron-down" size="sm" /></template></Button></template>
    </Menu>
    <p class="quiet">By key: open it and type the number or a word, such as "roof"</p>
  </section>
  <section>
    <h2>Files, by the right button or a finger that rests</h2>
    <ul class="list">
      <ContextMenu v-for="file in listed" :key="file.name" v-slot="{ open: marked }" :items="fileMenu(file)" :label="`Actions for ${file.name}`">
        <li class="row" :data-marked="marked || undefined">
          <Icon :name="file.icon" /><span class="grow">{{ file.name }}<span class="quiet folder">{{ file.folder }}</span></span><Icon v-if="file.pinned" name="pin" size="sm" label="Kept at the top" /><span class="quiet">{{ file.size }}</span>
          <Menu :items="fileMenu(file)" :label="`Actions for ${file.name}`" />
        </li>
      </ContextMenu>
    </ul>
    <p class="quiet said"><span role="status">{{ noted }}</span> <Button v-if="removed" size="sm" variant="ghost" @click="putBack">Put it back</Button></p>
  </section>
</template>

<style scoped>
.row { display: flex; align-items: center; gap: var(--ui-space-3); max-width: 34rem; padding: var(--ui-space-1) var(--ui-space-1) var(--ui-space-1) var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.row[data-marked] { background: var(--ui-surface-2); }
.figure { font-variant-numeric: tabular-nums; }
.list { margin: 0; padding: 0; list-style: none; }
.grow { flex: 1; min-width: 0; }
.quiet { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row .quiet { margin: 0; }
.folder { display: block; }
.said { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); }
</style>
