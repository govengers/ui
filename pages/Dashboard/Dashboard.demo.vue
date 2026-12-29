<script setup lang="ts">
// The page in worlds of its own: a working morning, a day on which everything is done, a shop with one
// order and one without any, and the states a server can bring it into.
import InWorld from '@/fake/InWorld.vue'
import type { Shown, Tables } from '@/fake/data'
import type { FakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import Dashboard from './Dashboard.vue'

type World = FakeEngine<Tables, Shown>

/** Takes the orders away for which `gone` says so, and every job. */
function without({ store }: World, gone: (order: Tables['orders'][number]) => boolean): void {
  for (const order of [...store.tables.orders].filter(gone)) store.remove('orders', order.id)
  for (const job of [...store.tables.jobs]) store.remove('jobs', job.id)
}
function done(engine: World): void {
  without(engine, (order) => ['draft', 'open', 'paid'].includes(order.status))
  for (const customer of engine.store.tables.customers) if (customer.status === 'onHold') engine.store.update('customers', customer.id, { status: 'active' })
}
function first(engine: World): void {
  const newest = engine.store.tables.orders.reduce((latest, order) => (order.createdAt > latest.createdAt ? order : latest))
  without(engine, (order) => order.id !== newest.id)
}
</script>

<template>
  <section>
    <h2>A morning at a coffee roaster</h2>
    <div class="frame"><InWorld :world="starter"><Dashboard /></InWorld></div>
  </section>
  <section>
    <h2>Everything is paid and on its way</h2>
    <div class="frame"><InWorld :world="starter" :change="done"><Dashboard /></InWorld></div>
  </section>
  <section>
    <h2>The day of the first order</h2>
    <div class="frame"><InWorld :world="starter" :change="first"><Dashboard /></InWorld></div>
  </section>
  <section>
    <h2>Before the first order</h2>
    <div class="frame"><InWorld :world="starter" show="empty"><Dashboard /></InWorld></div>
  </section>
  <section>
    <h2>While it loads</h2>
    <div class="frame"><InWorld :world="starter" show="loading"><Dashboard /></InWorld></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><InWorld :world="starter" show="error"><Dashboard /></InWorld></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a Card rendered as a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
