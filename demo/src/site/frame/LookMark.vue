<script setup lang="ts">
// A look at the size of a stamp: its frame (where the navigation stands) in its own colours, so eight
// of them can be told apart without reading. Drawn from the preset's tokens at build time.
import { computed } from 'vue'
import { lookColours } from 'virtual:catalog'
import type { Look } from '../../looks'

const props = defineProps<{ look: Pick<Look, 'preset' | 'shell'> }>()
const colours = computed(() => lookColours[props.look.preset] ?? { round: '0', ground: 'var(--ui-bg)', surface: 'var(--ui-surface)', line: 'var(--ui-border)', ink: 'var(--ui-ink)', muted: 'var(--ui-muted)', accent: 'var(--ui-accent)', nav: 'var(--ui-nav)', current: 'var(--ui-nav-current)', here: 'var(--ui-on-nav-current)', chrome: 'var(--ui-chrome)' })
/** Where the page begins beside or under the navigation. */
const page = computed(() => ({ sidebar: { x: 13, y: 0 }, bar: { x: 11, y: 5 }, top: { x: 0, y: 8 }, tiles: { x: 9, y: 5 } })[props.look.shell])
</script>

<template>
  <svg class="mark" viewBox="0 0 48 32" aria-hidden="true" focusable="false">
    <rect width="48" height="32" :style="{ fill: colours.ground }" />
    <template v-if="look.shell === 'sidebar'">
      <rect width="13" height="32" :style="{ fill: colours.nav }" />
      <rect x="2" y="7" width="9" height="4" :style="{ fill: colours.current }" />
      <path d="M3 9h6" :style="{ stroke: colours.here }" />
      <path d="M3 4h5M3 14.500h6M3 19h5M3 23.500h6" :style="{ stroke: colours.muted }" />
      <path d="M13 0v32" class="hair" :style="{ stroke: colours.line }" />
    </template>
    <template v-else-if="look.shell === 'bar'">
      <rect y="5" width="11" height="27" :style="{ fill: colours.nav }" />
      <rect width="48" height="5" :style="{ fill: colours.chrome }" />
      <rect x="1.500" y="8" width="8" height="4" :style="{ fill: colours.current }" />
      <path d="M3 10h5" :style="{ stroke: colours.here }" />
      <path d="M3 15.500h5M3 20h5M3 24.500h4" :style="{ stroke: colours.muted }" />
      <path d="M11 5v27" class="hair" :style="{ stroke: colours.line }" />
    </template>
    <template v-else-if="look.shell === 'top'">
      <rect width="48" height="8" :style="{ fill: colours.nav }" />
      <rect x="12" y="1.500" width="9" height="5" :style="{ fill: colours.current }" />
      <path d="M14 4h5" :style="{ stroke: colours.here }" />
      <path d="M3 4h6M24 4h5M32 4h5" :style="{ stroke: colours.muted }" />
      <path d="M0 8h48" class="hair" :style="{ stroke: colours.line }" />
    </template>
    <template v-else>
      <path d="M0 0h48v5h-39v27h-9z" stroke="none" :style="{ fill: colours.chrome }" />
      <rect y="5" width="9" height="6.500" :style="{ fill: colours.current }" />
      <path d="M3 8.250h3" stroke-width="2.500" :style="{ stroke: colours.here }" />
      <path d="M3 15h3M3 21.500h3M3 28h3" stroke-width="2.500" :style="{ stroke: colours.muted }" />
    </template>
    <g :transform="`translate(${page.x} ${page.y})`">
      <path d="M4 5.500h11" stroke-width="2.500" :style="{ stroke: colours.ink }" />
      <rect :x="44 - page.x - 7" y="3.500" width="7" height="4" :style="{ fill: colours.accent }" />
      <path :d="`M4 11h${40 - page.x}M4 15.500h${40 - page.x}M4 20h${40 - page.x}`" :style="{ stroke: colours.line }" />
    </g>
  </svg>
</template>

<style scoped>
.mark { display: block; width: 100%; height: auto; aspect-ratio: 3 / 2; }
path { fill: none; stroke-width: 1.5; }
.hair { stroke-width: 0.75; }
</style>
