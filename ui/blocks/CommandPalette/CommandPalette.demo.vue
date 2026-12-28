<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { live, type Customer, type Order } from '@/fake/api'
import { useLivePair } from '@/api/vue'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Kbd from '../../Kbd/Kbd.vue'
import { formatCurrency } from '../../format'
import { ariaKeys } from '../../shortcuts'
import { toast } from '../../Toast/toast'
import Toast from '../../Toast/Toast.vue'
import CommandPalette from './CommandPalette.vue'
import { searchGroup, type PaletteCommand, type PaletteGroup, type RecentPick } from './palette'
import { recentKey, writeRecent } from './recent'

const { locale } = useI18n()
const say = (message: string) => () => void toast({ message })
const opened = (pick: RecentPick): void => void toast({ message: `Opens ${pick.label}` })

// ---- A coffee roastery: its customers, its orders, and what one does all day ----
const words: Record<Order['status'], string> = { draft: 'Draft', open: 'Open', paid: 'Paid', shipped: 'Shipped', cancelled: 'Cancelled' }
const groups: PaletteGroup[] = [
  searchGroup({
    key: 'customers', label: 'Customers', icon: 'building-complex', target: live.customers, limit: 4,
    result: (customer: Customer) => ({ id: customer.id, label: customer.name, hint: customer.city, detail: customer.status === 'onHold' ? 'On hold' : undefined }),
    all: (text) => ({ path: '/customers', query: { search: text } }),
  }),
  searchGroup({
    key: 'orders', label: 'Orders', icon: 'receipt-text', target: live.orders, limit: 4,
    result: (order: Order) => ({ id: order.id, label: order.number, hint: `${order.customerName}, ${words[order.status].toLowerCase()}`, detail: formatCurrency(order.total, locale.value, order.currency) }),
    all: (text) => ({ path: '/orders', query: { search: text } }),
  }),
]
const density = ref('Comfortable')
const commands = computed<PaletteCommand[]>(() => [
  { id: 'new-order', label: 'New order', icon: 'plus', keys: 'c', words: ['create', 'add'], run: say('Opens an empty order') },
  { id: 'export', label: 'Export this month', icon: 'download', hint: 'as a spreadsheet', words: ['csv', 'excel', 'download'], mutating: true, run: say('The export is on its way') },
  { id: 'density', label: 'Density', icon: 'layout-grid', detail: density.value, words: ['compact', 'rows'], items: ['Comfortable', 'Compact'].map((name) => ({ id: name, label: name, checked: name === density.value, run: () => void (density.value = name) })) },
  { id: 'orders', group: 'Go to', label: 'Orders', icon: 'receipt-text', keys: 'g o', run: say('Opens Orders') },
  { id: 'customers', group: 'Go to', label: 'Customers', icon: 'building-complex', keys: 'g c', run: say('Opens Customers') },
  { id: 'settings', group: 'Go to', label: 'Settings', icon: 'settings', keys: 'g s', words: ['profile', 'language'], run: say('Opens Settings') },
])
const open = ref(false)
// Somebody who worked here this morning has opened something already.
writeRecent(localStorage, recentKey('demo.palette', useLivePair().value.identity), [
  { group: 'orders', id: 'recent-1', label: 'SO-10677', hint: 'Fährhaus Elsfleth, paid' },
  { group: 'customers', id: 'recent-2', label: 'Gasthof Zur Linde', hint: 'Göttingen' },
])

// ---- People, with what one wants to know before going there ----
const staff = [
  { id: 'mp', name: 'Mirela Popescu', role: 'Roasting', phone: '-24', now: 'At the roaster until 14:00' },
  { id: 'ta', name: 'Tom Aldous', role: 'Dispatch', phone: '-31', now: 'Loading the van to Kassel' },
  { id: 'ld', name: 'Linnea Dahlgren', role: 'Accounts', phone: '-12', now: 'In the office' },
  { id: 'ak', name: 'Aleksandra Wiśniewska-Kowalczyk', role: 'Quality', phone: '-27', now: 'Cupping, back at 11:30' },
  { id: 'yd', name: 'Yusuf Demirci', role: 'Dispatch', phone: '-32', now: 'Off until Monday' },
  { id: 'bl', name: 'Bo Li', role: 'Purchasing', phone: '-15', now: 'In the office' },
]
const people: PaletteGroup[] = [{
  key: 'people', label: 'People',
  search: (_connection, text) => staff.filter(({ name, role }) => `${name} ${role}`.toLowerCase().includes(text.toLowerCase())).map(({ id, name, role }) => ({ id, label: name, hint: role })),
}]
const person = (pick: RecentPick | undefined) => staff.find(({ id }) => id === pick?.id)
const looking = ref(false)

// ---- One server that takes its time, one that does not answer ----
const after = <T>(ms: number, answer: () => T): Promise<T> => new Promise((resolve, reject) => setTimeout(() => { try { resolve(answer()) } catch (error) { reject(error as Error) } }, ms))
let tries = 0
const slowly: PaletteGroup[] = [
  { key: 'files', label: 'Files', icon: 'file-text', search: () => after(4000, () => [{ id: 'f1', label: 'Price list 2027.pdf', hint: '3 pages' }]) },
  { key: 'articles', label: 'Articles', icon: 'package', search: () => after(60, () => [{ id: 'a1', label: 'Espresso Nero, 1 kg', hint: 'ES-1000', detail: formatCurrency(19.4, locale.value, 'EUR') }, { id: 'a2', label: 'Espresso Bruno, 1 kg', hint: 'EB-1000', detail: formatCurrency(21.3, locale.value, 'EUR') }]) },
  { key: 'letters', label: 'Letters', icon: 'mail', search: () => after(90, () => { if (tries++ === 0) throw new Error('unavailable'); return [{ id: 'l1', label: 'Espresso for the summer party', hint: 'Kantine Nordlicht' }] }) },
]
</script>

<template>
  <section>
    <h2>Going anywhere from the keyboard</h2>
    <Button :aria-keyshortcuts="ariaKeys('mod+k')" @click="open = true"><template #icon><Icon name="search" /></template>Search <Kbd keys="mod+k" hint /></Button>
    <CommandPalette v-model:open="open" :groups="groups" :commands="commands" placeholder="Search customers and orders" storage-key="demo.palette" @select="opened" />
    <Toast />
  </section>

  <section>
    <h2>Seeing who it is before going there</h2>
    <Button @click="looking = true"><template #icon><Icon name="users" /></template>Find a colleague</Button>
    <CommandPalette v-model:open="looking" :groups="people" hotkey="" storage-key="" initial-text="dispatch" placeholder="Search by name or by what they do" @select="opened">
      <template #mark="{ pick }"><Avatar :name="pick.label" size="sm" aria-hidden="true" /></template>
      <template #preview="{ pick }">
        <div v-if="person(pick)" class="person">
          <Avatar :name="person(pick)!.name" size="lg" />
          <strong>{{ person(pick)!.name }}</strong>
          <dl>
            <dt>Works in</dt><dd>{{ person(pick)!.role }}</dd>
            <dt>Extension</dt><dd>{{ person(pick)!.phone }}</dd>
            <dt>Now</dt><dd>{{ person(pick)!.now }}</dd>
          </dl>
        </div>
      </template>
    </CommandPalette>
  </section>

  <section>
    <h2>Nothing found, and a way on</h2>
    <CommandPalette
      class="low" inline hotkey="" storage-key="" initial-text="Café Morgenrot"
      :groups="groups"
      :otherwise="(text) => [{ id: 'create', label: `Create the customer “${text}”`, icon: 'plus', run: say(`Opens a new customer, ${text}`) }]"
    />
  </section>

  <section>
    <h2>One that is slow, one that does not answer</h2>
    <CommandPalette class="low" inline hotkey="" storage-key="" initial-text="espresso" :groups="slowly" />
  </section>

  <section>
    <h2>What cannot be undone asks in its row</h2>
    <CommandPalette
      class="low" inline hotkey="" storage-key="" initial-text="delete"
      :commands="[{ id: 'delete', label: 'Delete draft SO-10691', icon: 'trash', action: 'deleteOrder', danger: true, run: say('Deleted') }]"
    />
  </section>
</template>

<style scoped>
.low { --ui-palette-h: 18rem; width: min(40rem, 90vw); }
.person { display: grid; justify-items: start; align-content: start; gap: var(--ui-space-3); padding: var(--ui-space-6); }
.person strong { font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); }
.person dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-1) var(--ui-space-4); margin: 0; font-size: var(--ui-text-sm); }
.person dt { color: var(--ui-muted); }
.person dd { margin: 0; }
</style>
