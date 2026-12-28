<script setup lang="ts">
// A few other pieces beside each other, each with its live picture, its name and why it is named here.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Preview from './Preview.vue'
import type { Entry } from './types'
import './code.css'

export interface Neighbour { path: string; name: string; entry?: Entry | undefined; /** The card's own words, HTML from the build. */ why?: string | undefined; /** Others for the same reason. */ also?: readonly { path: string; name: string }[] }

const props = defineProps<{ items: readonly Neighbour[] }>()
/** No row with one left over: four stand two by two. */
const columns = computed(() => ([1, 2, 4].includes(props.items.length) ? 2 : 3))
/** Guides and code have no picture; where nothing has one, words are enough. */
const pictures = computed(() => props.items.some(({ entry }) => entry?.preview))
</script>

<template>
  <ul class="row" :data-plain="!pictures || undefined" :style="{ '--columns': columns }">
    <li v-for="item in items" :key="`${item.path} ${item.why}`">
      <Preview v-if="item.entry?.preview" class="picture" :entry="item.entry" />
      <span v-else-if="pictures" class="picture none" aria-hidden="true"><code>{{ item.path }}</code></span>
      <span v-if="item.why" class="why site-words" v-html="item.why" />
      <span class="names"><RouterLink :to="`/${item.path}`">{{ item.name }}</RouterLink><template v-for="other in item.also" :key="other.path"> or <RouterLink class="other" :to="`/${other.path}`">{{ other.name }}</RouterLink></template></span>
    </li>
  </ul>
</template>

<style scoped>
.row { display: grid; grid-template-columns: repeat(var(--columns), minmax(0, 1fr)); gap: var(--ui-space-6) var(--ui-space-5); margin: 0; padding: 0; list-style: none; }
li { position: relative; display: flex; flex-direction: column; min-width: 0; }
.picture { --preview-pad: 0.875rem; height: 9rem; margin-block-end: var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.none { display: grid; place-items: center; padding: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.why { color: var(--ui-ink-2); text-wrap: pretty; }
a { color: var(--ui-accent); font-weight: var(--ui-weight-semibold); overflow-wrap: anywhere; }
a:not(.other)::after { content: ""; position: absolute; inset: 0; border-radius: var(--ui-radius-card); }
a:not(.other):focus-visible { outline: none; }
.other { position: relative; z-index: 1; }
a:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (hover: hover) { li:hover .picture { border-color: var(--ui-border-strong); } }
@media (max-width: 48rem) {
  .row { grid-template-columns: minmax(0, 1fr); }
  li { display: grid; grid-template-columns: 7.5rem minmax(0, 1fr); column-gap: var(--ui-space-4); align-content: center; }
  .picture { --preview-pad: 0.5rem; grid-row: 1 / span 2; height: 5.5rem; margin: 0; }
  .why { align-self: end; }
  .names { align-self: start; }
  .names:nth-child(2) { grid-row: 1 / span 2; align-self: center; }
  .row[data-plain] li { grid-template-columns: minmax(0, 1fr); }
}
</style>
