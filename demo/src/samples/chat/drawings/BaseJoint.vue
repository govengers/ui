<script setup lang="ts">
// HM-311, the section through the base joint of showcase 7: how the pane stands in the base, and where
// the label rail sits. One unit is a tenth of a millimetre of the thing. Ink on paper in both themes.
import { useId } from 'vue'

const u = 10 // units per millimetre
const glass = { x: 620, width: 12.76 * u, top: 130, foot: 1010 }
const outer = { layer: 6 * u }
/** 25 mm in front of the glass: what Kofi asked. */
const rail = { x: glass.x - 25 * u - 80, width: 80, top: 690, height: 200 }
const base = { top: 890, left: 250, right: 1190, bottom: 1500 }
/** The pane stands this deep in its channel. */
const pocket = glass.foot - base.top
const right = glass.x + glass.width

// Each copy of the drawing has its own patterns and marks: another one may stand in a part of the page that is not shown.
const id = useId()
const ink = (name: string): string => `url(#${id}-${name})`
</script>

<template>
  <svg class="joint" :style="{ '--_metal': ink('metal'), '--_wood': ink('wood') }" viewBox="0 0 2100 1485" role="img" aria-label="HM-311 base joint of showcase 7, section, 1:1">
    <defs>
      <pattern :id="`${id}-metal`" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M 0 0 V 16" class="hatch" /></pattern>
      <pattern :id="`${id}-wood`" width="60" height="26" patternUnits="userSpaceOnUse"><path d="M 0 8 Q 15 2 30 8 T 60 8 M 0 21 Q 15 15 30 21 T 60 21" class="hatch" /></pattern>
      <marker :id="`${id}-arrow`" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M 0 1.5 L 9.5 5 L 0 8.5 Z" class="solid" /></marker>
      <clipPath :id="`${id}-cut`"><rect x="60" y="150" width="1290" height="1180" /></clipPath>
    </defs>
    <rect width="2100" height="1485" class="paper" />

    <g :clip-path="ink('cut')">
      <!-- base: a bronze profile around a wooden core -->
      <path class="wood" :d="`M ${base.left + 40} ${base.top + 40} H ${glass.x - 60} V ${glass.foot + 80} H ${right + 60} V ${base.top + 40} H ${base.right} V ${base.bottom} H ${base.left + 40} Z`" />
      <path class="metal" fill-rule="evenodd" :d="`M ${base.left} ${base.top} H ${glass.x - 24} V ${glass.foot + 44} H ${right + 24} V ${base.top} H ${base.right + 60} V ${base.top + 40} H ${right + 60} V ${glass.foot + 80} H ${glass.x - 60} V ${base.top + 40} H ${base.left + 40} V ${base.bottom} H ${base.left} Z`" />
      <!-- the setting block, the seals and the pane: 6 mm, film, 6 mm -->
      <rect class="solid-soft" :x="glass.x - 6" :y="glass.foot" :width="glass.width + 12" height="44" />
      <rect class="solid" :x="glass.x - 24" :y="base.top - 14" width="24" height="70" rx="8" />
      <rect class="solid" :x="right" :y="base.top - 14" width="24" height="70" rx="8" />
      <rect class="pane" :x="glass.x" :y="glass.top" :width="outer.layer" :height="glass.foot - glass.top" />
      <rect class="solid" :x="glass.x + outer.layer" :y="glass.top" :width="glass.width - 2 * outer.layer" :height="glass.foot - glass.top" />
      <rect class="pane" :x="right - outer.layer" :y="glass.top" :width="outer.layer" :height="glass.foot - glass.top" />
      <!-- the label rail on its foot -->
      <path class="metal" :d="`M ${rail.x} ${rail.top} h ${rail.width / 2} l ${rail.width / 2} 60 V ${base.top} H ${rail.x} Z`" />
    </g>
    <!-- where the pane goes on -->
    <rect class="paper" :x="glass.x - 20" y="110" :width="glass.width + 40" height="56" />
    <path class="thin paper" :d="`M ${glass.x - 70} 170 l 90 -16 l 20 34 l 40 -40 l 20 34 l 118 -18`" />
    <path class="thin paper" d="M 180 1338 H 760 l 24 -34 l 30 64 l 24 -30 H 1290" />

    <!-- three dimensions -->
    <g>
      <path class="thin" :d="`M ${rail.x + rail.width} ${rail.top + 40} V 540 M ${glass.x} 520 V 600`" />
      <path class="thin" :d="`M ${rail.x + rail.width} 570 H ${glass.x}`" :marker-start="ink('arrow')" :marker-end="ink('arrow')" />
      <text class="dimension" :x="(rail.x + rail.width + glass.x) / 2" y="548" text-anchor="middle">25</text>

      <path class="thin" :d="`M ${glass.x - 130} 330 H ${glass.x}`" :marker-end="ink('arrow')" />
      <path class="thin" :d="`M ${right + 150} 330 H ${right}`" :marker-end="ink('arrow')" />
      <text class="dimension" :x="right + 170" y="345">12.76</text>

      <path class="thin" :d="`M ${right + 40} ${base.top} H 1440 M ${right + 20} ${glass.foot} H 1440`" />
      <path class="thin" :d="`M 1410 ${base.top} V ${glass.foot}`" :marker-start="ink('arrow')" :marker-end="ink('arrow')" />
      <text class="dimension" x="1450" :y="base.top + pocket / 2 + 15">{{ pocket / u }}</text>
    </g>

    <!-- what is what -->
    <g>
      <path class="thin" :d="`M ${rail.x + 30} ${rail.top + 90} L 190 520 H 90`" /><circle class="paper thin" cx="134" cy="386" r="44" /><text class="number" x="134" y="386">3</text><text class="label" x="90" y="500">Label rail</text>
      <path class="thin" :d="`M ${right - 30} 230 L 960 200 H 1060`" /><text class="label" x="1080" y="214">Laminated glass, 6 + 0.76 + 6 mm</text>
      <path class="thin" :d="`M ${right + 14} ${base.top + 4} L 960 690 H 1060`" /><text class="label" x="1080" y="704">Seal, both sides</text>
      <path class="thin" :d="`M ${right - 20} ${glass.foot + 20} L 1000 1110 H 1430`" /><text class="label" x="1450" y="1124">Setting block</text>
      <path class="thin" :d="`M ${base.right - 80} ${base.top + 300} H 1430`" /><text class="label" x="1450" :y="base.top + 314">Base, oak in bronze</text>
    </g>

    <rect class="frame" x="36" y="36" width="2028" height="1413" />
    <path class="line" d="M 1440 1290 H 2064 M 1440 1290 V 1449 M 1440 1370 H 2064 M 1820 1370 V 1449" />
    <text class="label strong" x="1464" y="1344">Base joint, showcase 7</text>
    <text class="label" x="1464" y="1424">HM-311</text>
    <text class="label" x="1844" y="1424">Scale 1:1</text>
  </svg>
</template>

<style scoped>
.joint { display: block; width: 100%; height: auto; color: var(--ui-on-paper); font-family: var(--ui-font-sans); }
.paper { fill: var(--ui-paper); }
.metal { fill: var(--_metal); stroke: currentColor; stroke-width: 6; }
.wood { fill: var(--_wood); stroke: currentColor; stroke-width: 3; }
.pane { fill: var(--ui-paper); stroke: currentColor; stroke-width: 6; }
.hatch { fill: none; stroke: currentColor; stroke-width: 2.5; opacity: 0.6; }
.solid { fill: currentColor; }
.solid-soft { fill: currentColor; opacity: 0.35; }
.line, .frame { fill: none; stroke: currentColor; stroke-width: 4; }
.thin { fill: none; stroke: currentColor; stroke-width: 2.5; }
.thin.paper { fill: var(--ui-paper); }
text { fill: currentColor; }
.dimension { font-size: 44px; font-weight: var(--ui-weight-semibold); }
.label { font-size: 34px; }
.strong { font-weight: var(--ui-weight-semibold); }
.number { font-size: 46px; font-weight: var(--ui-weight-semibold); text-anchor: middle; dominant-baseline: central; }
</style>
