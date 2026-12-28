<script setup lang="ts">
// Sparkline: the course of one number without axes, to stand beside that number. One image with a
// sentence for a name: nothing to hover, nothing to focus. A figure to read off is a Chart.
import { computed } from 'vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { segmentsOf, type ChartPoint, type ChartTone } from '../Chart/chart'

const props = withDefaults(defineProps<{
  /** Oldest first; null is a missing value: a gap, never 0. */
  values: (number | null)[]
  /** A whole sentence with the period and the latest value: all a screen reader hears of it. */
  label: string
  /** `bar` for counts per day, week or month. */
  type?: 'line' | 'bar' | undefined
  /** Left out, the course is grey and its latest value has the look's chart colour. */
  tone?: ChartTone | undefined
  /** The ground is 0 instead of the lowest value; bars always stand on 0. */
  zero?: boolean | undefined
  /** The same scale for all sparklines of a column. */
  range?: [low: number, high: number] | undefined
  /** An average or a target, as a dashed line. */
  level?: number | undefined
  /** The time it covers, written under its ends: "1 Dec", "today". Where no heading of a column says it. */
  ends?: readonly [first: string, last: string] | undefined
  /** `sm`: 7rem by 1.5rem, for a table cell or a line of text. */
  size?: 'sm' | 'md' | undefined
  loading?: boolean | undefined
}>(), { type: 'line', size: 'md' })

/** Room above and below a line in hundredths of the height, so the dot stays inside. */
const inset = 8

const runs = computed(() => segmentsOf(props.values))
const points = computed(() => runs.value.flat())
const last = computed(() => points.value.at(-1))
const scale = computed(() => {
  const all = [...points.value.map(point => point.value), ...(props.level === undefined ? [] : [props.level]), ...(props.zero || props.type === 'bar' ? [0] : [])]
  return props.range ? { low: props.range[0], high: props.range[1] } : { low: Math.min(...all), high: Math.max(...all) }
})
/** From the top. Equal values draw a line through the middle. */
const down = (value: number): number => {
  const { low, high } = scale.value
  const [top, bottom] = props.type === 'bar' ? [0, 100] : [inset, 100 - inset]
  if (high === low) return props.type === 'bar' ? 100 : 50
  return bottom - ((Math.min(high, Math.max(low, value)) - low) / (high - low)) * (bottom - top)
}
/** The latest value stands at the end, also when it is the only one. */
const across = (point: ChartPoint): number => (props.values.length > 1 ? (point.index / (props.values.length - 1)) * 100 : 100)
const lines = computed(() => runs.value.filter(run => run.length > 1).map(run => run.map(point => `${across(point)},${down(point.value)}`).join(' ')))
const lone = computed(() => runs.value.filter(run => run.length === 1 && run[0] !== last.value).map(run => run[0]!))
/** From the first bar at the start to the last one at the end, 28 hundredths of a band apart. */
const thick = computed(() => 72 / Math.max(1, props.values.length))
const bars = computed(() => points.value.filter(point => point.value !== 0).map((point) => {
  const [end, foot] = [down(point.value), down(0)]
  // A small count is still seen: 6 hundredths of the height at least.
  const height = Math.max(6, Math.abs(end - foot))
  return { point, x: props.values.length > 1 ? (point.index / (props.values.length - 1)) * (100 - thick.value) : 100 - thick.value, y: point.value > 0 ? foot - height : foot, height }
}))
/** Where 0 is, when it is asked for or values lie on both sides of it. */
const ground = computed(() => (props.zero || (scale.value.low < 0 && scale.value.high > 0) ? down(0) : undefined))
</script>

<template>
  <span v-if="loading || last" class="ui-sparkline" :role="loading ? undefined : 'img'" :aria-label="loading ? undefined : label" :data-size="size" :data-type="type">
    <span class="ui-sparkline__plot">
      <Skeleton v-if="loading" shape="rect" height="100%" />
      <template v-else-if="last">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line v-if="ground !== undefined" class="ui-sparkline__zero" x1="0" x2="100" :y1="ground" :y2="ground" vector-effect="non-scaling-stroke" />
          <template v-if="type === 'bar'"><rect v-for="bar in bars" :key="bar.point.index" :x="bar.x" :y="bar.y" :width="thick" :height="bar.height" :data-tone="tone ?? (bar.point === last ? 'main' : 'quiet')" /></template>
          <polyline v-for="(course, run) in type === 'line' ? lines : []" :key="run" :points="course" :data-tone="tone ?? 'quiet'" vector-effect="non-scaling-stroke" />
          <line v-if="level !== undefined" class="ui-sparkline__level" x1="0" x2="100" :y1="down(level)" :y2="down(level)" vector-effect="non-scaling-stroke" />
        </svg>
        <template v-if="type === 'line'">
          <span v-for="point in [...lone, last]" :key="point.index" class="ui-sparkline__dot" :data-last="point === last || undefined" :data-tone="tone ?? (point === last ? 'main' : 'quiet')" :style="{ left: `${across(point)}%`, top: `${down(point.value)}%` }" />
        </template>
      </template>
    </span>
    <span v-if="ends" class="ui-sparkline__ends"><span>{{ ends[0] }}</span><span>{{ ends[1] }}</span></span>
  </span>
</template>

<style scoped src="../Chart/Chart.tones.css"></style>
<style scoped>
.ui-sparkline { display: flex; flex-direction: column; gap: var(--ui-space-1); width: 100%; }
.ui-sparkline__plot { position: relative; display: block; flex: 1 0 2rem; }
.ui-sparkline[data-size="sm"] { display: inline-flex; width: 7rem; margin-block: -0.125rem; vertical-align: middle; }
.ui-sparkline[data-size="sm"] .ui-sparkline__plot { flex-basis: 1.5rem; }
/* The dot at the end stays inside the edge that text and cards stand on. */
.ui-sparkline[data-type="line"] .ui-sparkline__plot { margin-inline-end: 0.1875rem; }
/* The ground under a line, or the row of bars, not a slab. */
.ui-sparkline__plot > .ui-skeleton { position: absolute; inset: 0; border-radius: 0; clip-path: polygon(0 62%, 20% 48%, 40% 56%, 60% 32%, 80% 40%, 100% 18%, 100% 100%, 0 100%); }
.ui-sparkline[data-type="bar"] .ui-skeleton { mask: linear-gradient(90deg, black 72%, transparent 72%) 0 0 / 10% 100%; }
.ui-sparkline svg { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; overflow: visible; }
.ui-sparkline polyline { fill: none; stroke: currentColor; stroke-width: 0.09375rem; stroke-linejoin: round; stroke-linecap: round; }
.ui-sparkline rect { fill: currentColor; }
.ui-sparkline__zero { stroke: var(--ui-chart-grid); }
.ui-sparkline__level { stroke: var(--ui-ink-2); stroke-dasharray: 3 3; }
.ui-sparkline__dot { position: absolute; width: 0.25rem; height: 0.25rem; border-radius: var(--ui-radius-pill); background: currentColor; transform: translate(-50%, -50%); }
.ui-sparkline__dot[data-last] { width: 0.375rem; height: 0.375rem; }
/* Time runs from left to right on a right-to-left page too. */
.ui-sparkline__ends { display: flex; justify-content: space-between; gap: var(--ui-space-2); direction: ltr; font-size: var(--ui-text-xs); line-height: var(--ui-leading-tight); color: var(--ui-muted); white-space: nowrap; }
@media (forced-colors: active) {
  .ui-sparkline__zero, .ui-sparkline__level { stroke: CanvasText; }
  /* There a Skeleton is an outline: cut to a shape, two corners of it would be left. */
  .ui-sparkline .ui-sparkline__plot > .ui-skeleton { clip-path: none; mask: none; }
}
</style>
