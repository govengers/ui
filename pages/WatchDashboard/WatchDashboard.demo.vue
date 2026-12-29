<script setup lang="ts">
// The page in both arrangements, and in worlds of its own: a day on which everything is settled, one with more than a
// group shows at first, and the states a server can bring it into.
import InWorld from '@/fake/InWorld.vue'
import type { Shown, Tables } from '@/fake/data'
import type { FakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import WatchDashboard from './WatchDashboard.vue'

type World = FakeEngine<Tables, Shown>

function settled({ store }: World): void {
  for (const { id, status, dueAt } of [...store.tables.orders]) if (status === 'draft' || status === 'paid' || (status === 'open' && dueAt !== null)) store.remove('orders', id)
  for (const { id, status } of [...store.tables.jobs]) if (status === 'failed') store.remove('jobs', id)
  for (const { id, open } of [...store.tables.notifications]) if (open) store.remove('notifications', id)
}
/** Thirty orders more that are paid and wait to leave. */
function many({ store }: World): void {
  const paid = store.tables.orders.filter(({ status }) => status === 'shipped').slice(-30)
  for (const { id } of paid) store.update('orders', id, { status: 'paid', shippedAt: null })
}
</script>

<template>
  <!-- Each in a form of its own: the switches of two pages with one name would turn each other off. -->
  <section>
    <h2>A morning at a coffee roaster</h2>
    <form class="frame" @submit.prevent><WatchDashboard /></form>
  </section>
  <section>
    <h2>In two panes, with every reason written out</h2>
    <form class="frame" @submit.prevent><WatchDashboard arrange="panes" /></form>
  </section>
  <section>
    <h2>Everything is settled</h2>
    <form class="frame" @submit.prevent><InWorld :world="starter" :change="settled"><WatchDashboard /></InWorld></form>
  </section>
  <section>
    <h2>More than a group shows at first</h2>
    <form class="frame" @submit.prevent><InWorld :world="starter" :change="many"><WatchDashboard /></InWorld></form>
  </section>
  <section>
    <h2>While it loads</h2>
    <form class="frame" @submit.prevent><InWorld :world="starter" show="loading"><WatchDashboard /></InWorld></form>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <form class="frame" @submit.prevent><InWorld :world="starter" show="error"><WatchDashboard /></InWorld></form>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
/* Six pages below each other: the strip of one would lie over the head of the next as it comes into sight. */
.frame :deep(.day) { position: static; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
