<script setup lang="ts">
// The page in its three forms, and in worlds of its own: everything shipped, before the first order, and the states a
// server can bring it into.
import InWorld from '@/fake/InWorld.vue'
import type { Shown, Tables } from '@/fake/data'
import type { FakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import { provideUndo } from '../../ui/undo'
import MosaicDashboard from './MosaicDashboard.vue'

// An application does this once, in its root component.
provideUndo()

function shipped({ store }: FakeEngine<Tables, Shown>): void {
  for (const { id, status } of store.tables.orders) if (status === 'paid') store.update('orders', id, { status: 'shipped' })
}
</script>

<template>
  <section>
    <h2>The morning at a roastery</h2>
    <div class="frame"><MosaicDashboard /></div>
  </section>
  <section>
    <h2>The same morning, for people who know their customers by sight</h2>
    <div class="frame"><MosaicDashboard pictures /></div>
  </section>
  <section>
    <h2>The same morning at the packing bench, one order at a time</h2>
    <div class="frame"><MosaicDashboard arrange="next" /></div>
  </section>
  <section>
    <h2>Everything is on its way</h2>
    <div class="frame"><InWorld :world="starter" :change="shipped"><MosaicDashboard /></InWorld></div>
  </section>
  <section>
    <h2>Before the first order</h2>
    <div class="frame"><InWorld :world="starter" show="empty"><MosaicDashboard /></InWorld></div>
  </section>
  <section>
    <h2>While it loads</h2>
    <div class="frame"><InWorld :world="starter" show="loading"><MosaicDashboard /></InWorld></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><InWorld :world="starter" show="error"><MosaicDashboard /></InWorld></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
</style>
