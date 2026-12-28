<script setup lang="ts">
// The page in worlds of its own: a year in the books, a day on which nobody owes anything, the first
// weeks of a business, and the states a server can bring it into.
import InWorld from '@/fake/InWorld.vue'
import type { Shown, Tables } from '@/fake/data'
import type { FakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import FigureDashboard from './FigureDashboard.vue'

type World = FakeEngine<Tables, Shown>

/** Takes the orders away for which `gone` says so. */
function without({ store }: World, gone: (order: Tables['orders'][number]) => boolean): void {
  for (const order of [...store.tables.orders].filter(gone)) store.remove('orders', order.id)
}
const settled = (engine: World): void => without(engine, (order) => order.status === 'open')
function first(engine: World): void {
  const own = [...engine.store.tables.orders].reverse()
  const month = own[0]!.createdAt.slice(0, 7)
  const kept = [own.find((order) => order.status === 'shipped' && order.createdAt.slice(0, 7) !== month), own.find((order) => order.status === 'open')]
  without(engine, (order) => !kept.includes(order))
}
</script>

<template>
  <section>
    <h2>How the year went at a coffee roaster</h2>
    <div class="frame"><InWorld :world="starter"><FigureDashboard /></InWorld></div>
  </section>
  <section>
    <h2>The same year as an account, for people who add up</h2>
    <div class="frame"><InWorld :world="starter"><FigureDashboard arrange="account" /></InWorld></div>
  </section>
  <section>
    <h2>Nobody owes anything</h2>
    <div class="frame"><InWorld :world="starter" :change="settled"><FigureDashboard /></InWorld></div>
  </section>
  <section>
    <h2>One order paid, one on its way to be</h2>
    <div class="frame"><InWorld :world="starter" :change="first"><FigureDashboard /></InWorld></div>
  </section>
  <section>
    <h2>Before the first order</h2>
    <div class="frame"><InWorld :world="starter" show="empty"><FigureDashboard /></InWorld></div>
  </section>
  <section>
    <h2>While it loads</h2>
    <div class="frame"><InWorld :world="starter" show="loading"><FigureDashboard /></InWorld></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><InWorld :world="starter" show="error"><FigureDashboard /></InWorld></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
