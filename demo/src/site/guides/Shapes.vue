<script setup lang="ts">
// Corners and depth of the look on screen: each corner enlarged with its number, and the four
// heights a surface can have, one lying on the other as they do in an application.
import { computed } from 'vue'
import Badge from '../../../../ui/Badge/Badge.vue'
import Button from '../../../../ui/Button/Button.vue'
import { settled } from './own'
import TokenName from './TokenName.vue'

const props = defineProps<{ tokens: Map<string, string> }>()
const value = (name: string): string => settled(props.tokens, name)
const said = (name: string): string => (value(name) === '999px' ? 'round' : value(name).replace(/px$/, ' px'))
const corners = [
  { token: '--ui-radius-card', use: 'card, dialog' },
  { token: '--ui-radius-control', use: 'field' },
  { token: '--ui-radius-button', use: 'Button' },
  { token: '--ui-radius-sm', use: 'small parts' },
  { token: '--ui-radius-badge', use: 'badge' },
]
/** What has the same corner is one drawing: five square ones say it once. */
const shown = computed(() => [...new Set(corners.map(({ token }) => said(token)))].map((size) => { const same = corners.filter(({ token }) => said(token) === size); return { size, token: same[0]!.token, same } }))
const depth = (name: string): string => (value(name) === 'none' ? 'no shadow' : 'shadow')
</script>

<template>
  <div class="shapes">
    <ul class="corners">
      <li v-for="{ size, token, same } in shown" :key="token">
        <span class="corner" :style="{ borderStartStartRadius: `min(4.5rem, calc(3 * var(${token})))` }" />
        <strong>{{ size }}</strong>
        <p v-for="corner in same" :key="corner.token" class="use"><TokenName :name="corner.token" />{{ corner.use }}</p>
      </li>
    </ul>
    <div class="depth">
      <div class="page"><p>The page</p><TokenName name="--ui-bg" /></div>
      <div class="card"><h3>Order 2027-0114</h3><p>12 × Sierra Nevada 1 kg</p><p><Badge variant="success">Paid</Badge></p><TokenName name="--ui-shadow-sm" /><small>{{ depth('--ui-shadow-sm') }}</small></div>
      <div class="menu"><p>Print the delivery note</p><p class="over">Copy the number</p><p>Cancel the order</p><TokenName name="--ui-shadow-md" /></div>
      <div class="dialog"><h3>Cancel order 2027-0114?</h3><p>The 12 kg go back into stock.</p><div class="drawn" inert><Button size="sm">Keep it</Button><Button size="sm" variant="danger">Cancel the order</Button></div><TokenName name="--ui-shadow-lg" /></div>
    </div>
  </div>
</template>

<style scoped>
.shapes { display: grid; gap: var(--ui-space-6); }
.corners { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
.corners li { display: grid; align-content: start; justify-items: start; }
.corners p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--ui-space-3); }
/* The upper left corner of a box, three times as large; the rest of the box fades into the page. */
.corner { width: min(100%, 14rem); height: 4.5rem; margin-block-end: var(--ui-space-2); border: solid var(--ui-ink); border-width: 2px 0 0 2px; background: var(--ui-surface-2); }
.use, small { color: var(--ui-muted); font-size: var(--ui-text-sm); }

.depth { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); padding: var(--ui-space-5); border: var(--ui-border-width) solid var(--ui-border); background: var(--ui-bg); font-size: var(--ui-text-sm); }
.depth > * { grid-row: 1; }
.depth h3 { font-size: var(--ui-text-lg); }
.page { grid-column: 1 / 5; }
.card { grid-column: 3 / 8; margin-block-start: 3rem; padding: var(--ui-card-p); display: grid; align-content: start; gap: var(--ui-space-1); min-height: 13rem; border: var(--ui-border-width) solid var(--ui-card-line); border-radius: var(--ui-radius-card); background: var(--ui-card-ground); box-shadow: var(--ui-card-shadow); }
.menu { grid-column: 6 / 10; align-self: start; margin-block-start: 6.5rem; padding: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-control); background: var(--ui-raised); box-shadow: var(--ui-shadow-md); }
.menu p { padding: var(--ui-space-1) var(--ui-space-2); border-radius: var(--ui-radius-sm); }
.menu .over { background: var(--ui-surface-2); }
.menu :deep(.token) { margin: var(--ui-space-1) var(--ui-space-2) 0; }
.dialog { grid-column: 8 / 13; align-self: start; margin-block-start: 1.5rem; padding: var(--ui-space-5); display: grid; gap: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-raised); box-shadow: var(--ui-shadow-lg); }
.dialog p { color: var(--ui-ink-2); }
.dialog .drawn { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
@media (max-width: 48rem) {
  .depth { padding: var(--ui-space-4); }
  .depth > * { grid-row: auto; }
  .page { grid-column: 1 / -1; }
  .card { grid-column: 1 / 11; margin-block-start: var(--ui-space-3); min-height: 0; padding-block-end: 3rem; }
  .menu { grid-column: 3 / 12; margin-block-start: -2rem; padding-block-end: 2.5rem; }
  .dialog { grid-column: 2 / 13; margin-block-start: -2rem; }
}
</style>
