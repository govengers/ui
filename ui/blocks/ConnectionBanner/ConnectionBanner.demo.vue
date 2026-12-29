<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppShell, { type NavItem } from '../../AppShell/AppShell.vue'
import Page from '../../Page/Page.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import Switch from '../../Switch/Switch.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import { formatNumber } from '../../format'
import ImpersonationBanner from '../ImpersonationBanner/ImpersonationBanner.vue'
import ConnectionBanner from './ConnectionBanner.vue'

const { locale } = useI18n()

const cause = ref<'offline' | 'server' | 'session' | 'version' | 'back'>('offline')
const causes = [{ value: 'offline', label: 'Offline' }, { value: 'server', label: 'No answer' }, { value: 'session', label: 'Signed out' }, { value: 'version', label: 'Old page' }, { value: 'back', label: 'Back again' }] as const
/** Without a network trying again does not help; signing in and reloading do. */
async function reconnect(): Promise<void> {
  const tried = cause.value
  await new Promise(resolve => setTimeout(resolve, 700))
  if (tried === 'offline') throw new Error('no network')
  if (cause.value !== tried) return
  cause.value = 'back'
}

// Whose account it is stays in sight, whatever happens to the connection.
const asMarlene = ref(false)
const jonas = { provider: 'company', subject: 'jonas', name: 'Jonas Brandt', active: true, roles: ['admin'] }
const identity = computed(() => asMarlene.value ? { provider: 'company', subject: 'marlene', name: 'Marlene Okafor', active: true, roles: ['stock'], impersonator: jonas } : jonas)

const nav: NavItem[] = [{ label: 'Counts', icon: 'clipboard-list', to: { query: {} } }, { label: 'Places', icon: 'map-pin', to: { query: { area: 'places' } } }, { label: 'Items', icon: 'package', to: { query: { area: 'items' } } }]
const columns: TableColumn[] = [{ key: 'place', label: 'Place' }, { key: 'item', label: 'Item' }, { key: 'booked', label: 'Booked', align: 'end' }, { key: 'counted', label: 'Counted', align: 'end' }]
const counts = [['3-14-B', 'Mooring line, 14 mm, 50 m', 64, 52], ['3-20-A', 'Fender, 80 cm, navy', 110, 118], ['3-21-C', 'Shackle, stainless, 10 mm', 1480, 1480], ['3-22-A', 'Boat hook, 2.1 m', 12, 12], ['3-22-B', 'Anchor, 10 kg', 9, 9]] as const
/** Counting goes on without a connection: that is the point of this screen. */
const done = ref(3)
const rows = computed(() => counts.map(([place, item, booked, counted], at) => ({ place, item, booked: formatNumber(booked, locale.value), counted: at < done.value ? formatNumber(counted, locale.value) : '' })))
const next = computed(() => counts[done.value]?.[0])
const actions = computed(() => [next.value ? { label: `Count ${next.value}`, primary: true, run: () => { done.value++ } } : { label: 'Count again', run: () => { done.value = 0 } }])
</script>

<template>
  <section>
    <h2>A stock count while the network is away</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav">
          <template #banners><ConnectionBanner :force="cause" :reconnect="reconnect" still="Counting goes on." /><ImpersonationBanner :identity="identity" :stop="async () => { asMarlene = false }" /></template>
          <Page>
            <PageHeader title="Count of hall 3" :subtitle="`${39 + done} of 160 places counted`" :actions="actions" />
            <Table :columns="columns" :rows="rows" row-key="place" />
          </Page>
        </AppShell>
      </div>
    </div>
    <div class="choice">
      <SegmentedControl v-model="cause" :options="causes" label="What keeps it from the server" />
      <Switch v-model="asMarlene" label="In the account of Marlene Okafor" />
    </div>
  </section>
  <section>
    <h2>In the words of an application whose work goes on</h2>
    <div class="state"><ConnectionBanner force="offline" still="Counting goes on, the counts are sent when you are back." /></div>
  </section>
  <section>
    <h2>Nothing to press: it keeps trying by itself</h2>
    <div class="state"><ConnectionBanner force="server" /></div>
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 28rem; box-sizing: content-box; height: 28rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.screen { height: 100%; overflow: auto; }
.choice { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3) var(--ui-space-6); margin-block-start: var(--ui-space-3); }
.state { border: solid var(--ui-border); border-width: 0 var(--ui-border-width) var(--ui-border-width); }
</style>
