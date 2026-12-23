<script setup lang="ts">
// Sparkline: the course of one number, without axes, for the slot of a StatusTile. One image with a
// sentence for a name: nothing to hover, nothing to focus. A figure to read off is a Chart.
import { computed } from 'vue'
import { segmentsOf, type ChartPoint, type ChartTone } from '../Chart/chart'

const props = withDefaults(defineProps<{
  /** Oldest first; null is a missing value: a gap, never 0. */
  values: (number | null)[]
  /** A whole sentence with the period and the latest value: all a screen reader hears of it. */
  label: string
  tone?: ChartTone | undefined
  /** The line's ground is 0 instead of its own lowest value. */
  zero?: boolean | undefined
}>(), { tone: 1 })

/** Room above and below the line in hundredths of the height, so the dot stays inside. */
const inset = 8

const runs = computed(() => segmentsOf(props.values))
const last = computed(() => runs.value.at(-1)?.at(-1))
const range = computed(() => {
  const known = runs.value.flat().map(point => point.value)
  return { low: props.zero ? Math.min(0, ...known) : Math.min(...known), high: Math.max(...known) }
})
const across = (point: ChartPoint): number => (props.values.length > 1 ? (point.index / (props.values.length - 1)) * 100 : 50)
/** From the top. Equal values draw a line through the middle. */
const down = (point: ChartPoint): number => {
  const { low, high } = range.value
  return high === low ? 50 : 100 - inset - ((point.value - low) / (high - low)) * (100 - 2 * inset)
}
const lines = computed(() => runs.value.filter(run => run.length > 1).map(run => run.map(point => `${across(point)},${down(point)}`).join(' ')))
const lone = computed(() => runs.value.filter(run => run.length === 1 && run[0] !== last.value).map(run => run[0]!))
</script>

<template>
  <span v-if="last" class="ui-sparkline" role="img" :aria-label="label" :data-tone="tone">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline v-for="(points, run) in lines" :key="run" :points="points" vector-effect="non-scaling-stroke" />
    </svg>
    <span v-for="point in [...lone, last]" :key="point.index" class="ui-sparkline__dot" :data-last="point === last || undefined" :style="{ left: `${across(point)}%`, top: `${down(point)}%` }" />
  </span>
</template>

<style scoped src="../Chart/Chart.tones.css"></style>
<style scoped>
.ui-sparkline { position: relative; display: block; width: 100%; height: var(--ui-space-8); }
.ui-sparkline svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ui-sparkline polyline { fill: none; stroke: currentColor; stroke-width: 2px; stroke-linejoin: round; stroke-linecap: round; }
.ui-sparkline__dot { position: absolute; width: 0.25rem; height: 0.25rem; border-radius: var(--ui-radius-pill); background: currentColor; transform: translate(-50%, -50%); }
.ui-sparkline__dot[data-last] { width: 0.375rem; height: 0.375rem; }
</style>
