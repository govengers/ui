<script setup lang="ts">
// "Shape, top to bottom" of the guide to list pages: press a part and see where it stands.
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { density, look, theme } from '../../appearance'
import { narrow, phone } from '../../screen'
import Select from '../../../../../ui/Select/Select.vue'
import LiveView from '../LiveView.vue'
import { groundOf } from '../presets'

const parts = [
  { name: 'Page header', say: 'The title, at most one sentence that leads to what is new, the one main action and the quiet ones beside it.', at: 'main .ui-page-header h1, main .ui-page-header__row' },
  { name: 'Counted views', say: 'Fixed filters with an address of their own, never other pages.', at: 'main .ui-page-header__tabs' },
  { name: 'Search and filters', say: 'One row over the list. What is set there is in the address.', at: 'main .ui-filter-bar' },
  { name: 'The table', say: 'Names lead to the record, figures stand at the right edge, one column shows how it is sorted.', at: 'main table' },
  { name: 'Actions of a row', say: 'Behind one button at its end. The row itself opens the record, beside the list where there is room and on a page of its own where there is none.', at: 'main tbody tr:first-child td:last-child button' },
]
const live = useTemplateRef('live')
const chosen = ref(0)
const box = ref<Record<string, string>>()
function mark(index = chosen.value): void {
  chosen.value = index
  // The box around everything the part consists of.
  const found = [...live.value?.inside()?.querySelectorAll(parts[index]!.at) ?? []].map((element) => element.getBoundingClientRect()).filter(({ width }) => width > 0)
  if (found.length === 0 || !live.value) { box.value = undefined; return }
  const left = Math.min(...found.map((each) => each.left))
  const top = Math.min(...found.map((each) => each.top))
  const width = Math.max(...found.map((each) => each.right)) - left
  const height = Math.max(...found.map((each) => each.bottom)) - top
  const by = live.value.scale
  const edge = 6
  box.value = { left: `${left * by - edge}px`, top: `${top * by - edge}px`, width: `${width * by + 2 * edge}px`, height: `${height * by + 2 * edge}px` }
}
/** The rows come a moment after the page, and the picture changes its size with the window: the mark goes along. */
const screen = useTemplateRef('screen')
let asked = 0
const ask = (): void => { asked ||= requestAnimationFrame(() => { asked = 0; mark() }) }
const sizes = new ResizeObserver(ask)
const changes = new MutationObserver(ask)
function again(): void {
  const inside = live.value?.inside()
  changes.disconnect()
  if (inside) changes.observe(inside.body, { childList: true, subtree: true })
  // What only moves, as the letters come, changes no element.
  for (const wait of [420, 1300]) setTimeout(ask, wait)
}
onMounted(() => sizes.observe(screen.value!))
onBeforeUnmount(() => { sizes.disconnect(); changes.disconnect(); cancelAnimationFrame(asked) })
</script>

<template>
  <figure>
    <!-- Where they stand over the picture, one of them at a time: else the picture is off the screen when a part is pressed. -->
    <div v-if="narrow" class="one"><Select :model-value="String(chosen)" name="part" aria-label="Part of the page" :options="parts.map(({ name }, index) => ({ value: String(index), label: name }))" @update:model-value="index => mark(Number(index))" /><p>{{ parts[chosen]!.say }}</p></div>
    <ol v-else>
      <li v-for="(part, index) in parts" :key="part.name"><button type="button" :aria-pressed="index === chosen" @click="mark(index)"><strong>{{ part.name }}</strong><span>{{ part.say }}</span></button></li>
    </ol>
    <div ref="screen" class="screen">
      <LiveView ref="live" class="live" :look="look" path="/customers?recipe=ListPage" :theme="theme" :density="density" :width="phone ? 390 : 1100" :ground="groundOf(look)" @told="again" />
      <span v-if="box" class="mark" :style="box" />
    </div>
  </figure>
</template>

<style scoped>
figure { display: grid; grid-template-columns: 18rem minmax(0, 1fr); gap: var(--ui-space-5); margin: 0; }
ol { display: grid; align-content: start; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
button { display: grid; width: 100%; padding: var(--ui-space-2) var(--ui-space-3); border: 0; border-radius: var(--ui-radius-control); background: none; font-size: var(--ui-text-sm); text-align: start; }
button span { color: var(--ui-muted); }
button[aria-pressed="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
button[aria-pressed="true"] span { color: var(--ui-on-selected); }
@media (hover: hover) { button:not([aria-pressed="true"]):hover { background: var(--ui-surface-2); } }
.screen { position: relative; aspect-ratio: 4 / 3; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: min(var(--ui-radius-card), 0.75rem); overflow: hidden; }
.live { position: absolute; inset: 0; }
.mark { position: absolute; border-radius: var(--ui-radius-sm); outline: 2px solid var(--ui-focus); outline-offset: -2px; box-shadow: 0 0 0 200vmax var(--ui-scrim); pointer-events: none; transition: left var(--ui-duration-move) var(--ui-ease), top var(--ui-duration-move) var(--ui-ease), width var(--ui-duration-move) var(--ui-ease), height var(--ui-duration-move) var(--ui-ease); }
.one { display: grid; gap: var(--ui-space-2); }
.one p { min-height: 4lh; color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 64rem) { figure { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); } .one p { min-height: 0; } }
@media (max-width: 48rem) { .screen { aspect-ratio: auto; height: min(30rem, 55svh); } .one p { min-height: 3lh; } }
</style>
