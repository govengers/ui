<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import AppShell, { type NavItem } from '../AppShell/AppShell.vue'
import Avatar from '../Avatar/Avatar.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import NavList from '../NavList/NavList.vue'
import PageHeader from '../PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { formatNumber } from '../format'
import Page from './Page.vue'

const route = useRoute()
const { locale } = useI18n()

// The mailbox of a wholesaler for boats, on the morning of 28.12.
interface Line { from: string; at: string; text: string }
interface Thread { with: string; about: string; unread: number; lines: Line[] }
const me = 'Jana Behrens'
const threads: Thread[] = [
  { with: 'Bo Lindqvist', about: 'Fenders for the new pier', unread: 2, lines: [
    { from: 'Bo Lindqvist', at: '07:12', text: 'Morning Jana. We start on the pier on Monday. Can the eight fenders come together with the ropes?' },
    { from: me, at: '07:31', text: 'The ropes are packed. Of the fenders six are here, the last two come with the truck on Saturday.' },
    { from: 'Bo Lindqvist', at: '07:34', text: 'Then all of it on Monday, one trip. The crane is free from seven, after nine it belongs to the shipyard.' },
    { from: me, at: '07:52', text: 'I have the 6:40 tour for you: at the gate at seven. The driver needs somebody who signs for the pallet, 310 kg.' },
    { from: 'Bo Lindqvist', at: '08:05', text: 'Mikkel is there. Ring at the gate, the bell on the left works, the one on the right does not.' },
    { from: 'Bo Lindqvist', at: '08:06', text: 'And please the shackles in stainless this time, 10 mm, forty of them. The galvanised ones went brown after one winter.' },
  ] },
  { with: 'Aylin Demir', about: 'Address on invoice 2612-0147', unread: 1, lines: [
    { from: 'Aylin Demir', at: '08:20', text: 'The sum is right, but the address is our old one. We moved to Speicherhof 9 in November.' },
  ] },
  { with: 'Tomasz Wrona', about: 'Profiles for hall 3', unread: 0, lines: [
    { from: 'Tomasz Wrona', at: 'yesterday', text: 'We can deliver 40 profiles this year and the remaining 25 on 11 January. Is that early enough?' },
    { from: me, at: 'yesterday', text: 'It is. The racks go up from the door inwards, 40 last us until then.' },
  ] },
  { with: 'Haus am See', about: 'Two boat hooks came broken', unread: 0, lines: [
    { from: 'Haus am See', at: 'yesterday', text: 'Two of the six hooks have a crack at the socket. Photos are attached. Do you need them back?' },
    { from: me, at: 'yesterday', text: 'No, keep them for spare parts. Two new ones left with today\'s parcel.' },
  ] },
  { with: 'Kestrel Coffee', about: 'Next delivery', unread: 0, lines: [{ from: 'Kestrel Coffee', at: '23 Dec', text: 'We are closed until 6 January. Please keep our order until then.' }] },
  { with: 'Lotte Vermeer', about: 'Stock count on 30 December', unread: 0, lines: [{ from: 'Lotte Vermeer', at: '22 Dec', text: 'Hall 3 first, the scanners are charged. We need four people from eight.' }] },
  { with: 'Nordkai Shipping', about: 'Pallets owed to us', unread: 0, lines: [{ from: 'Nordkai Shipping', at: '21 Dec', text: 'By our list it is 126, by yours 131. I will send ours on Tuesday.' }] },
  { with: 'Ruben Castell', about: 'Price list for spring', unread: 0, lines: [{ from: 'Ruben Castell', at: '18 Dec', text: 'Rope goes up by 3 %, everything else stays. The new list holds from 1 March.' }] },
]
const inbox = threads.map((thread, index) => ({ label: thread.with, to: { query: { thread: String(index) } }, count: thread.unread, unread: thread.unread > 0 }))
const chosen = computed(() => route.query['thread'] === undefined ? undefined : Number(route.query['thread']))
const thread = computed(() => threads[chosen.value ?? 0]!)
const areas: NavItem[] = [{ label: 'Orders', icon: 'list', to: { query: { area: 'orders' } } }, { label: 'Messages', icon: 'mail', to: { query: {} }, count: 3 }]

const nav: NavItem[] = [{ label: 'Orders', icon: 'list', to: { query: { area: 'orders' } } }, { label: 'Customers', icon: 'users', to: { query: {} } }]
const name = ref('Lindqvist Boats')
const city = ref('Bremen')

// What left the house, month by month: twelve columns want the whole screen.
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const sales = [
  { group: 'Ropes', sums: [4210, 3985, 6120, 8745, 9310, 8860, 7425, 6890, 5230, 4415, 3870, 4660] },
  { group: 'Fenders', sums: [1870, 2140, 3905, 5480, 6235, 5915, 4780, 4120, 2990, 2265, 1740, 2085] },
  { group: 'Fittings', sums: [2635, 2710, 3340, 4175, 4820, 4390, 3985, 3610, 3155, 2840, 2475, 2930] },
  { group: 'Paint', sums: [890, 1465, 4730, 6920, 5385, 3150, 2240, 1795, 1320, 980, 745, 610] },
]
const columns: TableColumn[] = [{ key: 'group', label: 'Group' }, ...months.map(month => ({ key: month, label: month, align: 'end' as const, hideOnPhone: true })), { key: 'year', label: '2026', align: 'end' }]
const rows = computed(() => sales.map(({ group, sums }) => ({
  group,
  ...Object.fromEntries(sums.map((sum, index) => [months[index]!, formatNumber(sum, locale.value)])),
  year: formatNumber(sums.reduce((all, sum) => all + sum, 0), locale.value),
})))
const reports: NavItem[] = [...nav.map(entry => ({ ...entry, to: { query: { area: entry.label } } })), { label: 'Reports', icon: 'chart-column', to: { query: {} } }]
</script>

<template>
  <section>
    <h2>A mailbox: its panes scroll, the page stands</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="areas" layout="top">
          <Page width="fill" data-page="messages.inbox" class="edges">
            <div class="panes" :data-open="chosen !== undefined || undefined">
              <div class="list">
                <NavList :entries="inbox" label="Messages" :current="inbox[chosen ?? 0]">
                  <template #lead="{ item }"><Avatar :name="item.label" size="sm" aria-hidden="true" /></template>
                </NavList>
              </div>
              <article class="thread">
                <Button class="back" variant="ghost" size="sm" :to="{ query: {} }"><template #icon><Icon name="chevron-left" /></template>Messages</Button>
                <h3>{{ thread.about }}</h3>
                <div v-for="line in thread.lines" :key="line.text" class="line">
                  <Avatar :name="line.from" size="sm" aria-hidden="true" />
                  <div><p class="who"><strong>{{ line.from }}</strong><span>{{ line.at }}</span></p><p>{{ line.text }}</p></div>
                </div>
              </article>
            </div>
          </Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>A form, as wide as one reads, on the left edge of the list it came from</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav">
          <Page width="content" data-page="customers.edit">
            <PageHeader title="Edit customer" :back="{ query: {} }" back-label="Customers" />
            <Card title="Address">
              <div class="fields">
                <Field label="Name"><Input v-model="name" name="name" /></Field>
                <Field label="City"><Input v-model="city" name="city" /></Field>
                <div><Button variant="primary">Save</Button></div>
              </div>
            </Card>
          </Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>Twelve months side by side, as wide as the screen</h2>
    <div class="frame low">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="reports" layout="top">
          <Page width="full" data-page="reports.sales">
            <PageHeader title="Sales by month" subtitle="EUR, net, without returns" />
            <Table :columns="columns" :rows="rows" row-key="group" />
          </Page>
        </AppShell>
      </div>
    </div>
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 32rem; height: 32rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.frame.low { --ui-shell-h: 27rem; height: 27rem; }
.screen { height: 100%; overflow: auto; }
.fields { display: grid; gap: var(--ui-space-4); }
/* Panes that reach the edges. */
.edges { --ui-page-p: 0px; }
.panes { display: grid; grid-template: minmax(0, 1fr) / 17rem minmax(0, 1fr); }
.list, .thread { overflow: auto; overscroll-behavior: contain; }
.list { padding: var(--ui-space-3); border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.thread { padding: var(--ui-space-6); background: var(--ui-surface); }
.back { display: none; margin: calc(-1 * var(--ui-space-3)) 0 var(--ui-space-2) calc(-1 * var(--ui-space-3)); }
.thread h3 { margin-block-end: var(--ui-space-5); font-size: var(--ui-text-xl); }
.line { display: flex; gap: var(--ui-space-3); max-width: 38rem; margin-block-end: var(--ui-space-5); }
.line p { margin: 0; text-wrap: pretty; }
.line .who { display: flex; align-items: baseline; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
.who span { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; }
/* One pane at a time on a phone. */
@media (max-width: 48rem) {
  .panes { grid-template-columns: minmax(0, 1fr); }
  .panes[data-open] > .list, .panes:not([data-open]) > .thread { display: none; }
  .list { border: 0; }
  .thread { padding: var(--ui-space-4); }
  .back { display: inline-flex; margin-block-start: 0; }
}
</style>
