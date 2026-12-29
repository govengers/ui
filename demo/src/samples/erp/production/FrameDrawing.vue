<script setup lang="ts">
// The drawing of a frame, front and side, to scale and with its measures: what somebody with a tube in
// the hand looks up. Drawn from the same figures as the cut list.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '../../../../../ui/format'
import type { Frame } from '../data/frames'

const props = defineProps<{ frame: Frame; name: string }>()
const { t, locale } = useI18n()
const n = (value: number): string => formatNumber(value, locale.value)

/** Millimetres: the tube, the worktop, and the room around the drawing for the measures. */
const tube = 60
const top = 40
const room = { start: 60, end: 330, above: 60, below: 260 }

interface Box { x: number; y: number; width: number; height: number; thin?: boolean }
interface View { key: 'front' | 'side'; width: number; boxes: Box[]; wheels: { x: number; y: number }[] }

const height = computed(() => props.frame.heights[0])
/** Where the worktop lies on; below it stands what carries it. */
const views = computed((): View[] => [view('front', props.frame.width), view('side', props.frame.depth)])
function view(key: View['key'], width: number): View {
  const { on, cuts } = props.frame
  const long = (name: string): number => cuts.find((cut) => cut.name === name)?.length ?? 0
  const floor = height.value
  const boxes: Box[] = [{ x: 0, y: 0, width, height: top }]
  const wheels: View['wheels'] = []
  const inside = key === 'front' ? long('rail') : long('cross')
  const start = (width - inside) / 2
  boxes.push({ x: start, y: top, width: inside, height: tube })
  if (on === 'columns') {
    // Two columns, each on a foot along the depth, tied together above the floor.
    const foot = long('foot')
    const ends = key === 'front' ? [start, width - start - tube] : [(width - 80) / 2]
    for (const x of ends) {
      boxes.push({ x, y: top + tube, width: key === 'front' ? tube : 80, height: (floor - top - 2 * tube) * 0.55 })
      boxes.push({ x: x + 6, y: top + tube + (floor - top - 2 * tube) * 0.55, width: (key === 'front' ? tube : 80) - 12, height: (floor - top - 2 * tube) * 0.45, thin: true })
    }
    if (key === 'front') {
      for (const x of ends) boxes.push({ x: x - 5, y: floor - tube, width: tube + 10, height: tube })
      boxes.push({ x: start + tube, y: floor * 0.4, width: long('tie'), height: tube })
    } else boxes.push({ x: (width - foot) / 2, y: floor - tube, width: foot, height: tube })
  } else {
    const wheel = on === 'castors' ? 140 : 0
    const leg = floor - wheel - top - tube
    for (const x of [start, width - start - tube]) {
      boxes.push({ x, y: top + tube, width: tube, height: leg })
      if (wheel > 0) wheels.push({ x: x + tube / 2, y: floor - wheel / 2 })
    }
    if (key === 'side') boxes.push({ x: start + tube, y: floor * 0.62, width: inside - 2 * tube, height: tube })
  }
  return { key, width, boxes, wheels }
}
/** Both to one scale: beside each other by the columns, under each other by the share of the wider one. */
const wide = (view: View): number => view.width + room.start + room.end
const scale = computed(() => ({ '--columns': views.value.map((each) => `${wide(each)}fr`).join(' ') }))
const heightText = computed(() => {
  const [from, to] = props.frame.heights
  return to === undefined ? n(from) : t('erp.production.at.heightRange', { from: n(from), to: n(to) })
})
const alt = computed(() => t('erp.production.at.drawingAlt', { name: props.name, width: n(props.frame.width), depth: n(props.frame.depth), height: heightText.value }))
</script>

<template>
  <div class="sheet" role="img" :aria-label="alt" :style="scale">
    <figure v-for="each in views" :key="each.key" aria-hidden="true" :style="{ '--share': wide(each) / wide(views[0]!) }">
      <svg :viewBox="`${-room.start} ${-room.above} ${wide(each)} ${height + room.above + room.below}`">
        <line class="floor" :x1="-room.start" :x2="each.width + room.start" :y1="height" :y2="height" />
        <rect v-for="(box, index) in each.boxes" :key="index" :x="box.x" :y="box.y" :width="box.width" :height="box.height" :data-thin="box.thin || undefined" />
        <circle v-for="(wheel, index) in each.wheels" :key="index" :cx="wheel.x" :cy="wheel.y" r="62" />
        <g class="measure" font-size="72">
          <line x1="0" :x2="each.width" :y1="height + 110" :y2="height + 110" />
          <line x1="0" x2="0" :y1="height + 30" :y2="height + 140" /><line :x1="each.width" :x2="each.width" :y1="height + 30" :y2="height + 140" />
          <text :x="each.width / 2" :y="height + 215" text-anchor="middle">{{ n(each.width) }}</text>
          <template v-if="each.key === 'front'">
            <line :x1="each.width + 110" :x2="each.width + 110" y1="0" :y2="height" />
            <line :x1="each.width + 30" :x2="each.width + 140" y1="0" y2="0" /><line :x1="each.width + 30" :x2="each.width + 140" :y1="height" :y2="height" />
            <text :transform="`translate(${each.width + 215} ${height / 2}) rotate(-90)`" text-anchor="middle">{{ heightText }}</text>
          </template>
        </g>
      </svg>
      <figcaption>{{ t(each.key === 'front' ? 'erp.production.at.drawingFront' : 'erp.production.at.drawingSide') }}</figcaption>
    </figure>
  </div>
</template>

<style scoped>
.sheet { display: grid; grid-template-columns: var(--columns); gap: var(--ui-space-4) var(--ui-space-6); align-items: end; }
figure { margin: 0; }
svg { display: block; inline-size: 100%; }
rect, circle, line { fill: var(--ui-surface); stroke: var(--ui-ink); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
rect[data-thin] { fill: var(--ui-surface-2); }
.floor, .measure line { stroke: var(--ui-border-strong); stroke-width: 1; }
text { fill: var(--ui-ink); font-family: var(--ui-font-figures); }
figcaption { color: var(--ui-muted); font-size: var(--ui-text-sm); text-align: center; }
@media (max-width: 40rem) {
  .sheet { grid-template-columns: minmax(0, 1fr); }
  figure { inline-size: calc(100% * var(--share)); }
}
</style>
