<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import Button from './Button/Button.vue'
import Input from './Input/Input.vue'
import { follow, type Box } from './place'

interface Finding { id: number; x: number; y: number; text: string; by: string }
/** x and y in percent of the plan. */
const findings = ref<Finding[]>([
  { id: 1, x: 3, y: 7, text: 'Fire door held open with a wedge', by: 'Leyla Sandkamp, 07:40' },
  { id: 2, x: 97, y: 9, text: 'Eye wash bottle expired in October', by: 'Leyla Sandkamp, 07:52' },
  { id: 3, x: 47, y: 48, text: 'Oil under the folding press, sawdust put down', by: 'Tomasz Wrona, 08:05' },
  { id: 4, x: 4, y: 92, text: 'Pallet blocks the way out to the yard', by: 'Leyla Sandkamp, 08:11' },
  { id: 5, x: 96, y: 93, text: 'Extinguisher not hung up', by: 'Tomasz Wrona, 08:14' },
])

const plan = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const shown = ref<Finding>()
const spot = ref<{ x: number; y: number }>()
const text = ref('')
let leave = () => {}

async function open(anchor: () => Element | Box | null) {
  await nextTick()
  const element = panel.value
  if (!element) return
  element.showPopover()
  leave()
  leave = follow(anchor, element, () => ({ align: 'center', gap: spot.value ? 24 : 8 }), () => element.hidePopover())
}
function show(finding: Finding, event: MouseEvent) {
  const pin = event.currentTarget as HTMLElement
  shown.value = finding
  spot.value = undefined
  void open(() => pin)
}
/** A place without an element: the spot on the plan, wherever the page scrolls it. */
function add(event: MouseEvent) {
  const box = plan.value!.getBoundingClientRect()
  const at = { x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 }
  shown.value = undefined
  spot.value = at
  text.value = ''
  void open(() => {
    const now = plan.value?.getBoundingClientRect()
    return now ? { left: now.left + (now.width * at.x) / 100, top: now.top + (now.height * at.y) / 100, width: 0, height: 0 } : null
  }).then(() => panel.value?.querySelector('input')?.focus({ preventScroll: true }))
}
function save() {
  if (spot.value && text.value.trim()) findings.value.push({ id: findings.value.length + 1, ...spot.value, text: text.value.trim(), by: 'You, just now' })
  panel.value?.hidePopover()
}
function settle() {
  findings.value = findings.value.filter((finding) => finding !== shown.value)
  panel.value?.hidePopover()
}
onBeforeUnmount(() => leave())
</script>

<template>
  <section>
    <h2>Findings on a floor plan</h2>
    <div ref="plan" class="plan" @click.self="add">
      <svg viewBox="0 0 800 380" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 2H798V378H2ZM2 150H250V2M250 90V150M400 2V120M400 170V240H798M560 240V290M560 330V378M2 270H180M220 270H400V240" />
      </svg>
      <span class="room" style="inset: 22% auto auto 11%">Office</span>
      <span class="room" style="inset: 22% auto auto 37%">Cutting</span>
      <span class="room" style="inset: 28% auto auto 70%">Paint shop</span>
      <span class="room" style="inset: 53% auto auto 17%">Folding and welding</span>
      <span class="room" style="inset: 82% auto auto 20%">Goods in</span>
      <span class="room" style="inset: 78% auto auto 82%">Dispatch</span>
      <button v-for="finding in findings" :key="finding.id" type="button" class="pin" :data-current="shown === finding || undefined" :style="{ left: `${finding.x}%`, top: `${finding.y}%` }" :aria-label="finding.text" @click="show(finding, $event)">{{ finding.id }}</button>
      <span v-if="spot" class="pin" data-current :style="{ left: `${spot.x}%`, top: `${spot.y}%` }" />
    </div>
    <div ref="panel" popover class="panel ui-panel" role="dialog" :aria-label="shown?.text ?? 'New finding'" @toggle="(event) => (event as ToggleEvent).newState === 'closed' && (leave(), (shown = spot = undefined))">
      <template v-if="shown">
        <p class="text">{{ shown.text }}</p>
        <p class="by">{{ shown.by }}</p>
        <Button size="sm" @click="settle">Mark as fixed</Button>
      </template>
      <form v-else-if="spot" class="new" @submit.prevent="save">
        <Input v-model="text" name="finding" aria-label="What did you find?" placeholder="What did you find?" />
        <Button type="submit" variant="primary">Add</Button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.plan { position: relative; height: 24rem; background: var(--ui-surface); border-radius: var(--ui-radius-sm); cursor: crosshair; }
.plan svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--ui-border-strong); stroke-width: 2; pointer-events: none; }
.plan path { vector-effect: non-scaling-stroke; }
.room { position: absolute; color: var(--ui-muted); font-size: var(--ui-text-sm); pointer-events: none; }
.pin {
  position: absolute;
  display: grid;
  place-items: center;
  width: var(--ui-control-h-sm);
  height: var(--ui-control-h-sm);
  padding: 0;
  border: 0;
  border-radius: var(--ui-radius-pill);
  background: var(--ui-ink);
  color: var(--ui-surface);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-semibold);
  translate: -50% -50%;
}
.pin[data-current] { background: var(--ui-accent); color: var(--ui-on-accent); }
.panel { inset: auto; width: max-content; max-width: 18rem; margin: 0; padding: var(--ui-space-4); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-raised); color: var(--ui-ink); box-shadow: var(--ui-shadow-md); }
.text { font-weight: var(--ui-weight-medium); }
.by { margin-block: var(--ui-space-1) var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.new { display: flex; gap: var(--ui-space-2); width: 16rem; }
.new > :first-child { flex: 1; min-width: 0; }
</style>
