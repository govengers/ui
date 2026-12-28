<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Button from '../Button/Button.vue'
import Icon from './Icon.vue'
import type { IconName } from './icons'
import IconFinder from './IconFinder.vue'

/** The third one stands at the gate: booked in, it gets the sign of the first. */
const arrived = ref(false)
const deliveries = computed((): { order: string; supplier: string; icon: IconName; tone: string; state: string }[] => [
  { order: '4500118', supplier: 'Brunner Stahl', icon: 'circle-check', tone: 'success', state: 'All 40 brackets booked in' },
  { order: '4500121', supplier: 'Haas Gummi', icon: 'triangle-exclamation-point', tone: 'warning', state: '2 of 120 castors damaged' },
  arrived.value
    ? { order: '4500123', supplier: 'Nordic Fasteners', icon: 'circle-check', tone: 'success', state: 'All 600 screws booked in' }
    : { order: '4500123', supplier: 'Nordic Fasteners', icon: 'truck', tone: 'plain', state: 'At the gate since 14:30' },
  { order: '4500109', supplier: 'Weiß & Söhne', icon: 'ban', tone: 'plain', state: 'Cancelled by the supplier' },
])

const matching = ref<'open' | 'busy' | 'done'>('open')
let timer: ReturnType<typeof setTimeout> | undefined
function match() {
  clearTimeout(timer)
  matching.value = 'busy'
  timer = setTimeout(() => { matching.value = 'done' }, 2400)
}
onBeforeUnmount(() => clearTimeout(timer))

const suppliers = ref([{ name: 'Brunner Stahl', star: true }, { name: 'Haas Gummi', star: false }, { name: 'Nordic Fasteners', star: true }])

const sizes = [
  { size: 'sm', use: 'Beside small text and in tables' },
  { size: 'md', use: 'Alone in a control, in the navigation' },
  { size: 'lg', use: 'On its own, in an empty state' },
] as const
</script>

<template>
  <section>
    <h2>Finding an icon</h2>
    <IconFinder />
  </section>
  <section>
    <h2>The state of a delivery, and another one in its place</h2>
    <ul class="list">
      <li v-for="item in deliveries" :key="item.order">
        <span class="ui-swap"><Transition name="ui-swap"><Icon :key="item.icon" :name="item.icon" :data-tone="item.tone" /></Transition></span>
        <span>{{ item.supplier }}</span>
        <span class="quiet">{{ item.state }}</span>
        <span class="number">{{ item.order }}</span>
      </li>
    </ul>
    <Button class="under" data-action="bookIn" @click="arrived = !arrived"><template #icon><Icon :name="arrived ? 'undo-2' : 'scan-barcode'" /></template>{{ arrived ? 'Take it back' : 'Book in 4500123' }}</Button>
  </section>
  <section>
    <h2>While the lines are matched</h2>
    <div class="row">
      <Button @click="match"><template #icon><Icon name="arrow-left-right" /></template>Match with the order</Button>
      <span class="row row--state" role="status">
        <template v-if="matching === 'busy'"><Icon name="loader-circle" size="sm" busy />Matching 3 lines</template>
        <template v-else-if="matching === 'done'"><Icon name="circle-check" size="sm" data-tone="success" />3 of 3 lines match</template>
      </span>
    </div>
  </section>
  <section>
    <h2>Favourite suppliers</h2>
    <ul class="list">
      <li v-for="supplier in suppliers" :key="supplier.name">
        <Button variant="ghost" size="sm" :label="supplier.star ? `Remove ${supplier.name} from the favourites` : `Add ${supplier.name} to the favourites`" :aria-pressed="supplier.star" @click="supplier.star = !supplier.star">
          <template #icon><Icon name="star" :class="{ chosen: supplier.star }" /></template>
        </Button>
        <span>{{ supplier.name }}</span>
      </li>
    </ul>
  </section>
  <section>
    <h2>Three sizes, one weight of line</h2>
    <dl class="sizes">
      <template v-for="row in sizes" :key="row.size">
        <dt><code>{{ row.size }}</code></dt>
        <dd class="row"><Icon v-for="name in ['truck', 'receipt-text', 'settings', 'users', 'file-text', 'bell-off', 'scan-barcode'] as const" :key="name" :name="name" :size="row.size" /></dd>
        <dd class="quiet">{{ row.use }}</dd>
      </template>
    </dl>
  </section>
</template>

<style scoped>
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.under { margin-block-start: var(--ui-space-3); }
.row--state { gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
.list { display: grid; gap: var(--ui-space-1); max-width: var(--ui-content-max); margin: 0; padding: 0; list-style: none; }
.list > li { display: grid; grid-template-columns: auto minmax(8rem, 12rem) minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); min-height: 2.5rem; font-size: var(--ui-text-sm); }
.quiet { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.number { font-variant-numeric: tabular-nums; }
[data-tone="success"] { color: var(--ui-success); }
[data-tone="warning"] { color: var(--ui-warning); }
.chosen { fill: currentColor; }
.sizes { display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: center; gap: var(--ui-space-4) var(--ui-space-5); margin: 0; }
.sizes > dd { margin: 0; }
@media (max-width: 40rem) {
  .list > li { grid-template-columns: auto minmax(0, 1fr) auto; row-gap: 0; align-content: center; padding-block: var(--ui-space-1); }
  .list > li > .quiet { grid-area: 2 / 2 / auto / span 2; }
  .sizes { grid-template-columns: auto minmax(0, 1fr); }
  .sizes > .quiet { grid-column: 2; margin-block-start: calc(-1 * var(--ui-space-3)); }
}
</style>
