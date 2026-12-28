<script setup lang="ts">
// How the look moves, on real pieces: press one and it does what it does in an application. The
// bars are the four times, drawn to one scale. How far things travel is asked of the browser, for the
// person may have asked for less than the look has.
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import Dialog from '../../../../ui/Dialog/Dialog.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Menu from '../../../../ui/Menu/Menu.vue'
import Switch from '../../../../ui/Switch/Switch.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import TabPanel from '../../../../ui/Tabs/TabPanel.vue'
import { toast } from '../../../../ui/Toast/toast'
import { look, motion } from '../appearance'
import TokenName from './TokenName.vue'

const props = defineProps<{ tokens: Map<string, string> }>()

const customers = [
  { name: 'Hotel Seeblick', sum: '€4,812.60' }, { name: 'Café Morgenrot', sum: '€1,208.15' }, { name: 'Bäckerei Lindner', sum: '€640.00' }, { name: 'Kantine Nordkai', sum: '€2,975.40' },
]
const tabs = useId()
const from = ref(0)
const rows = computed(() => [0, 1, 2].map((offset) => customers[(from.value + offset) % customers.length]!).reverse())

const step = ref(0)
const turn = ref<'next' | 'back'>()
function go(by: 1 | -1): void {
  turn.value = by === 1 ? 'next' : 'back'
  step.value = (step.value + by + customers.length) % customers.length
}
const tab = ref<keyof typeof orders>('open')
const orders = { open: '16 orders, the oldest since 12.01.', packed: '4 orders, the van comes at 14:00', sent: '25 orders so far in January' }
const on = ref(true)
const ask = ref(false)
const done = ref(false)
const amount = ref(12)
const changes = ref(0)
function more(): void { amount.value += 1; changes.value += 1 }

async function copyNumber(): Promise<void> {
  try { await navigator.clipboard.writeText('2027-0114'); toast({ message: '2027-0114 is on the clipboard' }) } catch { toast({ message: 'The browser refused to copy', variant: 'danger' }) }
}

const ms = (name: string): number => parseFloat(props.tokens.get(name) ?? '0')
const times = computed(() => [
  { token: '--ui-duration-fast', use: 'feedback, and a panel, a dialog or a toast that leaves' },
  { token: '--ui-duration', use: 'what arrives, and a Sheet that leaves' },
  { token: '--ui-duration-slow', use: 'what comes over much of the screen: a Sheet, a dialog on a phone' },
  { token: '--ui-duration-spring', use: 'the thumb of a Switch, which lands' },
].map((time) => ({ ...time, ms: ms(time.token) })))
/** What each of the examples takes, as the look has it. */
const takes = computed(() => {
  const [fast, usual, slow, spring] = times.value.map((time) => time.ms) as [number, number, number, number]
  return {
    panel: `in ${usual} ms, out ${fast} ms`, row: `${usual} ms`, turn: `${usual} ms`,
    marks: still.value ? 'at once, nothing slides' : `the mark ${usual} ms, the thumb ${spring} ms`,
    dialog: `in ${usual} ms, out ${fast} ms; on a phone in ${slow} ms, out ${usual} ms`,
    changed: `${2 * slow} ms, the first ${Math.round(0.8 * slow)} ms of them still`,
  }
})
const amplitude = computed(() => Number(props.tokens.get('--ui-motion') ?? 1))
/** What counts on this screen: base.css makes it 0 for whoever asked for less motion, in the system or here. */
const now = ref(1)
const read = (): void => { now.value = Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-motion')) }
const system = matchMedia('(prefers-reduced-motion: reduce)')
onMounted(() => { read(); system.addEventListener('change', read) })
onBeforeUnmount(() => system.removeEventListener('change', read))
watch([look, motion, () => props.tokens], read, { flush: 'post' })
const still = computed(() => now.value === 0 && amplitude.value !== 0)
const far = (share: number): string => (share === 1 ? 'the full way' : share === 0 ? 'nothing travels, it only fades' : `${Math.round(share * 100)} % of the way the default look travels`)
</script>

<template>
  <div class="motion">
    <p v-if="still" class="still">You asked for less motion, so these fade and do not travel. That is what everybody with this setting sees.</p>
    <ul class="board">
      <li>
        <h3>A panel grows out of its trigger<small>{{ takes.panel }}</small></h3>
        <Menu align="start" label="Order" :items="[{ label: 'Copy the number', icon: 'copy', run: copyNumber }, { label: '-' }, { label: 'Cancel the order', icon: 'x', danger: true, run: () => { ask = true } }]">
          <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle">Order 2027-0114<template #trailing><Icon name="chevron-down" /></template></Button></template>
        </Menu>
      </li>
      <li>
        <h3>A new row drops in, the others make room<small>{{ takes.row }}</small></h3>
        <TransitionGroup tag="ol" name="ui-list" class="rows">
          <li v-for="row in rows" :key="row.name"><span>{{ row.name }}</span><span>{{ row.sum }}</span></li>
        </TransitionGroup>
        <Button size="sm" @click="from += 1">Next payment</Button>
      </li>
      <li>
        <h3>The next record comes from its side<small>{{ takes.turn }}</small></h3>
        <div class="turn"><p :key="step" class="ui-turn" :data-turn="turn"><strong>{{ customers[step]!.name }}</strong><br>{{ customers[step]!.sum }} open</p></div>
        <div class="pair"><Button size="sm" label="Previous record" @click="go(-1)"><template #icon><Icon name="chevron-left" size="sm" /></template></Button><Button size="sm" label="Next record" @click="go(1)"><template #icon><Icon name="chevron-right" size="sm" /></template></Button></div>
      </li>
      <li>
        <h3>The mark slides, the thumb lands<small>{{ takes.marks }}</small></h3>
        <Tabs :id="tabs" v-model="tab" size="sm" label="Orders" :items="[{ value: 'open', label: 'Open' }, { value: 'packed', label: 'Packed' }, { value: 'sent', label: 'Sent' }]" />
        <TabPanel :tabs="tabs" :value="tab" class="panel">{{ orders[tab] }}</TabPanel>
        <Switch v-model="on" name="notify" label="Tell the customer" />
      </li>
      <li>
        <h3>A dialog rises, its ground fades<small>{{ takes.dialog }}</small></h3>
        <Button @click="ask = true">Cancel the order</Button>
        <Dialog v-model="ask" title="Cancel order 2027-0114?">
          <p>The 12 kg go back into stock.</p>
          <template #actions><Button @click="ask = false">Keep it</Button><Button variant="danger" @click="ask = false">Cancel the order</Button></template>
        </Dialog>
      </li>
      <li>
        <h3>What you changed shows it for a moment<small>{{ takes.changed }}</small></h3>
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
        <dd><span class="bar"><i :style="{ width: `${time.ms / 4}%` }" /></span><b>{{ time.ms }} ms</b><span>{{ time.use }}</span></dd>
      </div>
      <div>
        <dt><TokenName name="--ui-motion" /></dt>
        <dd class="far"><b>{{ now }}</b><span>{{ far(now) }}{{ still ? `, because you asked for less motion. The look has ${amplitude}: ${far(amplitude)}` : '' }}</span></dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.motion { display: grid; gap: var(--ui-space-5); }
.board { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: var(--ui-space-6) var(--ui-space-8); margin: 0; padding: 0; list-style: none; }
.board > li { display: grid; grid-template-rows: auto 1fr; align-content: start; justify-items: start; align-items: center; gap: var(--ui-space-3); min-width: 0; }
h3 { align-self: start; font-size: var(--ui-text-sm); font-family: var(--ui-font-sans); font-weight: var(--ui-weight-semibold); letter-spacing: normal; }
h3 small { display: block; color: var(--ui-muted); font-size: inherit; font-weight: var(--ui-weight-normal); }
.rows { position: relative; width: 100%; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.rows li { display: flex; justify-content: space-between; width: 100%; padding-block: var(--ui-space-1); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.turn { width: 100%; overflow-x: clip; }
.pair { display: flex; gap: var(--ui-space-2); }
.panel { font-size: var(--ui-text-sm); color: var(--ui-ink-2); }
.amount { font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); font-family: var(--ui-font-display); }
.times { display: grid; gap: var(--ui-space-1); margin: 0; font-size: var(--ui-text-sm); }
.times > div { display: grid; grid-template-columns: 13rem minmax(0, 1fr); align-items: center; gap: var(--ui-space-5); }
dd { display: grid; grid-template-columns: 6rem 3.75rem minmax(0, 1fr); align-items: center; gap: 0 var(--ui-space-3); margin: 0; }
dd.far { grid-template-columns: 6rem minmax(0, 1fr); }
dd span { color: var(--ui-muted); }
.bar i { display: block; height: 0.5rem; background: var(--ui-ink-2); border-radius: var(--ui-radius-sm); }
.still { color: var(--ui-muted); font-size: var(--ui-text-sm); max-width: var(--ui-measure); }
@media (max-width: 40rem) { .times > div { grid-template-columns: minmax(0, 1fr); gap: 0; } }
</style>
