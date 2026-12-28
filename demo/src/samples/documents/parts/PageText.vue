<script setup lang="ts">
// The words of a document as running text, in the size the application is read in: a contract on a
// phone, something to copy.
import { computed } from 'vue'
import { textOf } from '../papers'

const props = defineProps<{ paper: string; marked: readonly string[]; pointed: string | null }>()
const blocks = computed(() => textOf(props.paper))
const markOf = (id: string): 'now' | '' | undefined => (id === props.pointed ? 'now' : props.marked.includes(id) ? '' : undefined)
</script>

<template>
  <article class="text" lang="en">
    <component :is="block.heading ? 'h3' : 'p'" v-for="(block, index) in blocks" :key="index" :data-block="block.id" :data-marked="markOf(block.id)">{{ block.text }}</component>
  </article>
</template>

<style scoped>
.text { display: grid; gap: var(--ui-space-3); max-inline-size: 40rem; margin-inline: auto; padding: var(--ui-space-6); background: var(--ui-surface); color: var(--ui-ink); font-size: var(--ui-text-md); line-height: 1.6; }
h3 { margin-block-start: var(--ui-space-3); color: inherit; font-size: var(--ui-text-md); }
[data-marked] { background: var(--ui-paper-mark); color: var(--ui-on-paper); box-shadow: 0 0 0 var(--ui-space-1) var(--ui-paper-mark); }
[data-marked="now"] { outline: 2px solid var(--ui-focus); outline-offset: var(--ui-space-1); }
</style>
