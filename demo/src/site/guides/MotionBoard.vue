<script setup lang="ts">
// How the look moves, on real pieces: press one and it does what it does in an application. The
// bars are the three times, drawn to one scale.
import { computed, ref } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import Dialog from '../../../../ui/Dialog/Dialog.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Menu from '../../../../ui/Menu/Menu.vue'
import Switch from '../../../../ui/Switch/Switch.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import TokenName from './TokenName.vue'

const props = defineProps<{ tokens: Map<string, string> }>()

const customers = [
  { name: 'Hotel Seeblick', sum: '€4,812.60' }, { name: 'Café Morgenrot', sum: '€1,208.15' }, { name: 'Bäckerei Lindner', sum: '€640.00' }, { name: 'Kantine Nordkai', sum: '€2,975.40' },
]
const from = ref(0)
const rows = computed(() => [0, 1, 2].map((offset) => customers[(from.value + offset) % customers.length]!).reverse())

const step = ref(0)
const turn = ref<'next' | 'back'>()
function go(by: 1 | -1): void {
  turn.value = by === 1 ? 'next' : 'back'
  step.value = (step.value + by + customers.length) % customers.length
}
const tab = ref('open')
const on = ref(true)
const ask = ref(false)
const done = ref(false)
const amount = ref(12)
const changes = ref(0)
function more(): void { amount.value += 1; changes.value += 1 }

const ms = (name: string): number => parseFloat(props.tokens.get(name) ?? '0')
const times = computed(() => [
  { token: '--ui-duration-fast', use: 'feedback, and everything that leaves' },
  { token: '--ui-duration', use: 'what arrives' },
  { token: '--ui-duration-slow', use: 'what crosses much of the screen' },
].map((time) => ({ ...time, ms: ms(time.token) })))
const amplitude = computed(() => Number(props.tokens.get('--ui-motion') ?? 1))
const still = matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset['motion'] !== 'full'
</script>

<template>
  <div class="motion">
    <ul class="board">
      <li>
        <h3>A panel grows out of its trigger</h3>
        <Menu align="start" label="Order" :items="[{ label: 'Print the delivery note', icon: 'printer' }, { label: 'Copy the number', icon: 'copy' }, { label: '-' }, { label: 'Cancel the order', icon: 'x', danger: true }]">
          <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle">Order 2027-0114<Icon name="chevron-down" size="sm" /></Button></template>
        </Menu>
      </li>
      <li>
        <h3>A new row drops in, the others make room</h3>
        <TransitionGroup tag="ol" name="ui-list" class="rows">
          <li v-for="row in rows" :key="row.name"><span>{{ row.name }}</span><span>{{ row.sum }}</span></li>
        </TransitionGroup>
        <Button size="sm" @click="from += 1">Next payment</Button>
      </li>
      <li>
        <h3>The next record comes from its side</h3>
        <div class="turn"><p :key="step" class="ui-turn" :data-turn="turn"><strong>{{ customers[step]!.name }}</strong><br>{{ customers[step]!.sum }} open</p></div>
        <div class="pair"><Button size="sm" label="Previous record" @click="go(-1)"><template #icon><Icon name="chevron-left" size="sm" /></template></Button><Button size="sm" label="Next record" @click="go(1)"><template #icon><Icon name="chevron-right" size="sm" /></template></Button></div>
      </li>
      <li>
        <h3>The line slides, the thumb lands</h3>
        <Tabs v-model="tab" size="sm" label="Orders" :items="[{ value: 'open', label: 'Open' }, { value: 'packed', label: 'Packed' }, { value: 'sent', label: 'Sent' }]" />
        <Switch v-model="on" name="notify" label="Tell the customer" />
      </li>
      <li>
        <h3>A dialog rises, its ground fades</h3>
        <Button @click="ask = true">Cancel the order</Button>
        <Dialog v-model="ask" title="Cancel order 2027-0114?">
          <p>The 12 kg go back into stock.</p>
          <template #actions><Button @click="ask = false">Keep it</Button><Button variant="danger" @click="ask = false">Cancel the order</Button></template>
        </Dialog>
      </li>
      <li>
        <h3>What you changed shows it for a moment</h3>
        <p class="amount"><span :key="changes" :class="{ 'ui-changed': changes > 0 }">{{ amount }} kg</span></p>
        <div class="pair">
          <Button size="sm" @click="more">One more</Button>
          <Button size="sm" @click="done = !done"><template #icon><span class="ui-swap"><Transition name="ui-swap"><Icon :key="String(done)" :name="done ? 'check' : 'star'" size="sm" /></Transition></span></template>{{ done ? 'Kept' : 'Keep in mind' }}</Button>
        </div>
      </li>
    </ul>
    <dl class="times">
      <div v-for="time in times" :key="time.token">
        <dt><TokenName :name="time.token" /></dt>
        <dd><span class="bar" :style="{ width: `${time.ms / 4}%` }" /><b>{{ time.ms }} ms</b> <span>{{ time.use }}</span></dd>
      </div>
      <div>
        <dt><TokenName name="--ui-motion" /></dt>
        <dd><b>{{ amplitude }}</b> <span>{{ amplitude === 1 ? 'the full way' : amplitude === 0 ? 'nothing travels, it only fades' : `${Math.round(amplitude * 100)} % of the way the default look travels` }}</span></dd>
      </div>
    </dl>
    <p v-if="still" class="still">Your system asks for less motion, so these fade and do not travel. That is what your users with this setting see.</p>
  </div>
</template>

<style scoped>
.motion { display: grid; gap: var(--ui-space-5); }
.board { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: var(--ui-space-6) var(--ui-space-8); margin: 0; padding: 0; list-style: none; }
.board > li { display: grid; grid-template-rows: auto 1fr; align-content: start; justify-items: start; align-items: center; gap: var(--ui-space-3); min-width: 0; }
h3 { align-self: start; font-size: var(--ui-text-sm); font-family: var(--ui-font-sans); font-weight: var(--ui-weight-semibold); letter-spacing: normal; }
.rows { position: relative; width: 100%; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.rows li { display: flex; justify-content: space-between; width: 100%; padding-block: var(--ui-space-1); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.turn { width: 100%; overflow-x: clip; }
.pair { display: flex; gap: var(--ui-space-2); }
.amount { font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); font-family: var(--ui-font-display); }
.times { display: grid; gap: var(--ui-space-1); margin: 0; font-size: var(--ui-text-sm); }
.times > div { display: grid; grid-template-columns: 13rem minmax(0, 1fr); align-items: center; gap: var(--ui-space-5); }
dd { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--ui-space-2); margin: 0; }
dd span { color: var(--ui-muted); }
.bar { flex: none; height: 0.5rem; background: var(--ui-ink-2); border-radius: var(--ui-radius-sm); }
.still { color: var(--ui-muted); font-size: var(--ui-text-sm); max-width: var(--ui-measure); }
@media (max-width: 40rem) { .times > div { grid-template-columns: minmax(0, 1fr); gap: 0; } }
</style>
