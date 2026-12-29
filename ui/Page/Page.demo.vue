<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppShell, { type NavItem } from '../AppShell/AppShell.vue'
import Avatar from '../Avatar/Avatar.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import ItemList, { type ListItem } from '../ItemList/ItemList.vue'
import PageHeader from '../PageHeader/PageHeader.vue'
import PaneHead from '../Panes/PaneHead.vue'
import Panes, { type PaneName } from '../Panes/Panes.vue'
import Table, { type TableColumn, type TableSort } from '../Table/Table.vue'
import { formatNumber } from '../format'
import { useSubmit } from '../submit'
import Page from './Page.vue'

const { t, locale } = useI18n()

// The mailbox of a wholesaler for boats, on the morning of 28.12.
interface Line { from: string; at: string; text: string }
interface Thread { with: string; about: string; unread: number; lines: Line[] }
const me = 'Jana Behrens'
const threads: Thread[] = [
  { with: 'Bo Lindqvist', about: 'Fenders for the new pier', unread: 0, lines: [
    { from: 'Bo Lindqvist', at: '07:12', text: 'Morning Jana. We start on the pier on Monday. Can the eight fenders come together with the ropes?' },
    { from: me, at: '07:31', text: 'The ropes are packed. Of the fenders six are here, the last two come with the truck on Saturday.' },
    { from: 'Bo Lindqvist', at: '07:34', text: 'Then all of it on Monday, one trip. The crane is free from seven, after nine it belongs to the shipyard.' },
    { from: me, at: '07:52', text: 'I have the 6:40 tour for you: at the gate at seven. The driver needs somebody who signs for the pallet, 310 kg.' },
    { from: 'Bo Lindqvist', at: '08:05', text: 'Mikkel is there. Ring at the gate, the bell on the left works, the one on the right does not.' },
    { from: 'Bo Lindqvist', at: '08:06', text: 'And please the shackles in stainless this time, 10 mm, forty of them. The galvanised ones went brown after one winter.' },
  ] },
  { with: 'Aylin Demir', about: 'Address on invoice 2612-0147', unread: 1, lines: [
    { from: 'Aylin Demir', at: '07:40', text: 'The sum is right, but the address is our old one. We moved to Speicherhof 9 in November.' },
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
  { with: 'Lotte Vermeer', about: 'Stock count on 30 December', unread: 1, lines: [{ from: 'Lotte Vermeer', at: '22 Dec', text: 'Hall 3 first, the scanners are charged. We need four people from eight.' }] },
  { with: 'Nordkai Shipping', about: 'Pallets owed to us', unread: 0, lines: [{ from: 'Nordkai Shipping', at: '21 Dec', text: 'By our list it is 126, by yours 131. I will send ours on Tuesday.' }] },
  { with: 'Ruben Castell', about: 'Price list for spring', unread: 0, lines: [{ from: 'Ruben Castell', at: '18 Dec', text: 'Rope goes up by 3 %, everything else stays. The new list holds from 1 March.' }] },
]
const unread = ref(Object.fromEntries(threads.map(thread => [thread.with, thread.unread])))
const inbox = computed<ListItem[]>(() => threads.map(thread => ({ id: thread.with, title: thread.with, end: thread.lines.at(-1)!.at, text: thread.about, unread: unread.value[thread.with]! > 0 })))
const chosen = ref(threads[0]!.with)
const thread = computed(() => threads.find(each => each.with === chosen.value)!)
/** Where the person is: on a phone one pane is on the screen. What is chosen, with a press or by keys, counts as read. */
const pane = ref<PaneName>('list')
watch(chosen, (now) => { unread.value = { ...unread.value, [now]: 0 } })
const areas = computed<NavItem[]>(() => [{ label: 'Orders', icon: 'list', to: { query: { area: 'orders' } } }, { label: 'Messages', icon: 'mail', to: { query: {} }, count: Object.values(unread.value).reduce((sum, count) => sum + count, 0) }])

const nav: NavItem[] = [{ label: 'Orders', icon: 'list', to: { query: { area: 'orders' } } }, { label: 'Customers', icon: 'users', to: { query: {} } }]
const stored = ref({ name: 'Lindqvist Boats', city: 'Bremen' })
const draft = ref({ ...stored.value })
const changed = computed(() => JSON.stringify(draft.value) !== JSON.stringify(stored.value))
const { form, busy, done } = useSubmit(async () => {
  // What is typed while it is on its way was not sent.
  const sent = { ...draft.value }
  await new Promise(resolve => setTimeout(resolve, 600))
  stored.value = sent
})

// What left the house, month by month: twelve columns want the whole screen.
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const sales = [
  { group: 'Ropes', sums: [4210, 3985, 6120, 8745, 9310, 8860, 7425, 6890, 5230, 4415, 3870, 4660] },
  { group: 'Fenders', sums: [1870, 2140, 3905, 5480, 6235, 5915, 4780, 4120, 2990, 2265, 1740, 2085] },
  { group: 'Fittings', sums: [2635, 2710, 3340, 4175, 4820, 4390, 3985, 3610, 3155, 2840, 2475, 2930] },
  { group: 'Paint', sums: [890, 1465, 4730, 6920, 5385, 3150, 2240, 1795, 1320, 980, 745, 610] },
]
// The year first, so that a phone shows it too; the group stays there, and the months go by under the thumb.
const columns: TableColumn[] = [{ key: 'group', label: 'Group', sortable: true }, { key: 'year', label: '2026', align: 'end', sortable: 'desc' }, ...months.map(month => ({ key: month, label: month, align: 'end' as const, sortable: 'desc' as const }))]
const sort = ref<TableSort | null>({ key: 'year', direction: 'desc' })
const sum = (sums: readonly number[]): number => sums.reduce((all, each) => all + each, 0)
const ordered = computed(() => {
  const { key, direction } = sort.value ?? { key: 'year', direction: 'desc' }
  const of = ({ sums }: (typeof sales)[number]): number => key === 'year' ? sum(sums) : sums[months.indexOf(key)] ?? 0
  const up = [...sales].sort((one, other) => key === 'group' ? one.group.localeCompare(other.group) : of(one) - of(other))
  return direction === 'asc' ? up : up.reverse()
})
const rows = computed(() => ordered.value.map(({ group, sums }) => ({
  group,
  ...Object.fromEntries(sums.map((each, index) => [months[index]!, formatNumber(each, locale.value)])),
  year: formatNumber(sum(sums), locale.value),
})))
const reports: NavItem[] = [...nav.map(entry => ({ ...entry, to: { query: { area: entry.label } } })), { label: 'Reports', icon: 'chart-column', to: { query: {} } }]
</script>

<template>
  <section>
    <h2>A mailbox: its panes scroll, the page stands</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="areas" layout="top">
          <Page width="fill" data-page="messages.inbox">
            <Panes v-model="pane" :list="{ label: 'Messages', size: 19 }" :main="{ label: 'Conversation', of: chosen, min: 24 }">
              <template #list="{ room }">
                <PaneHead title="Messages" :level="1" />
                <ItemList v-model="chosen" label="Messages" :items="inbox" :follow="room !== 'narrow'" @open="pane = 'main'">
                  <template #lead="{ item }"><Avatar :name="item.title" size="sm" aria-hidden="true" /></template>
                </ItemList>
              </template>
              <template #main>
                <PaneHead :title="thread.about" />
                <div class="thread">
                  <div v-for="line in thread.lines" :key="line.text" class="line">
                    <Avatar :name="line.from" size="sm" aria-hidden="true" />
                    <div><p class="who"><strong>{{ line.from }}</strong><span>{{ line.at }}</span></p><p>{{ line.text }}</p></div>
                  </div>
                </div>
              </template>
            </Panes>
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
            <PageHeader :title="stored.name" :back="{ query: {} }" back-label="Customers" />
            <Card title="Address">
              <form class="fields" v-bind="form">
                <Field label="Name"><Input v-model="draft.name" name="name" required /></Field>
                <Field label="City"><Input v-model="draft.city" name="city" /></Field>
                <div class="save"><Button variant="primary" type="submit" data-action="updateCustomer" :loading="busy">Save</Button><span role="status">{{ !done ? '' : changed ? t('ui.unsavedChanges') : t('ui.barSaved') }}</span></div>
              </form>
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
            <Table v-model:sort="sort" :columns="columns" :rows="rows" row-key="group" narrow="columns" />
          </Page>
        </AppShell>
      </div>
    </div>
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 32rem; box-sizing: content-box; height: 32rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.frame.low { --ui-shell-h: 27rem; height: 27rem; }
.screen { height: 100%; overflow: auto; }
.fields { display: grid; gap: var(--ui-space-4); }
.save { display: flex; align-items: center; gap: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.thread { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); }
.line { display: flex; gap: var(--ui-space-3); max-width: 38rem; }
.line > :last-child { min-width: 0; }
.line p { margin: 0; overflow-wrap: anywhere; text-wrap: pretty; }
.line .who { display: flex; align-items: baseline; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
.who span { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; }
</style>
