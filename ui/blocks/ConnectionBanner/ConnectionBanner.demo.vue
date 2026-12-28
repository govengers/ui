<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppShell, { type NavItem } from '../../AppShell/AppShell.vue'
import Page from '../../Page/Page.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import { formatNumber } from '../../format'
import ConnectionBanner from './ConnectionBanner.vue'

const { locale } = useI18n()

const cause = ref<'offline' | 'server' | 'session' | 'version' | 'back'>('offline')
const causes = [{ value: 'offline', label: 'No network' }, { value: 'server', label: 'No answer' }, { value: 'session', label: 'Signed out' }, { value: 'version', label: 'Old page' }, { value: 'back', label: 'Back again' }] as const
/** Without a network trying again does not help; signing in and reloading do. */
async function reconnect(): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 700))
  if (cause.value === 'offline') throw new Error('no network')
  cause.value = 'back'
}

const nav: NavItem[] = [{ label: 'Counts', icon: 'clipboard-list', to: { query: {} } }, { label: 'Places', icon: 'map-pin', to: { query: { area: 'places' } } }, { label: 'Items', icon: 'package', to: { query: { area: 'items' } } }]
const columns: TableColumn[] = [{ key: 'place', label: 'Place' }, { key: 'item', label: 'Item' }, { key: 'booked', label: 'Booked', align: 'end' }, { key: 'counted', label: 'Counted', align: 'end' }]
const counts = [['3-14-B', 'Mooring line, 14 mm, 50 m', 64, 52], ['3-20-A', 'Fender, 80 cm, navy', 110, 118], ['3-21-C', 'Shackle, stainless, 10 mm', 1480, 1480], ['3-22-A', 'Boat hook, 2.1 m', 12, 12], ['3-22-B', 'Anchor, 10 kg', 9, 9]] as const
const rows = computed(() => counts.map(([place, item, booked, counted]) => ({ place, item, booked: formatNumber(booked, locale.value), counted: formatNumber(counted, locale.value) })))
</script>

<template>
  <section>
    <h2>A stock count while the network is away</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav">
          <template #banners><ConnectionBanner :force="cause" :reconnect="reconnect" /></template>
          <Page>
            <PageHeader title="Count of hall 3" subtitle="42 of 160 places counted" :actions="[{ label: 'Next place', primary: true }]" />
            <Table :columns="columns" :rows="rows" row-key="place" />
          </Page>
        </AppShell>
      </div>
    </div>
    <SegmentedControl v-model="cause" :options="causes" label="What keeps it from the server" class="choice" />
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
.frame { --ui-shell-h: 28rem; height: 28rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.screen { height: 100%; overflow: auto; }
.choice { margin-block-start: var(--ui-space-3); }
.state { --ui-sticky-top: 0px; min-height: 4.5rem; }
</style>
