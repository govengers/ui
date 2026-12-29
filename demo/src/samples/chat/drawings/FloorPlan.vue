<script setup lang="ts">
// HM-204, the floor plan of the exhibition: page 1 is the whole of it with revisions and detail, pages 2 and 3
// are one gallery each, with the free widths between the showcases. Ink on paper in both themes.
import { computed, useId } from 'vue'
import { building, casesOf, entrance, gapsOf, moved, pages, partition, ramp, route, sevenAt, sheet, size, windows, type Revision } from './plan'

const props = withDefaults(defineProps<{ revision: Revision; page?: number }>(), { page: 1 })
const page = computed(() => pages[props.page - 1] ?? pages[0]!)
const view = computed(() => page.value.view)
const gallery = computed(() => page.value.gallery)
/** A little of the next room is seen beyond the wall between them, then the drawing breaks off. */
const beyond = 110
const shown = computed(() => {
  const { from, to } = gallery.value ?? { from: building.x, to: building.x + building.width }
  return { x: from > building.x + building.wall ? from - beyond : 0, end: to < building.x + building.width - building.wall ? to + beyond : sheet.width }
})
const breaks = computed(() => [shown.value.x, shown.value.end].filter((x) => x > 0 && x < sheet.width))
const cases = computed(() => casesOf(props.revision))
/** In millimetres, as on every drawing. */
const measure = (centimetres: number): string => (centimetres * 10).toLocaleString('en-GB')
/** Where the free widths stand: before the showcases, clear of the trolley route. */
const chain = 540
/** What a revision changed is written stronger than what it left. */
const changed = ({ from, to }: { from: number; to: number }): boolean => props.revision === 'D' && (to === now.x || from === now.x + size)
const gaps = computed(() => (gallery.value ? gapsOf(props.revision, gallery.value.from, gallery.value.to) : []))
const inner = { x: building.x + building.wall, y: building.y + building.wall, width: building.width - 2 * building.wall, height: building.height - 2 * building.wall }
const south = building.y + building.height

// Detail A: showcase 7 five times as large, where 120 mm can be seen.
const zoom = 5
const detail = { x: 2200, y: 2390, r: 350 }
const now = sevenAt(props.revision)
const before = sevenAt('C')
const inDetail = (x: number): number => detail.x + (x - before.x - size / 2 - moved / 2) * zoom
const changes = [
  { rev: 'D', date: '18.01.2027', text: 'Showcase 7 moved 120 mm towards the door' },
  { rev: 'C', date: '11.01.2027', text: 'Trolley route added' },
  { rev: 'B', date: '14.12.2026', text: 'Showcase 14 turned' },
]
const listed = computed(() => changes.filter(({ rev }) => rev <= props.revision))
const block = { x: 2820, y: 2130, width: 1280, height: 740 }
/** The title block of a gallery is one line along the foot of its frame. */
const strip = computed(() => ({ x: view.value.x + sheet.margin, y: view.value.y + view.value.height - sheet.margin - 190, width: view.value.width - 2 * sheet.margin, height: 190 }))
const dimensions = [{ from: building.x, to: partition.x, text: measure(partition.x - building.x) }, { from: partition.x, to: building.x + building.width, text: measure(building.x + building.width - partition.x) }]

// Each copy of the drawing has its own patterns and marks: another one may stand in a part of the page that is not shown.
const id = useId()
const ink = (name: string): string => `url(#${id}-${name})`
</script>

<template>
  <svg class="plan" :style="{ '--_wall': ink('wall') }" :viewBox="`${view.x} ${view.y} ${view.width} ${view.height}`" role="img" :aria-label="`HM-204 floor plan, revision ${revision}, ${page.title}, ${page.scale}`">
    <defs>
      <pattern :id="`${id}-wall`" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M 0 0 V 24" class="hatch" /></pattern>
      <marker :id="`${id}-arrow`" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 Z" class="solid" /></marker>
      <marker :id="`${id}-tick`" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="9" markerHeight="9"><path d="M 1 9 L 9 1" class="tick" /></marker>
      <clipPath :id="`${id}-shown`"><rect :x="shown.x" :y="view.y" :width="shown.end - shown.x" :height="view.height" /></clipPath>
      <clipPath :id="`${id}-detail`"><circle :cx="detail.x" :cy="detail.y" :r="detail.r" /></clipPath>
    </defs>
    <rect :x="view.x" :y="view.y" :width="view.width" :height="view.height" class="paper" />

    <g :clip-path="ink('shown')">
    <!-- walls -->
    <path class="wall" fill-rule="evenodd" :d="`M ${building.x} ${building.y} h ${building.width} v ${building.height} h ${-building.width} Z M ${inner.x} ${inner.y} v ${inner.height} h ${inner.width} v ${-inner.height} Z`" />
    <rect class="wall" :x="partition.x - partition.wall / 2" :y="inner.y" :width="partition.wall" :height="partition.opening.y - inner.y" />
    <rect class="wall" :x="partition.x - partition.wall / 2" :y="partition.opening.y + partition.opening.height" :width="partition.wall" :height="south - building.wall - partition.opening.y - partition.opening.height" />
    <g v-for="opening in windows" :key="opening.x">
      <rect class="gap" :x="opening.x" :y="building.y" :width="opening.width" :height="building.wall" />
      <path class="line" :d="`M ${opening.x} ${building.y + building.wall / 2} h ${opening.width}`" />
    </g>
    <!-- the ramp with its double door, and the way in for visitors -->
    <rect class="gap" :x="ramp.x - 2" :y="ramp.y" :width="building.wall + 4" :height="ramp.height" />
    <path class="thin" :d="`M ${ramp.x} ${ramp.y} h ${-ramp.height / 2} A ${ramp.height / 2} ${ramp.height / 2} 0 0 0 ${ramp.x} ${ramp.y + ramp.height / 2} A ${ramp.height / 2} ${ramp.height / 2} 0 0 0 ${ramp.x - ramp.height / 2} ${ramp.y + ramp.height} H ${ramp.x}`" />
    <rect class="gap" :x="entrance.x - 2" :y="entrance.y" :width="building.wall + 4" :height="entrance.height" />
    <path class="thin" :d="`M ${entrance.x + building.wall} ${entrance.y} h ${entrance.height} A ${entrance.height} ${entrance.height} 0 0 1 ${entrance.x + building.wall} ${entrance.y + entrance.height}`" />

    <path class="route" :d="route" :marker-end="ink('arrow')" />

    <!-- the showcases; where 7 stood before is a broken line -->
    <rect v-if="revision === 'D'" class="former" :x="before.x" :y="before.y" :width="size" :height="size" />
    <g v-for="{ number, x, y } in cases" :key="number">
      <rect class="case" :x="x" :y="y" :width="size" :height="size" />
      <rect class="thin" :x="x + 9" :y="y + 9" :width="size - 18" :height="size - 18" />
      <text class="number" :x="x + size / 2" :y="y + size / 2">{{ number }}</text>
    </g>
    <text class="room" x="1420" y="800">Gallery 1</text>
    <text class="room" x="2600" y="1070">Gallery 2</text>
    <text class="small" :x="ramp.x + building.wall + 40" :y="ramp.y + ramp.height / 2 + 90">Ramp 2</text>
    </g>

    <template v-if="gallery">
      <path v-for="x in breaks" :key="x" class="thin" :d="`M ${x} ${building.y - 50} V 1080 l -26 14 l 52 28 l -26 14 V ${south + 50}`" />
      <!-- between the showcases, from wall to wall -->
      <path class="thin" :d="`M ${gallery.from} ${chain} H ${gallery.to}`" />
      <g v-for="gap in gaps" :key="gap.from">
        <path class="thin" :d="`M ${gap.from} ${chain} H ${gap.to}`" :marker-start="ink('tick')" :marker-end="ink('tick')" />
        <text class="between" :class="{ strong: changed(gap) }" :x="(gap.from + gap.to) / 2" :y="chain - 18" text-anchor="middle">{{ measure(gap.to - gap.from) }}</text>
      </g>
      <path class="thin" :d="`M ${gallery.from} ${south + 40} v 90 M ${gallery.to} ${south + 40} v 90`" />
      <path class="thin" :d="`M ${gallery.from} ${south + 100} H ${gallery.to}`" :marker-start="ink('tick')" :marker-end="ink('tick')" />
      <text class="small" :x="(gallery.from + gallery.to) / 2" :y="south + 76" text-anchor="middle">{{ measure(gallery.to - gallery.from) }}</text>

      <rect class="frame" :x="strip.x" :y="view.y + sheet.margin" :width="strip.width" :height="view.height - 2 * sheet.margin" />
      <path class="line" :d="`M ${strip.x} ${strip.y} h ${strip.width}`" />
      <text class="title" :x="strip.x + 40" :y="strip.y + 120">{{ page.title }}</text>
      <g v-for="({ name, value }, index) in [{ name: 'Drawing', value: 'HM-204' }, { name: 'Rev', value: revision }, { name: 'Scale', value: page.scale }, { name: 'Sheet', value: `${props.page} / ${pages.length}` }]" :key="name">
        <path class="line" :d="`M ${strip.x + strip.width - 1240 + index * 310} ${strip.y} v ${strip.height}`" />
        <text class="caption" :x="strip.x + strip.width - 1210 + index * 310" :y="strip.y + 56">{{ name }}</text>
        <text class="title" :x="strip.x + strip.width - 1210 + index * 310" :y="strip.y + 146">{{ value }}</text>
      </g>
    </template>

    <template v-else>
      <g v-for="{ from, to, text } in dimensions" :key="text">
        <path class="thin" :d="`M ${from} ${south + 40} v 90 M ${to} ${south + 40} v 90`" />
        <path class="thin" :d="`M ${from} ${south + 100} H ${to}`" :marker-start="ink('tick')" :marker-end="ink('tick')" />
        <text class="small" :x="(from + to) / 2" :y="south + 76" text-anchor="middle">{{ text }}</text>
      </g>

      <!-- detail A -->
      <circle class="thin" :cx="before.x + size / 2 + 6" :cy="before.y + size / 2" r="105" />
      <text class="small" :x="before.x + size + 50" :y="before.y + size + 60">A</text>
      <circle class="paper thin" :cx="detail.x" :cy="detail.y" :r="detail.r" />
      <g :clip-path="ink('detail')">
        <rect class="wall" :x="detail.x - detail.r" :y="detail.y - detail.r" :width="2 * detail.r" height="52" />
        <rect v-if="revision === 'D'" class="former" :x="inDetail(before.x)" :y="detail.y - 170" :width="size * zoom" height="600" />
        <rect class="case" :x="inDetail(now.x)" :y="detail.y - 170" :width="size * zoom" height="600" />
        <rect class="thin" :x="inDetail(now.x) + 42" :y="detail.y - 128" :width="size * zoom - 84" height="600" />
        <text class="large" :x="inDetail(now.x + size / 2)" :y="detail.y + 100">7</text>
      </g>
      <template v-if="revision === 'D'">
        <path class="thin" :d="`M ${inDetail(before.x)} ${detail.y - 186} v -60 M ${inDetail(now.x)} ${detail.y - 186} v -60`" />
        <path class="thin" :d="`M ${inDetail(before.x) - 70} ${detail.y - 222} H ${inDetail(before.x)}`" :marker-end="ink('arrow')" />
        <path class="thin" :d="`M ${inDetail(now.x) + 70} ${detail.y - 222} H ${inDetail(now.x)}`" :marker-end="ink('arrow')" />
        <text class="small strong" :x="inDetail(now.x) + 84" :y="detail.y - 206">120</text>
      </template>
      <text class="small" :x="detail.x" :y="detail.y + detail.r + 64" text-anchor="middle">Detail A, 1:20</text>

      <!-- legend and notes -->
      <g class="legend">
        <path class="route" d="M 420 2280 H 660" :marker-end="ink('arrow')" /><text class="small" x="700" y="2296">Trolley route, 1,400 mm clear</text>
        <rect class="case" x="420" y="2336" width="60" height="60" /><text class="small" x="700" y="2380">Showcase, 1,200 x 1,200 mm</text>
        <template v-if="revision === 'D'"><rect class="former" x="420" y="2430" width="60" height="60" /><text class="small" x="700" y="2474">Position in revision C</text></template>
      </g>

      <!-- title block -->
      <rect class="frame" :x="sheet.margin" :y="sheet.margin" :width="sheet.width - 2 * sheet.margin" :height="sheet.height - 2 * sheet.margin" />
      <rect class="frame" :x="block.x" :y="block.y" :width="block.width" :height="block.height" />
      <g v-for="({ rev, date, text }, index) in listed" :key="rev">
        <text class="small" :x="block.x + 40" :y="block.y + 62 + index * 62">{{ rev }}</text>
        <text class="small" :x="block.x + 110" :y="block.y + 62 + index * 62">{{ date }}</text>
        <text class="small" :x="block.x + 370" :y="block.y + 62 + index * 62">{{ text }}</text>
      </g>
      <path class="line" :d="`M ${block.x} ${block.y + 230} h ${block.width} M ${block.x} ${block.y + 540} h ${block.width} M ${block.x + 780} ${block.y + 540} V ${block.y + block.height} M ${block.x + 1010} ${block.y + 540} V ${block.y + block.height}`" />
      <text class="title" :x="block.x + 40" :y="block.y + 330">{{ page.title }}</text>
      <text class="small" :x="block.x + 40" :y="block.y + 410">Harbour Museum, permanent exhibition</text>
      <text class="small" :x="block.x + 40" :y="block.y + 480">Norrholt Exhibition Works, drawn by M. Brisk</text>
      <text class="caption" :x="block.x + 40" :y="block.y + 596">Drawing</text><text class="title" :x="block.x + 40" :y="block.y + 686">HM-204</text>
      <text class="caption" :x="block.x + 810" :y="block.y + 596">Rev</text><text class="title" :x="block.x + 810" :y="block.y + 686">{{ revision }}</text>
      <text class="caption" :x="block.x + 1040" :y="block.y + 596">Scale</text><text class="title" :x="block.x + 1040" :y="block.y + 686">{{ page.scale }}</text>
    </template>
  </svg>
</template>

<style scoped>
.plan { display: block; width: 100%; height: auto; color: var(--ui-on-paper); font-family: var(--ui-font-sans); }
.paper { fill: var(--ui-paper); }
.gap { fill: var(--ui-paper); }
.wall { fill: var(--_wall); stroke: currentColor; stroke-width: 7; }
.hatch { stroke: currentColor; stroke-width: 5; opacity: 0.55; }
.line { fill: none; stroke: currentColor; stroke-width: 5; }
.thin { fill: none; stroke: currentColor; stroke-width: 3.5; }
.paper.thin { fill: var(--ui-paper); }
.tick { stroke: currentColor; stroke-width: 1.4; }
.solid { fill: currentColor; }
.frame { fill: none; stroke: currentColor; stroke-width: 7; }
.case { fill: var(--ui-paper); stroke: currentColor; stroke-width: 8; }
.former { fill: none; stroke: currentColor; stroke-width: 5; stroke-dasharray: 20 12; }
.route { fill: none; stroke: currentColor; stroke-width: 6; stroke-dasharray: 46 16 6 16; }
text { fill: currentColor; }
.number { font-size: 52px; font-weight: var(--ui-weight-semibold); text-anchor: middle; dominant-baseline: central; }
.large { font-size: 150px; font-weight: var(--ui-weight-semibold); text-anchor: middle; dominant-baseline: central; }
.room { font-size: 64px; text-anchor: middle; }
.title { font-size: 72px; font-weight: var(--ui-weight-semibold); }
.small { font-size: 42px; }
.caption { font-size: 36px; }
.between { font-size: 34px; }
.strong { font-weight: var(--ui-weight-semibold); }
</style>
