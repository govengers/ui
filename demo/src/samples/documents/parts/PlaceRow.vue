<script setup lang="ts">
// A line that knows where on the page it comes from: under the pointer it marks the place, pressed it
// brings it into sight. Without a place it is only text.
import { usePlace } from '../parts/place'

const props = defineProps<{ block: string | null; label: string }>()
const emit = defineEmits<{ shown: [] }>()
const { point, show } = usePlace()
function press(): void {
  show(props.block)
  emit('shown')
}
</script>

<template>
  <button v-if="block" type="button" class="place" @pointerenter="point(block)" @pointerleave="point(null)" @click="press"><slot /><span class="ui-visually-hidden">. {{ label }}</span></button>
  <span v-else class="place"><slot /></span>
</template>

<style scoped>
.place { display: block; inline-size: calc(100% + 2 * var(--ui-space-2)); margin-inline: calc(-1 * var(--ui-space-2)); padding: var(--ui-space-1) var(--ui-space-2); border: 0; border-radius: var(--ui-radius-control); background: none; color: inherit; font: inherit; text-align: start; }
button { cursor: pointer; transition: background-color var(--ui-duration-fast) var(--ui-ease-out); }
@media (hover: hover) { button:hover { background: var(--ui-surface-2); } }
button:active { background: var(--ui-surface-3); }
@media (pointer: coarse) { button { min-block-size: var(--ui-touch-target, 2.75rem); } }
</style>
