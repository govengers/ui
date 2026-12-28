<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { looks } from '@/looks'
import { brandLooks, preset } from '@/presets'
import AppShell, { type Account, type NavEntry, type NavItem } from './AppShell.vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import NavList from '../NavList/NavList.vue'
import Page from '../Page/Page.vue'
import PageHeader from '../PageHeader/PageHeader.vue'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import CommandPalette from '../blocks/CommandPalette/CommandPalette.vue'
import Menu, { type MenuItem } from '../Menu/Menu.vue'
import { formatCurrency, formatNumber } from '../format'
import { useTheme } from '../theme'

const route = useRoute()
const { locale } = useI18n()

// A wholesaler for boats, one table per area. A number under a head in `money` is an amount.
type Cell = string | number
const money = new Set(['Total', 'Open', 'Price'])
const tables: Record<string, { head: string[]; rows: Cell[][] }> = {
  Orders: { head: ['Order', 'Customer', 'Status', 'Total'], rows: [
    ['2612-0148', 'Lindqvist Boats', 'Waiting', 1240], ['2612-0147', 'Atelier Demir', 'Waiting', 386.5], ['2612-0146', 'Wrona Metal', 'Waiting', 9015.4],
    ['2612-0145', 'Kestrel Coffee', 'Sent', 742.8], ['2612-0144', 'Haus am See', 'Sent', 128], ['2612-0143', 'Lindqvist Boats', 'Sent', 2310.25],
  ] },
  Customers: { head: ['Customer', 'City', 'Open'], rows: [['Lindqvist Boats', 'Bremen', 1240], ['Atelier Demir', 'Hamburg', 386.5], ['Wrona Metal', 'Szczecin', 9015.4], ['Kestrel Coffee', 'Flensburg', 0], ['Haus am See', 'Plön', 0]] },
  Items: { head: ['Item', 'Place', 'In stock', 'Price'], rows: [['Mooring line, 14 mm, 50 m', '3-14-B', 64, 62], ['Fender, 80 cm, navy', '3-20-A', 110, 39.5], ['Shackle, stainless, 10 mm', '1-02-C', 1480, 4.5], ['Boat hook, 2.1 m', '2-07-A', 12, 34.9]] },
  Suppliers: { head: ['Supplier', 'Delivers', 'Next truck'], rows: [['Nordkai Shipping', 'Ropes, fenders', 'Monday, 7:00'], ['Brandt Fittings', 'Shackles, cleats', 'Thursday, 9:30'], ['Vermeer Paints', 'Paint, varnish', 'not planned']] },
  Invoices: { head: ['Invoice', 'Customer', 'Status', 'Total'], rows: [['2612-0131', 'Haus am See', 'Overdue', 418.6], ['2612-0128', 'Atelier Demir', 'Overdue', 96.4], ['2612-0140', 'Kestrel Coffee', 'Sent', 742.8]] },
  Places: { head: ['Place', 'Holds', 'In stock'], rows: [['1-02-C', 'Shackle, stainless, 10 mm', 1480], ['2-07-A', 'Boat hook, 2.1 m', 12], ['3-14-B', 'Mooring line, 14 mm, 50 m', 64], ['3-20-A', 'Fender, 80 cm, navy', 110]] },
  Counts: { head: ['Place', 'Item', 'Booked', 'Counted'], rows: [['3-14-B', 'Mooring line, 14 mm, 50 m', 64, 52], ['3-20-A', 'Fender, 80 cm, navy', 110, 118], ['1-02-C', 'Shackle, stainless, 10 mm', 1480, 1480], ['2-07-A', 'Boat hook, 2.1 m', 12, 12]] },
  People: { head: ['Name', 'Works in'], rows: [['Jana Behrens', 'Sales'], ['Lotte Vermeer', 'Warehouse'], ['Ruben Castell', 'Purchasing']] },
  Printers: { head: ['Printer', 'Stands at', 'Status'], rows: [['Labels 1', 'Packing table', 'Ready'], ['Labels 2', 'Gate 2', 'Out of paper']] },
}
const icons: Record<string, NavItem['icon']> = { Orders: 'list', Customers: 'users', Items: 'package', Suppliers: 'truck', Invoices: 'receipt-text', Places: 'map-pin', Counts: 'clipboard-list', People: 'user', Printers: 'printer' }
const counts: Record<string, number> = { Orders: 3, Invoices: 2, Counts: 2, Printers: 1 }

/** What the first shell adds to its orders. */
const added = ref<Cell[][]>([])
const buyers = ['Haus am See', 'Wrona Metal', 'Kestrel Coffee', 'Atelier Demir']
function order(): void {
  const at = added.value.length
  added.value = [[`2612-0${149 + at}`, buyers[at % buyers.length]!, 'Waiting', 148.5 + at * 62], ...added.value]
}

/** The areas of one shell on this page: `key` in the address is its own, `home` is where it starts. */
function areas(key: string, home: string, names: string[]): NavItem[] {
  return names.map(label => ({ label, icon: icons[label], count: counts[label], to: { query: label === home ? {} : { [key]: label } } }))
}
function pageOf(key: string, home: string) {
  const title = String(route.query[key] ?? home)
  const { head, rows: kept } = tables[title] ?? tables['Orders']!
  const rows = key === 'one' && title === 'Orders' ? [...added.value, ...kept] : kept
  const columns: TableColumn[] = head.map((label, at) => ({ key: String(at), label, ...(typeof rows[0]![at] === 'number' ? { align: 'end' as const } : {}) }))
  const show = (cell: Cell, at: number): string => typeof cell === 'string' ? cell : money.has(head[at]!) ? formatCurrency(cell, locale.value, 'EUR') : formatNumber(cell, locale.value)
  return { title, columns, rows: rows.map(cells => Object.fromEntries(cells.map((cell, at) => [String(at), show(cell, at)]))) }
}
/** Only what somebody has to see to gets a badge. */
const urgent = (value: unknown): boolean => ['Waiting', 'Overdue', 'Out of paper'].includes(String(value))

const five = ['Orders', 'Customers', 'Items', 'Suppliers', 'Invoices']
const all = [...five, 'Places', 'Counts', 'People', 'Printers']
const first = computed(() => areas('one', 'Orders', five).map(area => area.label === 'Orders' ? { ...area, count: 3 + added.value.length } : area))
const device = areas('device', 'Orders', all)
const bar = areas('bar', 'Invoices', all)
const notes = areas('notes', 'Orders', five)
const grouped: NavEntry[] = [
  ...areas('group', 'Counts', ['Orders', 'Customers', 'Invoices']),
  { label: 'Warehouse', icon: 'warehouse', items: areas('group', 'Counts', ['Items', 'Places', 'Counts']) },
  { label: 'Administration', icon: 'settings', folded: true, items: areas('group', 'Counts', ['People', 'Printers']) },
]

// The person's menu works: theme and language are those of this page.
const { theme } = useTheme()
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches))
const settings = computed<MenuItem[]>(() => [
  { label: dark.value ? 'Light theme' : 'Dark theme', icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: locale.value === 'de' ? 'English' : 'Deutsch', icon: 'globe', run: () => { locale.value = locale.value === 'de' ? 'en' : 'de' } },
])
const account = computed<Account>(() => ({ name: 'Jana Behrens', detail: 'Sales', menu: settings.value }))
const away = ref(false)
const leaving = computed<Account>(() => ({ ...account.value, menu: [...settings.value, { label: '-' }, { label: 'Sign out', icon: 'log-out', run: () => { away.value = true } }] }))
const finding = ref(false)
const news: MenuItem[] = [
  { label: 'Two invoices are overdue', icon: 'receipt-text', to: { query: { one: 'Invoices' } } },
  { label: 'Nordkai comes on Monday at 7:00', icon: 'truck', to: { query: { one: 'Suppliers' } } },
]

/** The layout that goes with the look on screen. */
const layout = computed(() => [...brandLooks, ...looks].find(look => look.preset === preset.value)?.shell ?? 'bar')
const chosen = ref<'bar' | 'sidebar' | 'top' | 'tiles'>('sidebar')
const layouts = (['bar', 'sidebar', 'top', 'tiles'] as const).map(value => ({ value, label: value }))

// The application's own list: what was asked, by day.
const talks = [
  { day: 'Today', id: 'count', name: 'Stock count hall 3', ask: 'Which places differ by more than five units?', answer: 'Two. 3-14-B has 12 mooring lines fewer than booked, 3-20-A has 8 fenders more. Lotte counted both at 16:40. Shall I ask for a second count?' },
  { day: 'Today', id: 'trucks', name: 'Three late trucks', ask: 'Why were three trucks late this morning?', answer: 'All three stood on the A1 between Sittensen and Bremen. They came 40 to 75 minutes late; no order missed its tour.' },
  { day: 'Today', id: 'labels', name: 'Labels of order 0148', ask: 'Print the labels of 2612-0148 again.', answer: 'Eight labels went to the printer at the packing table at 9:12.' },
  { day: 'Last week', id: 'shift', name: 'Shift plan over the holidays', ask: 'Who works between Christmas and New Year?', answer: 'Eight people until Wednesday, four on Thursday. Friday the halls are closed.' },
  { day: 'Last week', id: 'oil', name: 'Oil change of the forklifts', ask: 'When is the next service due?', answer: 'Both forklifts in January. The workshop has room on the 7th.' },
  { day: 'Last week', id: 'tour', name: 'Shortest tour through hall 1', ask: 'In which order do I pick 2612-0146?', answer: 'Aisles 2, 5, 4, 7: 410 m instead of 560 m.' },
]
const talk = computed(() => talks.find(({ id }) => id === (route.query['talk'] ?? 'count')) ?? talks[0]!)
const conversations: NavEntry[] = ['Today', 'Last week'].map(day => ({ label: day, items: talks.filter(each => each.day === day).map(({ id, name }) => ({ id, label: name, to: { query: id === 'count' ? {} : { talk: id } }, unread: id === 'labels' })) }))

const dock = ref(window.innerWidth > 1100)
</script>

<template>
  <section>
    <h2>The orders of a wholesaler, in the layout of the look on screen</h2>
    <div class="frame">
      <div class="screen">
        <AppShell v-if="away" title="Harlow Supplies" bare>
          <Page width="content"><PageHeader title="You are signed out" subtitle="Jana Behrens, Sales" :actions="[{ label: 'Sign in again', primary: true, run: () => { away = false } }]" /></Page>
        </AppShell>
        <AppShell v-else title="Harlow Supplies" :nav="first" :account="leaving" :layout="layout">
          <template #actions>
            <Button variant="ghost" label="Search" @click="finding = true"><template #icon><Icon name="search" /></template></Button>
            <Menu :items="news" align="end" label="Notifications">
              <template #trigger="{ toggle, expanded }"><Button variant="ghost" label="Notifications" v-bind="expanded" @click="toggle"><template #icon><Icon name="bell" /></template></Button></template>
            </Menu>
          </template>
          <Page v-for="page in [pageOf('one', 'Orders')]" :key="page.title">
            <PageHeader :title="page.title" :actions="page.title === 'Orders' ? [{ label: 'New order', primary: true, run: order }] : []" />
            <Table :columns="page.columns" :rows="page.rows" row-key="0">
              <template #cell-2="{ value }"><Badge v-if="urgent(value)" variant="warning">{{ value }}</Badge><template v-else>{{ value }}</template></template>
            </Table>
          </Page>
        </AppShell>
      </div>
    </div>
    <CommandPalette v-model:open="finding" :nav="first" hotkey="" storage-key="" placeholder="Go to an area" />
  </section>

  <section>
    <h2>Groups that fold, in each layout</h2>
    <SegmentedControl v-model="chosen" :options="layouts" label="Layout" class="choice" />
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="grouped" :account="account" :layout="chosen">
          <Page v-for="page in [pageOf('group', 'Counts')]" :key="page.title">
            <PageHeader :title="page.title" /><Table :columns="page.columns" :rows="page.rows" row-key="0" />
          </Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>The same application on a tablet and on a phone</h2>
    <div class="devices">
      <div v-for="size in ['tablet', 'phone']" :key="size" class="frame" :class="size">
        <div class="screen">
          <AppShell title="Harlow Supplies" :nav="device" :account="account" :layout="layout">
            <Page v-for="page in [pageOf('device', 'Orders')]" :key="page.title">
              <PageHeader :title="page.title" /><Table :columns="page.columns" :rows="page.rows" row-key="0" />
            </Page>
          </AppShell>
        </div>
      </div>
    </div>
  </section>

  <section>
    <h2>A list of the application's own under the areas</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="areas('list', '', ['Orders', 'Customers', 'Items'])" :account="account" layout="sidebar" list-unread>
          <template #navList><NavList :entries="conversations" label="Conversations" size="sm" :current="route.query['list'] ? null : undefined" /></template>
          <Page v-if="route.query['list']"><PageHeader :title="pageOf('list', '').title" /><Table :columns="pageOf('list', '').columns" :rows="pageOf('list', '').rows" row-key="0" /></Page>
          <Page v-else width="content">
            <PageHeader :title="talk.name" />
            <p class="ask">{{ talk.ask }}</p>
            <p class="answer">{{ talk.answer }}</p>
          </Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>More areas than the bar has room for</h2>
    <div class="frame low tablet">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="bar" :account="account" layout="top">
          <Page v-for="page in [pageOf('bar', 'Invoices')]" :key="page.title">
            <PageHeader :title="page.title" /><Table :columns="page.columns" :rows="page.rows" row-key="0" />
          </Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>A dock beside the page</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="notes" :account="account" :layout="layout">
          <template #actions><Button variant="ghost" label="Notes" :aria-expanded="dock" @click="dock = !dock"><template #icon><Icon name="message-square" /></template></Button></template>
          <Page v-for="page in [pageOf('notes', 'Orders')]" :key="page.title">
            <PageHeader :title="page.title" /><Table :columns="page.columns" :rows="page.rows" row-key="0" />
          </Page>
          <template v-if="dock" #dock>
            <div class="dock">
              <div class="head"><h3>Notes</h3><Button variant="ghost" size="sm" label="Close the notes" @click="dock = false"><template #icon><Icon name="x" /></template></Button></div>
              <p><strong>Wrona Metal</strong> pays by transfer: send 0146 after the money is in.</p>
              <p><strong>Lindqvist Boats</strong> takes the ropes and the fenders in one trip, Monday at seven.</p>
            </div>
          </template>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>Bare, for a page without areas</h2>
    <div class="frame low">
      <div class="screen">
        <AppShell title="Harlow Supplies" bare>
          <Page width="content"><PageHeader title="This order is on its way" /><p class="answer">2612-0143 left Bremen on Monday at 7:10 and is with you by noon. Somebody has to sign for the pallet.</p></Page>
        </AppShell>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* A screen of its own: the shell takes the form that fits its width, and what is fixed stays inside. */
.frame { --ui-shell-h: 32rem; box-sizing: content-box; height: 32rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.frame.low { --ui-shell-h: 20rem; height: 20rem; }
.screen { height: 100%; overflow: auto; }
.choice { margin-block-end: var(--ui-space-3); }
.devices { display: flex; flex-wrap: wrap; gap: var(--ui-space-6); }
.tablet { flex: 1 1 49rem; max-width: 56rem; }
.phone { width: 20rem; max-width: 100%; }
.head { display: flex; align-items: center; justify-content: space-between; }
.dock { display: grid; gap: var(--ui-space-3); padding: var(--ui-space-5); font-size: var(--ui-text-sm); }
.dock p, .ask, .answer { margin: 0; text-wrap: pretty; }
.ask { justify-self: end; align-self: end; max-width: 26rem; padding: var(--ui-space-3) var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-surface-2); }
.answer { max-width: 60ch; color: var(--ui-ink-2); }
</style>
