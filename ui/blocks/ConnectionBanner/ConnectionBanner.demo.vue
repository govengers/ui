<script setup lang="ts">
import { ref } from 'vue'
import type { LiveConnection, LiveStatus } from '@/api/runtime'
import AppShell, { type NavItem } from '../../AppShell/AppShell.vue'
import Button from '../../Button/Button.vue'
import Card from '../../Card/Card.vue'
import Page from '../../Page/Page.vue'
import PageHeader from '../../PageHeader/PageHeader.vue'
import ConnectionBanner from './ConnectionBanner.vue'

// A connection that breaks at the press of a Button; the application's own is in no trouble.
const listeners = new Set<(status: LiveStatus) => void>()
const connection = { status: 'open' as LiveStatus, onStatus(listener: (status: LiveStatus) => void) { listeners.add(listener); return () => { listeners.delete(listener) } } }
const old = ref(false)
const now = ref('Nothing')
const trouble: Record<string, () => void> = {
  Nothing: () => set('open'),
  'No network': () => { set('reconnecting'); window.dispatchEvent(new Event('offline')) },
  'No answer from the server': () => set('reconnecting'),
  'The session ends': () => set('ended'),
  'A newer version': () => { old.value = true },
}
function set(status: LiveStatus): void {
  connection.status = status
  for (const listener of listeners) listener(status)
}
function choose(name: string): void {
  window.dispatchEvent(new Event('online'))
  old.value = false
  now.value = name
  trouble[name]!()
}

const nav: NavItem[] = [{ label: 'Counts', icon: 'clipboard-list', to: { query: {} } }, { label: 'Places', icon: 'map-pin', to: { query: { area: 'places' } } }]
const causes = ['offline', 'server', 'session', 'version', 'back'] as const
const refuse = (): Promise<void> => new Promise((_, reject) => setTimeout(() => reject(new Error('no answer')), 700))
</script>

<template>
  <section>
    <h2>A stock count goes on while the connection does not: choose what breaks</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav">
          <template #banners><ConnectionBanner :connection="connection as unknown as LiveConnection" :outdated="old" :reconnect="() => choose('Nothing')" /></template>
          <Page>
            <PageHeader title="Count of hall 3" subtitle="42 of 160 places counted" />
            <Card title="What breaks">
              <div class="choice"><Button v-for="(_, name) in trouble" :key="name" size="sm" :variant="name === now ? 'primary' : 'secondary'" :aria-pressed="name === now" @click="choose(name)">{{ name }}</Button></div>
            </Card>
          </Page>
        </AppShell>
      </div>
    </div>
  </section>
  <section>
    <h2>What it says</h2>
    <div class="states">
      <div v-for="cause in causes" :key="cause" class="state"><ConnectionBanner :force="cause" /></div>
    </div>
  </section>
  <section>
    <h2>In the words of the application, with a way to try again that fails: press it</h2>
    <div class="state"><ConnectionBanner force="offline" still="Counting goes on; the counts are sent when you are back in reach." :reconnect="refuse" /></div>
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 26rem; height: 26rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.screen { height: 100%; overflow: auto; }
.choice { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.states { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr)); gap: var(--ui-space-2); }
.state { --ui-sticky-top: 0rem; min-height: 9.5rem; }
</style>
