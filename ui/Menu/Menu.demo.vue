<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { formatCurrency } from '../format'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import ContextMenu from './ContextMenu.vue'
import Menu, { type MenuEntry } from './Menu.vue'

const { locale } = useI18n()
const said = ref('')

// Invoices that were sent. The menu of one stands open from the start, so the page shows it.
const open = ref(true)
const states = ['Waiting', 'Disputed', 'Written off']
interface Invoice { number: string; customer: string; amount: number; state: string }
const invoices = reactive<Invoice[]>([
  { number: '2026-0418', customer: 'Harbour Books', amount: 5703.67, state: 'Waiting' },
  { number: '2026-0417', customer: 'Lindqvist Boats', amount: 4218.6, state: 'Waiting' },
  { number: '2026-0415', customer: 'Café Lindgrün', amount: 312.4, state: 'Waiting' },
  { number: '2026-0412', customer: 'Osteria Quattro Mani', amount: 1880.15, state: 'Disputed' },
  { number: '2026-0409', customer: 'Tidewater Tools', amount: 96.9, state: 'Waiting' },
  { number: '2026-0406', customer: 'Studio Marlow', amount: 2450.35, state: 'Waiting' },
  { number: '2026-0402', customer: 'Kletterhalle Überhang', amount: 740.8, state: 'Waiting' },
])
const invoiceMenu = (invoice: Invoice): MenuEntry[] => [
  { label: 'Open', icon: 'external-link', to: { query: {} } },
  { label: 'Send a reminder', icon: 'send', hint: 'The last one went out on 9 December', action: 'remindInvoice', run: () => { said.value = `Reminder for ${invoice.number} sent` } },
  { label: 'Edit', icon: 'pencil', disabled: true, hint: 'A sent invoice is corrected by a credit note' },
  { label: 'Duplicate', icon: 'copy', keys: 'mod+d', action: 'duplicateInvoice', run: () => { said.value = `A copy of ${invoice.number} is a draft` } },
  { label: 'State', icon: 'flag', detail: invoice.state, items: [{ single: true, items: states.map((label) => ({ label, checked: label === invoice.state, action: 'setInvoiceState', run: () => { invoice.state = label } })) }] },
  { label: 'Void', icon: 'ban', danger: true, action: 'voidInvoice', run: () => { said.value = `${invoice.number} is void` } },
]

// What a list shows.
const sort = ref('Due date')
const columns = ref(['Customer', 'Amount'])
const compact = ref(true)
const display = computed<MenuEntry[]>(() => [
  { heading: 'Sort by', single: true, items: ['Due date', 'Amount', 'Customer'].map((label) => ({ label, checked: sort.value === label, run: () => { sort.value = label } })) },
  { heading: 'Columns', items: ['Customer', 'Amount', 'Sent by', 'Reminders'].map((label) => ({ label, checked: columns.value.includes(label), run: () => { columns.value = columns.value.includes(label) ? columns.value.filter((each) => each !== label) : [...columns.value, label] } })) },
  { label: 'Compact rows', keys: 'mod+shift+c', checked: compact.value, run: () => { compact.value = !compact.value } },
])

// Longer than it may get.
const project = ref('2612 Quay wall, Bremen')
const projects = ['2601 Office and overhead', '2603 Canteen, Hall 2', '2604 Crane rails', '2607 Fire doors', '2609 Parking deck', '2610 Roof, Hall 3', '2612 Quay wall, Bremen', '2613 Pump house', '2615 Stairwell B', '2618 Loading ramp', '2620 Switch room', '2621 Water supply', '2624 Noise barrier', '2626 Weighbridge', '2630 Archive']
const move = computed<MenuEntry[]>(() => [{ heading: 'Book on', single: true, items: projects.map((label) => ({ label, checked: label === project.value, action: 'moveCost', run: () => { project.value = label } })) }])

// Files, with the same menu on the row and behind its button.
const files: { name: string; size: string; icon: IconName }[] = [
  { name: 'Quay wall, section 4.pdf', size: '2.4 MB', icon: 'file-text' },
  { name: 'Soil report, Weserport.pdf', size: '11.8 MB', icon: 'file-text' },
  { name: 'Quantities.xlsx', size: '184 kB', icon: 'file-spreadsheet' },
]
const fileMenu = (name: string): MenuEntry[] => [
  { label: 'Download', icon: 'download', action: 'downloadFile', run: () => { said.value = `Downloading ${name}` } },
  { label: 'Copy link', icon: 'link', keys: 'mod+shift+l', run: () => { said.value = `Link to ${name} copied` } },
  { label: 'Move to', icon: 'folder', items: ['Contract', 'Drawings', 'Reports'].map((label) => ({ label, icon: 'folder', action: 'moveFile', run: () => { said.value = `${name} is in ${label}` } })) },
  { label: 'Delete', icon: 'trash', danger: true, action: 'deleteFile', run: () => { said.value = `${name} is in the trash` } },
]
</script>

<template>
  <section>
    <h2>What can be done with an invoice</h2>
    <ul class="list">
      <li v-for="(invoice, nth) in invoices" :key="invoice.number" class="row">
        <span class="grow"><strong>{{ invoice.number }}</strong> {{ invoice.customer }}</span>
        <span class="quiet figure">{{ formatCurrency(invoice.amount, locale, 'EUR') }}</span>
        <Menu v-if="nth === 1" v-model="open" :items="invoiceMenu(invoice)" :label="`Actions for invoice ${invoice.number}`" />
        <Menu v-else :items="invoiceMenu(invoice)" :label="`Actions for invoice ${invoice.number}`" />
      </li>
    </ul>
    <p class="quiet" role="status">{{ said }}</p>
  </section>
  <section>
    <h2>How a list is shown: one of these, any of those</h2>
    <Menu :items="display" align="start" label="Display">
      <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle"><template #icon><Icon name="sliders-horizontal" /></template>Display</Button></template>
    </Menu>
    <p class="quiet">By {{ sort.toLowerCase() }}, with {{ columns.join(', ').toLowerCase() || 'the number alone' }}</p>
  </section>
  <section>
    <h2>A long one: type the first letters</h2>
    <Menu :items="move" align="start" label="Book on another project">
      <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle">{{ project }}<template #trailing><Icon name="chevron-down" size="sm" /></template></Button></template>
    </Menu>
  </section>
  <section>
    <h2>On the thing itself: the right button, or a finger that rests</h2>
    <ul class="list">
      <ContextMenu v-for="{ name, size, icon } in files" :key="name" v-slot="{ open: marked }" :items="fileMenu(name)" :label="`Actions for ${name}`">
        <li class="row" :data-marked="marked || undefined">
          <Icon :name="icon" /><span class="grow">{{ name }}</span><span class="quiet">{{ size }}</span>
          <Menu :items="fileMenu(name)" :label="`Actions for ${name}`" />
        </li>
      </ContextMenu>
    </ul>
  </section>
</template>

<style scoped>
.row { display: flex; align-items: center; gap: var(--ui-space-3); max-width: 34rem; padding: var(--ui-space-1) var(--ui-space-1) var(--ui-space-1) var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.row[data-marked] { background: var(--ui-surface-2); }
.figure { font-variant-numeric: tabular-nums; }
.list { margin: 0; padding: 0; list-style: none; }
.grow { flex: 1; min-width: 0; }
.quiet { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row > .quiet { margin: 0; }
</style>
