<script setup lang="ts">
// The electrician's plan of hall 2: racks, luminaires, sensors, measures and the drawing's title block.
import { computed } from 'vue'
import { partnerOf } from '../model/partners'
import { printShortDay } from '../papers/print'
import type { PlanSheet } from '../papers/types'

const props = defineProps<{ sheet: PlanSheet }>()
const lights = computed(() => Array.from({ length: props.sheet.rows * props.sheet.lights }, (_, index) => ({ x: 34 + (index % props.sheet.lights) * 47, y: 58 + Math.floor(index / props.sheet.lights) * 62 })))
</script>

<template>
  <div class="plan">
    <svg viewBox="0 0 600 330" fill="none" stroke="currentColor" aria-hidden="true">
      <rect x="10" y="26" width="580" height="250" stroke-width="3" />
      <rect v-for="row in 4" :key="row" x="40" :y="70 + (row - 1) * 60 - 22" width="520" height="16" stroke-width=".7" stroke-dasharray="4 3" />
      <path v-for="column in 12" :key="column" :d="`M${40 + column * 40} 26v250`" stroke-width=".25" />
      <rect v-for="light of lights" :key="`${light.x}-${light.y}`" :x="light.x" :y="light.y" width="26" height="6" fill="#a3282b" stroke="none" />
      <circle v-for="sensor in 6" :key="sensor" :cx="10 + sensor * 83" :cy="sensor % 2 ? 90 : 214" r="5" stroke="#a3282b" stroke-width="1.5" />
      <path d="M10 292h580M10 287v10M590 287v10M598 26v250" stroke-width=".8" /><path d="M10 20V8M590 20V8M10 14h580" stroke-width=".4" />
      <text x="300" y="308" text-anchor="middle" fill="currentColor" stroke="none" font-size="13">64.0 m</text>
      <path d="M190 276v10h40v-10M370 276v10h40v-10" stroke-width="2" /><text x="210" y="270" text-anchor="middle" fill="currentColor" stroke="none" font-size="10">Door 3</text><text x="390" y="270" text-anchor="middle" fill="currentColor" stroke="none" font-size="10">Door 4</text>
    </svg>
    <div class="key"><p><i class="light" /> LED luminaire 112 W</p><p><i class="sensor" /> Presence and daylight sensor</p><p><i class="rack" /> Rack</p></div>
    <div class="block">
      <h2 :data-block="sheet.title.id">{{ sheet.title.text }}</h2>
      <dl><div v-for="fact of sheet.facts" :key="fact.id" :data-block="fact.id"><dt>{{ fact.label }}</dt><dd>{{ fact.text }}</dd></div></dl>
      <p>{{ partnerOf(sheet.from).name }}, no. {{ sheet.number }}, {{ printShortDay(sheet.date) }}, scale 1 : 250</p>
    </div>
  </div>
</template>

<style scoped>
.plan { flex: 1; margin: calc(12 * var(--mm)); border: calc(1.5 * var(--pt)) solid currentColor; padding: calc(8 * var(--mm)); display: flex; flex-direction: column; }
svg { inline-size: 100%; block-size: auto; overflow: visible; margin-block-start: calc(12 * var(--mm)); }
.key { display: flex; gap: calc(9 * var(--mm)); margin-block-start: calc(8 * var(--mm)); font-size: calc(8 * var(--pt)); }
.key i { display: inline-block; vertical-align: middle; margin-inline-end: calc(1 * var(--mm)); }
.light { inline-size: calc(7 * var(--mm)); block-size: calc(1.6 * var(--mm)); background: #a3282b; }
.sensor { inline-size: calc(3 * var(--mm)); block-size: calc(3 * var(--mm)); border: calc(1 * var(--pt)) solid #a3282b; border-radius: 50%; }
.rack { inline-size: calc(8 * var(--mm)); block-size: calc(2.5 * var(--mm)); border: calc(.6 * var(--pt)) dashed currentColor; }
.block { margin: auto calc(-8 * var(--mm)) calc(-8 * var(--mm)) auto; border: solid currentColor; border-width: calc(1 * var(--pt)) 0 0 calc(1 * var(--pt)); padding: calc(4 * var(--mm)) calc(6 * var(--mm)); inline-size: calc(118 * var(--mm)); }
h2 { font-size: calc(14 * var(--pt)); }
dl { margin: calc(3 * var(--mm)) 0; }
dl > div { display: grid; grid-template-columns: calc(30 * var(--mm)) minmax(0, 1fr); }
dd { margin: 0; }
</style>
