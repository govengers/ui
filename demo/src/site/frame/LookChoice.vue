<script setup lang="ts">
// The eight looks as one choice: radios, so the arrow keys try one after the other. A press marks at
// once; the site changes a moment later, when the files of the look are here.
import { useId } from 'vue'
import { choose, looks, titleOf, wanted } from '../appearance'
import LookMark from './LookMark.vue'

defineProps<{ label: string }>()
const id = useId()
</script>

<template>
  <div class="looks" role="radiogroup" :aria-label="label">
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
@media (hover: hover) {
  .look:hover { color: var(--ui-ink); }
  .look:hover:not([data-chosen]) .picture { border-color: var(--ui-border-strong); }
}
@media (forced-colors: active) { .look[data-chosen] { outline: 2px solid SelectedItem; } }
</style>
