<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { looks } from '@/looks'
import { brandLooks, preset } from '@/presets'
import AppShell, { type NavItem } from '../../AppShell/AppShell.vue'
import Button from '../../Button/Button.vue'
import Page from '../../Page/Page.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import { formatCurrency } from '../../format'
import type { SessionIdentity } from '../../session'
import ImpersonationBanner from './ImpersonationBanner.vue'

const { locale } = useI18n()
// Jonas helps Marlene with her orders and sees what she sees.
const jonas: SessionIdentity = { provider: 'password', subject: 'u-1', name: 'Jonas Reiter', active: true, roles: ['admin'] }
const marlene: SessionIdentity = { provider: 'password', subject: 'u-2', name: 'Marlene Okafor', email: 'marlene@harlow.example', active: true, roles: [], impersonator: jonas }
const inMinutes = (minutes: number): string => new Date(Date.now() + minutes * 60_000).toISOString()
const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))

const identity = ref<SessionIdentity>({ ...marlene, impersonationEndsAt: inMinutes(42) })
const acting = computed(() => identity.value.impersonator !== undefined)
async function stop(): Promise<void> {
  await wait(600)
  identity.value = jonas
}
// The other bars stand for themselves: each can be left and entered again.
const bars = reactive({ readOnly: true, last: true, refused: true, over: true })
const ends = ref({ last: inMinutes(1.5), over: inMinutes(-1) })
const leave = (name: keyof typeof bars) => async (): Promise<void> => { await wait(600); bars[name] = false }
function enter(name: keyof typeof bars): void {
  ends.value = { last: inMinutes(1.5), over: inMinutes(-1) }
  bars[name] = true
}
let tries = 0
/** Without an answer the first time, with one the second time. */
async function refuse(): Promise<void> {
  await wait(400)
  if (tries++ % 2 === 0) throw new Error('no answer')
  bars.refused = false
}

// Pressed once already, so that one sees what it says then.
const refused = ref<HTMLElement | null>(null)
onMounted(() => refused.value?.querySelector<HTMLButtonElement>('[data-action="stopImpersonation"]')?.click())
const start = (): void => { identity.value = { ...marlene, impersonationEndsAt: inMinutes(42) } }

const nav: NavItem[] = [{ label: 'Orders', icon: 'list', to: { query: {} } }, { label: 'Customers', icon: 'users', to: { query: { area: 'customers' } } }]
/** The layout that goes with the look on screen. */
const layout = computed(() => [...brandLooks, ...looks].find(look => look.preset === preset.value)?.shell ?? 'bar')
const columns: TableColumn[] = [{ key: 'number', label: 'Order' }, { key: 'customer', label: 'Customer' }, { key: 'status', label: 'Status' }, { key: 'total', label: 'Total', align: 'end' }]
const orders = [
  ['2612-0148', 'Lindqvist Boats', 'Waiting', 1240], ['2612-0147', 'Atelier Demir', 'Waiting', 386.5], ['2612-0146', 'Wrona Metal', 'Packed', 9015.4], ['2612-0145', 'Kestrel Coffee', 'Sent', 742.8],
  ['2612-0144', 'Haus am See', 'Sent', 128], ['2612-0143', 'Lindqvist Boats', 'Sent', 2310.25], ['2612-0142', 'Wrona Metal', 'Sent', 418], ['2612-0141', 'Hafenkombüse', 'Sent', 96.4],
  ['2612-0140', 'Kestrel Coffee', 'Sent', 742.8], ['2612-0139', 'Atelier Demir', 'Sent', 1055.75], ['2612-0138', 'Segelschule Nord', 'Sent', 3480], ['2612-0137', 'Haus am See', 'Sent', 214.9],
] as const
const rows = computed(() => orders.map(([number, customer, status, total]) => ({ number, customer, status, total: formatCurrency(total, locale.value, 'EUR') })))
</script>

<template>
  <section>
    <h2>Helping a colleague in her account</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav" :account="{ name: identity.name!, menu: acting ? [] : [{ label: 'Act as Marlene Okafor', icon: 'eye', run: start }] }" :layout="layout">
          <template #banners><ImpersonationBanner :identity="identity" :stop="stop" /></template>
          <Page>
            <PageHeader title="Orders" :actions="acting ? [] : [{ label: 'Act as Marlene Okafor', run: start }]" />
            <Table :columns="columns" :rows="rows" row-key="number" />
          </Page>
        </AppShell>
      </div>
    </div>
  </section>
  <section>
    <h2>Read-only, the end not known</h2>
    <ImpersonationBanner :identity="bars.readOnly ? marlene : jonas" :stop="leave('readOnly')" read-only />
    <Button v-if="!bars.readOnly" @click="enter('readOnly')">Act as Marlene Okafor</Button>
  </section>
  <section>
    <h2>The last two minutes in seconds</h2>
    <ImpersonationBanner :identity="bars.last ? marlene : jonas" :stop="leave('last')" :ends-at="ends.last" />
    <Button v-if="!bars.last" @click="enter('last')">Act as Marlene Okafor</Button>
  </section>
  <section ref="refused">
    <h2>Stop did not go through</h2>
    <ImpersonationBanner :identity="bars.refused ? marlene : jonas" :stop="refuse" :sign-out="() => { bars.refused = false }" :ends-at="identity.impersonationEndsAt ?? inMinutes(42)" />
    <Button v-if="!bars.refused" @click="enter('refused')">Act as Marlene Okafor</Button>
  </section>
  <section>
    <h2>Time is up</h2>
    <ImpersonationBanner :identity="bars.over ? marlene : jonas" :stop="leave('over')" :ends-at="ends.over" />
    <Button v-if="!bars.over" @click="enter('over')">Act as Marlene Okafor</Button>
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 30rem; box-sizing: content-box; height: 30rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.screen { height: 100%; overflow: auto; }
</style>
