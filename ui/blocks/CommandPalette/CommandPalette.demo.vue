<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { live, type Customer, type Order } from '@/fake/api'
import { useLivePair } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatCurrency, formatDate } from '../../format'
import { matchOptions } from '../../listbox'
import { useShortcuts } from '../../shortcuts'
import { toast } from '../../Toast/toast'
import Toast from '../../Toast/Toast.vue'
import CommandPalette from './CommandPalette.vue'
import { searchGroup, type PaletteCommand, type PaletteGroup, type PaletteNav, type RecentPick } from './palette'
import { recentKey, writeRecent } from './recent'

const { locale } = useI18n()
const route = useRoute()
const router = useRouter()
const say = (message: string) => () => void toast({ message })
const money = (amount: number): string => formatCurrency(amount, locale.value, 'EUR')

// ---- A coffee roastery: its customers, its orders, and what one does all day ----
const words: Record<Order['status'], string> = { draft: 'Draft', open: 'Open', paid: 'Paid', shipped: 'Shipped', cancelled: 'Cancelled' }
const groups: PaletteGroup[] = [
  searchGroup({
    key: 'customers', label: 'Customers', icon: 'building-complex', target: live.customers, limit: 4,
    result: (customer: Customer) => ({ id: customer.id, label: customer.name, hint: customer.city, detail: customer.status === 'onHold' ? 'On hold' : undefined, also: [customer.contact, customer.email] }),
    all: (text) => ({ hash: `#Customers with “${text}”` }),
  }),
  searchGroup({
    key: 'orders', label: 'Orders', icon: 'receipt-text', target: live.orders, limit: 4,
    result: (order: Order) => ({ id: order.id, label: order.number, hint: `${order.customerName}, ${words[order.status].toLowerCase()}`, detail: money(order.total) }),
    all: (text) => ({ hash: `#Orders with “${text}”` }),
  }),
]
const density = ref('Comfortable')
const commands = computed<PaletteCommand[]>(() => [
  { id: 'new-order', label: 'New order', icon: 'plus', keys: 'c', words: ['create', 'add'], to: { hash: '#New order' } },
  { id: 'export', label: 'Export this month', icon: 'download', hint: 'as a spreadsheet', words: ['csv', 'excel', 'download'], mutating: true, run: say('The export is on its way') },
  { id: 'density', label: 'Density', icon: 'layout-grid', detail: density.value, words: ['compact', 'rows'], items: ['Comfortable', 'Compact'].map((name) => ({ id: name, label: name, checked: name === density.value, run: () => void (density.value = name) })) },
])
const nav: PaletteNav[] = [
  { label: 'Orders', icon: 'receipt-text', keys: 'g o', to: { hash: '#Orders' } },
  { label: 'Customers', icon: 'building-complex', keys: 'g c', to: { hash: '#Customers' } },
  { label: 'Settings', icon: 'settings', keys: 'g s', to: { hash: '#Settings' } },
]
// What the list shows as keys works on the page, too: one list for both.
useShortcuts('Ostermoor Coffee', () => [...nav.flatMap((entry) => ('items' in entry ? entry.items : [entry])), ...commands.value].flatMap(({ keys, label, to }) => (keys && to ? [{ keys, label, run: () => void router.push(to) }] : [])))
const open = ref(false)
/** The page somebody went to: here its address is all there is of it. */
const here = computed(() => decodeURIComponent(route.hash.slice(1)) || 'Overview')
const go = ({ label }: RecentPick): void => void router.push({ hash: `#${label}` })
// Somebody who worked here this morning has opened something already.
writeRecent(localStorage, recentKey('demo.palette', useLivePair().value.identity), [
  { group: 'orders', id: 'recent-1', label: 'SO-10677', hint: 'Fährhaus Elsfleth, paid' },
  { group: 'customers', id: 'recent-2', label: 'Gasthof Zur Linde', hint: 'Göttingen' },
])

// ---- Three orders of one customer: which one had the grinder? ----
const daysAgo = (days: number): string => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
const bought = [
  { number: 'SO-10688', customer: 'Gasthof Zur Linde', day: daysAgo(3), lines: [[12, 'Espresso Nero, 1 kg', 19.4], [8, 'Filter Sidama, 500 g', 11.2]] },
  { number: 'SO-10652', customer: 'Gasthof Zur Linde', day: daysAgo(21), lines: [[1, 'Grinder, yearly service', 148.5], [2, 'Set of burrs, 64 mm', 62.9], [1, 'Way there and back', 38]] },
  { number: 'SO-10611', customer: 'Gasthof Zur Linde', day: daysAgo(38), lines: [[12, 'Espresso Nero, 1 kg', 19.4], [4, 'Decaf, 1 kg', 21.6]] },
  { number: 'SO-10690', customer: 'Café Lindgrün', day: daysAgo(2), lines: [[10, 'Espresso Bruno, 1 kg', 21.3], [3, 'Cups, set of six', 27.45]] },
  { number: 'SO-10647', customer: 'Bürgerhaus Lindental', day: daysAgo(23), lines: [[6, 'Filter Sidama, 500 g', 11.2], [2, 'Paper filters, 1,000', 15.45]] },
] as const
const totalOf = ({ lines }: (typeof bought)[number]): number => lines.reduce((sum, [quantity, , price]) => sum + quantity * price, 0)
const past: PaletteGroup[] = [{
  key: 'orders', label: 'Orders',
  search: (_connection, text) => matchOptions(bought.map((order) => ({ id: order.number, label: order.number, hint: `${order.customer}, ${formatDate(order.day, locale.value)}`, detail: money(totalOf(order)) })), text),
}]
const orderOf = (pick: RecentPick | undefined) => bought.find(({ number }) => number === pick?.id)
const looking = ref(false)

// ---- Two drafts nobody needs any more ----
const drafts = ref(['SO-10691', 'SO-10694'])
const removals = computed<PaletteCommand[]>(() => drafts.value.map((number) => ({ id: number, label: `Delete draft ${number}`, icon: 'trash', action: 'deleteOrder', danger: true, run: () => remove(number) })))
function remove(number: string): void {
  drafts.value = drafts.value.filter((other) => other !== number)
  toast({ message: `Draft ${number} deleted` })
}

// ---- One server that takes its time, one that does not answer ----
const after = <T>(ms: number, answer: () => T): Promise<T> => new Promise((resolve, reject) => setTimeout(() => { try { resolve(answer()) } catch (error) { reject(error as Error) } }, ms))
let tries = 0
const slowly: PaletteGroup[] = [
  { key: 'files', label: 'Files', icon: 'file-text', search: (_, text) => after(4000, () => matchOptions([{ id: 'f1', label: 'Price list, espresso and filter.pdf', hint: '3 pages' }], text)) },
  { key: 'articles', label: 'Articles', icon: 'package', search: (_, text) => after(60, () => matchOptions([{ id: 'a1', label: 'Espresso Nero, 1 kg', hint: 'ES-1000', detail: money(19.4) }, { id: 'a2', label: 'Espresso Bruno, 1 kg', hint: 'EB-1000', detail: money(21.3) }], text)) },
  { key: 'letters', label: 'Letters', icon: 'mail', search: (_, text) => after(90, () => { if (tries++ === 0) throw new Error('unavailable'); return matchOptions([{ id: 'l1', label: 'Espresso for the summer party', hint: 'Kantine Nordlicht' }], text) }) },
]
</script>

<template>
  <section>
    <h2>Going anywhere from the keyboard</h2>
    <div class="bar">
      <strong>Ostermoor Coffee</strong>
      <Button keys="mod+k" @click="open = true"><template #icon><Icon name="search" /></template>Search</Button>
    </div>
    <p class="here">{{ here }}</p>
    <CommandPalette v-model:open="open" :groups="groups" :commands="commands" :nav="nav" placeholder="Search customers and orders" storage-key="demo.palette" @select="go" />
    <Toast />
  </section>

  <section>
    <h2>Seeing which one it is before going there</h2>
    <Button @click="looking = true"><template #icon><Icon name="receipt-text" /></template>Find an order</Button>
    <CommandPalette v-model:open="looking" :groups="past" hotkey="" storage-key="" initial-text="linde" placeholder="Number or customer" @select="go">
      <template #preview="{ pick }">
        <div v-if="orderOf(pick)" class="order">
          <strong>{{ orderOf(pick)!.number }}</strong>
          <p>{{ orderOf(pick)!.customer }}, {{ formatDate(orderOf(pick)!.day, locale) }}</p>
          <table>
            <tbody><tr v-for="[quantity, article, price] in orderOf(pick)!.lines" :key="article"><td>{{ quantity }} ×</td><td>{{ article }}</td><td>{{ money(quantity * price) }}</td></tr></tbody>
            <tfoot><tr><td /><td>Total</td><td>{{ money(totalOf(orderOf(pick)!)) }}</td></tr></tfoot>
          </table>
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
    <CommandPalette class="low" inline hotkey="" storage-key="" initial-text="espresso" :groups="slowly" @select="go" />
  </section>

  <section>
    <h2>What cannot be undone asks in its row</h2>
    <CommandPalette class="low" inline hotkey="" storage-key="" initial-text="delete" :commands="removals" />
  </section>
</template>

<style scoped>
.low { --ui-palette-h: 21rem; width: min(40rem, 90vw); }
.bar { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); width: min(45rem, 90vw); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); }
.here { margin-block-start: var(--ui-space-6); font-family: var(--ui-font-display); font-size: var(--ui-text-xl); }
.order { display: grid; align-content: start; gap: var(--ui-space-1); padding: var(--ui-space-6); font-size: var(--ui-text-sm); }
.order strong { font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.order p { color: var(--ui-ink-2); }
.order table { width: 100%; margin-block-start: var(--ui-space-4); border-collapse: collapse; font-variant-numeric: tabular-nums; }
.order td { padding-block: var(--ui-space-1); vertical-align: baseline; }
.order td:first-child { width: 2.5rem; color: var(--ui-muted); }
.order td:last-child { padding-inline-start: var(--ui-space-3); text-align: end; white-space: nowrap; }
.order tfoot td { padding-block-start: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.order tbody tr:last-child td { padding-block-end: var(--ui-space-2); }
</style>
