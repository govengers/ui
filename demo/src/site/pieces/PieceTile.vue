<script setup lang="ts">
// One piece in the gallery: its live picture, its name, what it is. The name is the link and lies
// over the whole tile, so the picture under it needs none.
import { RouterLink } from 'vue-router'
import Preview from './Preview.vue'
import type { Entry } from './types'

defineProps<{
  entry: Entry
  /** The word a search found it by, when its name and its line do not say it. */
  by?: string | undefined
}>()
</script>

<template>
  <article class="tile" :data-page="entry.tier === 'page' || undefined">
    <Preview v-if="entry.preview" class="picture" :entry="entry" />
    <h3><RouterLink :to="`/${entry.path}`" class="name">{{ entry.name }}</RouterLink></h3>
    <p>{{ entry.line }}<template v-if="by">. <span class="by">Also called “{{ by }}”</span></template></p>
  </article>
</template>

<style scoped>
.tile { position: relative; display: flex; flex-direction: column; min-width: 0; }
.picture { height: var(--picture-h, 14.5rem); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.tile[data-page] { --picture-h: 20rem; }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); }
.picture + h3 { margin-block-start: var(--ui-space-3); }
.name { color: var(--ui-ink); text-decoration: none; }
.name::after { content: ""; position: absolute; inset: 0; border-radius: var(--ui-radius-card); }
.name:focus-visible { outline: none; }
.name:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
p { color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
.by { color: var(--ui-ink-2); }
@media (hover: hover) {
  .tile:hover .picture { border-color: var(--ui-border-strong); }
  .tile:hover .name { text-decoration: underline; }
}
</style>
