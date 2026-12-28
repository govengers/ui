<script setup lang="ts">
import { computed, ref } from 'vue'
import AppShell, { type NavItem } from '../../AppShell/AppShell.vue'
import Button from '../../Button/Button.vue'
import Page from '../../Page/Page.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import type { SessionIdentity } from '../../session'
import ImpersonationBanner from './ImpersonationBanner.vue'

// Jonas helps Marlene with her orders and sees what she sees.
const jonas: SessionIdentity = { provider: 'password', subject: 'u-1', name: 'Jonas Reiter', active: true, roles: ['admin'] }
const marlene: SessionIdentity = { provider: 'password', subject: 'u-2', name: 'Marlene Okafor', active: true, roles: [], impersonator: jonas }
const inMinutes = (minutes: number): string => new Date(Date.now() + minutes * 60_000).toISOString()
const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))

const identity = ref<SessionIdentity>({ ...marlene, impersonationEndsAt: inMinutes(42) })
const acting = computed(() => identity.value.impersonator !== undefined)
async function stop(): Promise<void> {
  await wait(600)
  identity.value = jonas
}
async function refuse(): Promise<void> {
  await wait(400)
  throw new Error('no answer')
}

const nav: NavItem[] = [{ label: 'Orders', icon: 'list', to: { query: {} } }, { label: 'Customers', icon: 'users', to: { query: { area: 'customers' } } }]
const columns: TableColumn[] = [{ key: 'number', label: 'Order' }, { key: 'customer', label: 'Customer' }, { key: 'total', label: 'Total', align: 'end' }]
const customers = ['Lindqvist Boats', 'Atelier Demir', 'Wrona Metal', 'Kestrel Coffee', 'Haus am See']
const rows = Array.from({ length: 14 }, (_, index) => ({ number: `2612-${String(148 - index).padStart(4, '0')}`, customer: customers[index % 5], total: `${(index * 137) % 900 + 86},00 €` }))
</script>

<template>
  <section>
    <h2>Helping a colleague in her account: scroll, it stays</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav" :account="{ name: identity.name!, menu: [] }">
          <template #banners><ImpersonationBanner :identity="identity" :stop="stop" /></template>
          <Page>
            <PageHeader title="Orders"><template #actions><Button :disabled="acting" @click="identity = { ...marlene, impersonationEndsAt: inMinutes(42) }">Act as Marlene Okafor</Button></template></PageHeader>
            <Table :columns="columns" :rows="rows" row-key="number" sticky-header />
          </Page>
        </AppShell>
      </div>
    </div>
  </section>
  <section>
    <h2>Read-only, the end not known</h2>
    <ImpersonationBanner :identity="marlene" :stop="stop" read-only />
  </section>
  <section>
    <h2>The last two minutes in seconds</h2>
    <ImpersonationBanner :identity="marlene" :stop="stop" :ends-at="inMinutes(1.5)" />
  </section>
  <section>
    <h2>Stop does not go through: press it</h2>
    <ImpersonationBanner :identity="marlene" :stop="refuse" :sign-out="() => undefined" :ends-at="inMinutes(42)" />
  </section>
  <section>
    <h2>Time is up</h2>
    <ImpersonationBanner :identity="marlene" :stop="stop" :ends-at="inMinutes(-1)" />
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 30rem; height: 30rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.screen { height: 100%; overflow: auto; }
</style>
