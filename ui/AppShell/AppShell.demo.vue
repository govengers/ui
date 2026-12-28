<script setup lang="ts">
import { computed, ref } from 'vue'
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
import Select from '../Select/Select.vue'
import Table, { type TableColumn } from '../Table/Table.vue'

// The areas change the address of this page only: what is current follows it as in an application.
const route = useRoute()
const area = (label: string, icon: NavItem['icon'], more: Partial<NavItem> = {}): NavItem => ({ label, icon, to: { query: { area: label.toLowerCase() } }, ...more })
const orders = area('Orders', 'list', { to: { query: {} }, count: 3 })
const nav: NavEntry[] = [area('Overview', 'house'), orders, area('Customers', 'users'), area('Items', 'package'), area('Settings', 'settings')]
const title = computed(() => {
  const name = String(route.query['area'] ?? 'orders')
  return name.charAt(0).toUpperCase() + name.slice(1)
})

const account: Account = {
  name: 'Jana Behrens',
  detail: 'Harlow Supplies',
  menu: [{ label: 'Profile', icon: 'user' }, { label: 'Dark theme', icon: 'moon' }, { label: 'Deutsch', icon: 'globe' }, { label: '-' }, { label: 'Sign out', icon: 'log-out' }],
}

/** The layout that goes with the look on screen. */
const layout = computed(() => [...brandLooks, ...looks].find(look => look.preset === preset.value)?.shell ?? 'bar')

const columns: TableColumn[] = [
  { key: 'number', label: 'Order' },
  { key: 'customer', label: 'Customer' },
  { key: 'status', label: 'Status' },
  { key: 'total', label: 'Total', align: 'end' },
]
interface Order { id: number; number: string; customer: string; status: string; total: string }
const rows: Order[] = [
  { id: 1, number: '2612-0148', customer: 'Lindqvist Boats', status: 'Waiting', total: '1.240,00 €' },
  { id: 2, number: '2612-0147', customer: 'Atelier Demir', status: 'Waiting', total: '386,50 €' },
  { id: 3, number: '2612-0146', customer: 'Wrona Metal', status: 'Waiting', total: '9.015,00 €' },
  { id: 4, number: '2612-0145', customer: 'Kestrel Coffee', status: 'Sent', total: '742,80 €' },
  { id: 5, number: '2612-0144', customer: 'Haus am See', status: 'Sent', total: '128,00 €' },
  { id: 6, number: '2612-0143', customer: 'Lindqvist Boats', status: 'Sent', total: '2.310,00 €' },
]

const layouts = (['bar', 'sidebar', 'top', 'tiles'] as const).map(value => ({ value, label: value }))
const chosen = ref<'bar' | 'sidebar' | 'top' | 'tiles'>('sidebar')
const grouped: NavEntry[] = [
  area('Overview', 'house'), orders, area('Customers', 'users'),
  { label: 'Warehouse', icon: 'warehouse', items: [area('Items', 'package'), area('Places', 'map-pin'), area('Counts', 'clipboard-list', { count: 2 })] },
  { label: 'Administration', icon: 'settings', folded: true, items: [area('People', 'users'), area('Printers', 'printer', { count: 1 }), area('Settings', 'settings')] },
]

const chats: NavEntry[] = [
  { label: 'Today', items: ['Stock count hall 3', 'Three late trucks', 'Labels of order 0148'].map((label, index) => ({ label, to: { query: { area: 'assistant', chat: `t${index}` } }, unread: index === 0 })) },
  { label: 'Last week', items: ['Shift plan over the holidays', 'Oil change of the forklifts', 'Shortest tour through hall 1', 'Pallet deposit owed to us'].map((label, index) => ({ label, to: { query: { area: 'assistant', chat: `w${index}` } }, unread: false })) },
]
const many: NavEntry[] = [...nav.slice(0, 4), area('Suppliers', 'truck'), area('Invoices', 'receipt-text', { count: 2 }), area('Calendar', 'calendar'), area('Files', 'folder'), area('Printers', 'printer', { count: 1 }), area('Settings', 'settings')]
const dock = ref(false)
</script>

<template>
  <section>
    <h2>The orders of a wholesaler, in the layout of the look on screen</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav" :account="account" :layout="layout">
          <template #actions>
            <Button variant="ghost" label="Search"><template #icon><Icon name="search" /></template></Button>
            <Button variant="ghost" label="Notifications"><template #icon><Icon name="bell" /></template></Button>
          </template>
          <Page>
            <PageHeader :title="title"><template #actions><Button variant="primary">New order</Button></template></PageHeader>
            <Table :columns="columns" :rows="rows" :row-key="row => (row as Order).id">
              <template #cell-status="{ row }"><Badge :variant="(row as Order).status === 'Sent' ? 'success' : 'warning'">{{ (row as Order).status }}</Badge></template>
            </Table>
          </Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>Groups that fold, in each layout</h2>
    <div class="controls"><Select v-model="chosen" :options="layouts" aria-label="Layout" /></div>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="grouped" :account="account" :layout="chosen">
          <Page><PageHeader :title="title" /></Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>The same application on a tablet and on a phone</h2>
    <div class="devices">
      <div class="frame tablet">
        <div class="screen">
          <AppShell title="Harlow Supplies" :nav="many" :account="account" :layout="layout">
            <Page><PageHeader :title="title" /><Table :columns="columns" :rows="rows" :row-key="row => (row as Order).id" /></Page>
          </AppShell>
        </div>
      </div>
      <div class="frame phone">
        <div class="screen">
          <AppShell title="Harlow Supplies" :nav="many" :account="account" :layout="layout">
            <Page><PageHeader :title="title" /><Table :columns="columns" :rows="rows" :row-key="row => (row as Order).id" /></Page>
          </AppShell>
        </div>
      </div>
    </div>
  </section>

  <section>
    <h2>A list of the application's own under the areas</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav.slice(0, 3)" :account="account" layout="sidebar">
          <template #navList><NavList :entries="chats" label="Conversations" size="sm" /></template>
          <Page><PageHeader :title="title" /></Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>More areas than the bar has room for</h2>
    <div class="frame low tablet">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="many" :account="account" layout="top">
          <Page><PageHeader :title="title" /></Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>A dock beside the page</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav" :account="account">
          <template #actions><Button variant="ghost" label="Notes" :aria-expanded="dock" @click="dock = !dock"><template #icon><Icon name="message-square" /></template></Button></template>
          <Page><PageHeader :title="title" /><Table :columns="columns" :rows="rows" :row-key="row => (row as Order).id" /></Page>
          <template v-if="dock" #dock><div class="dock"><strong>Notes on this list</strong><p>Wrona Metal pays by transfer: send after the money is in.</p></div></template>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>Bare, for a page without areas</h2>
    <div class="frame low">
      <div class="screen">
        <AppShell title="Harlow Supplies" bare>
          <Page width="content"><PageHeader title="You are signed out" /><p class="text">Close this window, or sign in again.</p></Page>
        </AppShell>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* A screen of its own: the shell takes the form that fits its width, and what is fixed stays inside. */
.frame { --ui-shell-h: 32rem; height: 32rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.frame.low { --ui-shell-h: 16rem; height: 16rem; }
.screen { height: 100%; overflow: auto; }
.controls { width: 12rem; margin-block-end: var(--ui-space-3); }
.devices { display: flex; flex-wrap: wrap; gap: var(--ui-space-6); }
.tablet { flex: 1 1 49rem; max-width: 56rem; }
.phone { width: 20rem; max-width: 100%; }
.dock { padding: var(--ui-space-5); }
.text, .dock p { margin: var(--ui-space-2) 0 0; color: var(--ui-ink-2); }
</style>
