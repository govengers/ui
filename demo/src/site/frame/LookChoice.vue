<script setup lang="ts">
// The eight looks as one choice: radios, so the arrow keys try one after the other. A press marks at
// once; the site changes a moment later, when the files of the look are here.
import { useId } from 'vue'
import { choose, looks, titleOf, wanted } from '../appearance'
import LookMark from './LookMark.vue'

defineProps<{
  label: string
  /** One under the other with the name beside the picture, as high as what stands next to it. */
  rail?: boolean
}>()
const id = useId()
</script>

<template>
  <div class="looks" :data-rail="rail || undefined" role="radiogroup" :aria-label="label">
    <label v-for="look in looks" :key="look.preset" class="look" :data-chosen="wanted === look.preset || undefined">
      <input type="radio" :name="id" :value="look.preset" :checked="wanted === look.preset" class="ui-visually-hidden" @change="choose({ look: look.preset })">
      <span class="picture"><LookMark :look="look.preset" /></span>
      <span class="name">{{ titleOf(look.preset) }}</span>
    </label>
  </div>
</template>

<style scoped>
.looks { display: grid; grid-template-columns: repeat(var(--looks-in-a-row, 4), minmax(0, 1fr)); gap: var(--ui-space-2); }
.look { position: relative; display: grid; gap: var(--ui-space-1); padding: var(--ui-space-1); border-radius: var(--ui-radius-control); color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-align: center; cursor: pointer; }
.picture { overflow: hidden; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-sm); }
.look[data-chosen] { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.look[data-chosen] .picture { border-color: var(--ui-accent); box-shadow: 0 0 0 1px var(--ui-accent); }
.look:has(:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: 1px; }
@media (min-width: 64.01rem) {
  .looks[data-rail] { grid-template-columns: minmax(0, 1fr); align-content: space-between; gap: var(--ui-space-1); }
  .looks[data-rail] .look { grid-template-columns: 4rem minmax(0, 1fr); align-items: center; gap: var(--ui-space-3); text-align: start; }
}
@media (hover: hover) {
  .look:hover { color: var(--ui-ink); }
  .look:hover:not([data-chosen]) .picture { border-color: var(--ui-border-strong); }
}
@media (forced-colors: active) { .look[data-chosen] { outline: 2px solid SelectedItem; } }
</style>
