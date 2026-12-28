<script setup lang="ts">
// The page against worlds of their own: a year in the books, a day on which nobody owes anything, the
// first weeks of a business, and the states a server can bring it into.
import { computed, defineComponent, onScopeDispose, provide, type PropType } from 'vue'
import { createLivePair, type LivePair } from '@/api/runtime'
import { livePairKey } from '@/api/vue'
import type { Shown, Tables } from '@/fake/data'
import { createFakeEngine, type FakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import FigureDashboard from './FigureDashboard.vue'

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
/** Takes the orders away for which `gone` says so. */
function without({ store }: World, gone: (order: Tables['orders'][number]) => boolean): void {
  for (const order of [...store.tables.orders].filter(gone)) store.remove('orders', order.id)
}

const year = world()
const settled = world((engine) => without(engine, (order) => order.status === 'open'))
const first = world((engine) => {
  const own = [...engine.store.tables.orders].reverse()
  const month = own[0]!.createdAt.slice(0, 7)
  const kept = [own.find((order) => order.status === 'shipped' && order.createdAt.slice(0, 7) !== month), own.find((order) => order.status === 'open')]
  without(engine, (order) => !kept.includes(order))
})
const before = world((engine) => without(engine, () => true))
const loading = world((engine) => engine.show('loading'))
const failed = world((engine) => engine.show('error'))
</script>

<template>
  <section>
    <h2>How the year went at a coffee roaster</h2>
    <div class="frame"><Within :world="year"><FigureDashboard /></Within></div>
  </section>
  <section>
    <h2>Nobody owes anything</h2>
    <div class="frame"><Within :world="settled"><FigureDashboard /></Within></div>
  </section>
  <section>
    <h2>One order paid, one on its way to be</h2>
    <div class="frame"><Within :world="first"><FigureDashboard /></Within></div>
  </section>
  <section>
    <h2>Before the first order</h2>
    <div class="frame"><Within :world="before"><FigureDashboard /></Within></div>
  </section>
  <section>
    <h2>While it loads</h2>
    <div class="frame"><Within :world="loading"><FigureDashboard /></Within></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><Within :world="failed"><FigureDashboard /></Within></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
