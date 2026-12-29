<script setup lang="ts">
// A line that knows where on the page it comes from: under the pointer it marks the place, pressed it
// brings it into sight. What has no place there leads to where it can be read, or is only text.
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { usePlace } from './place'

const props = defineProps<{ block: string | null; label: string; to?: RouteLocationRaw | undefined }>()
const emit = defineEmits<{ shown: [] }>()
const { of, show } = usePlace()
function press(): void {
  show(props.block)
  emit('shown')
}
</script>

<template>
  <button v-if="block" type="button" class="place" v-bind="of(block)" @click="press"><slot /><span class="ui-visually-hidden">. {{ label }}</span></button>
  <RouterLink v-else-if="to" :to="to" class="place"><slot /><span class="ui-visually-hidden">. {{ label }}</span></RouterLink>
  <span v-else class="place"><slot /></span>
</template>

<style scoped>
.place { display: block; inline-size: calc(100% + 2 * var(--ui-space-2)); margin-inline: calc(-1 * var(--ui-space-2)); padding: var(--ui-space-1) var(--ui-space-2); border: 0; border-radius: var(--ui-radius-control); background: none; color: inherit; font: inherit; text-align: start; text-decoration: none; }
/* The mark of a page reaches out over what is marked: here a line stands above and below. */
.place[data-mark-of][data-lit] { box-shadow: none; }
button { cursor: pointer; transition: background-color var(--ui-duration-fast) var(--ui-ease-out); }
@media (hover: hover) { :is(button, a):hover { background: var(--ui-surface-2); } }
button:active, a:active { background: var(--ui-surface-3); }
@media (pointer: coarse) { button, a { min-block-size: var(--ui-touch-target, 2.75rem); } }
</style>
