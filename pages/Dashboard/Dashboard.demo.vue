<script setup lang="ts">
// The page against worlds of their own: a working morning, a day on which everything is done, a shop with
// one order and one without any, and the states a server can bring it into.
import { computed, defineComponent, onScopeDispose, provide, type PropType } from 'vue'
import { createLivePair, type LivePair } from '@/api/runtime'
import { livePairKey } from '@/api/vue'
import type { Shown, Tables } from '@/fake/data'
import { createFakeEngine, type FakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import Dashboard from './Dashboard.vue'

type World = FakeEngine<Tables, Shown>

const pairs: LivePair[] = []
function world(change: (engine: World) => void = () => undefined): LivePair {
  const engine: World = createFakeEngine(starter)
  change(engine)
  const pair = createLivePair({ identity: () => 'demo:ada', client: { baseURL: '/api/v1', fetch: engine.fetch }, connection: { url: 'ws://fake/api/v1/socket', WebSocket: engine.WebSocket } })
  pairs.push(pair)
  return pair
}
onScopeDispose(() => { for (const pair of pairs) pair.end() })

const Within = defineComponent({
  props: { world: { type: Object as PropType<LivePair>, required: true } },
  setup(props, { slots }) {
    provide(livePairKey, computed(() => props.world))
    return () => slots.default?.()
  },
})
/** Takes the orders away for which `gone` says so, and every job. */
function without({ store }: World, gone: (order: Tables['orders'][number]) => boolean): void {
  for (const order of [...store.tables.orders].filter(gone)) store.remove('orders', order.id)
  for (const job of [...store.tables.jobs]) store.remove('jobs', job.id)
}

const morning = world()
const done = world((engine) => {
  without(engine, (order) => ['draft', 'open', 'paid'].includes(order.status))
  for (const customer of engine.store.tables.customers) if (customer.status === 'onHold') engine.store.update('customers', customer.id, { status: 'active' })
})
const first = world((engine) => {
  const newest = engine.store.tables.orders.reduce((latest, order) => (order.createdAt > latest.createdAt ? order : latest))
  without(engine, (order) => order.id !== newest.id)
})
const before = world((engine) => without(engine, () => true))
const loading = world((engine) => engine.show('loading'))
const failed = world((engine) => engine.show('error'))
</script>

<template>
  <section>
    <h2>A morning at a coffee roaster</h2>
    <div class="frame"><Within :world="morning"><Dashboard /></Within></div>
  </section>
  <section>
    <h2>Everything is paid and on its way</h2>
    <div class="frame"><Within :world="done"><Dashboard /></Within></div>
  </section>
  <section>
    <h2>The day of the first order</h2>
    <div class="frame"><Within :world="first"><Dashboard /></Within></div>
  </section>
  <section>
    <h2>Before the first order</h2>
    <div class="frame"><Within :world="before"><Dashboard /></Within></div>
  </section>
  <section>
    <h2>While it loads</h2>
    <div class="frame"><Within :world="loading"><Dashboard /></Within></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><Within :world="failed"><Dashboard /></Within></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a Card rendered as a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
