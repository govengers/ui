<script setup lang="ts">
// TrendChart: one series over time as a line with its area, or as bars. No library: an SVG path and
// boxes. Pointer and arrow keys read a point; a hidden table carries every value, so the numbers
// never depend on seeing the mark.
import { computed, ref } from 'vue'
import { linePath, scaleTop } from './trend'

const props = withDefaults(defineProps<{
  /** Names the figure, "Revenue per month". */
  label: string
  /** Oldest first. */
  points: readonly { label: string; value: number }[]
  /** Shows a value; the plain number by default. */
  format?: ((value: number) => string) | undefined
  variant?: 'line' | 'bars' | undefined
  /** `chrome`: on a BrandPanel or another ground in the chrome colours. */
  tone?: 'surface' | 'chrome' | undefined
  /** Only the marks: no axis labels, for a small tile. The reading stays. */
  bare?: boolean | undefined
}>(), { format: (value: number) => String(value), variant: 'line', tone: 'surface' })

const active = ref<number>()
const top = computed(() => scaleTop(props.points.map(point => point.value)))
/** Up to eight bars say their value and period themselves; more would collide. */
const named = computed(() => props.variant === 'bars' && !props.bare && props.points.length <= 8)
const path = computed(() => linePath(props.points.map(point => point.value), top.value))
const current = computed(() => (active.value === undefined ? undefined : props.points[active.value]))
/** The horizontal place of a point in percent: bars sit in the middle of their slot, a line runs edge to edge. */
const x = (index: number): number => props.variant === 'bars'
  ? ((index + 0.5) / props.points.length) * 100
  : props.points.length < 2 ? 0 : (index / (props.points.length - 1)) * 100

function point(event: PointerEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const share = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1)
  const last = props.points.length - 1
  active.value = props.variant === 'bars' ? Math.min(Math.floor(share * props.points.length), last) : Math.round(share * last)
}
function step(event: KeyboardEvent): void {
  const last = props.points.length - 1
  const from = active.value ?? last
  const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key]
  if (to === undefined) return
  event.preventDefault()
  active.value = Math.min(Math.max(to, 0), last)
}
</script>

<template>
  <figure class="ui-trend" :data-tone="tone" :data-bare="bare || undefined" :data-variant="variant">
    <div
      v-if="points.length > 0" class="ui-trend__plot" tabindex="0" role="group" :aria-label="label"
      @pointermove="point" @pointerdown="point" @pointerleave="active = undefined" @focus="active ??= points.length - 1" @blur="active = undefined" @keydown="step"
    >
      <svg v-if="variant === 'line'" class="ui-trend__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path :d="`${path} L100 100 L0 100 Z`" class="ui-trend__area" />
        <path :d="path" class="ui-trend__line" vector-effect="non-scaling-stroke" />
      </svg>
      <div v-else class="ui-trend__bars" aria-hidden="true">
        <span v-for="(item, index) in points" :key="item.label" class="ui-trend__bar" :data-active="index === active || undefined" :style="{ height: `${(Math.max(item.value, 0) / top) * 100}%` }"><span v-if="named" class="ui-trend__value">{{ format(item.value) }}</span></span>
      </div>
      <template v-if="current && active !== undefined">
        <template v-if="variant === 'line'">
          <span class="ui-trend__rule" :style="{ left: `${x(active)}%` }" />
          <span class="ui-trend__dot" :style="{ left: `${x(active)}%`, bottom: `${(Math.max(current.value, 0) / top) * 100}%` }" />
        </template>
        <output class="ui-trend__tip" :data-side="x(active) > 50 ? 'left' : 'right'" :style="{ left: `${x(active)}%` }"><strong>{{ format(current.value) }}</strong> {{ current.label }}</output>
      </template>
    </div>
    <div v-if="named" class="ui-trend__axis" data-each aria-hidden="true"><span v-for="item in points" :key="item.label">{{ item.label }}</span></div>
    <div v-else-if="!bare && points.length > 1" class="ui-trend__axis" aria-hidden="true"><span>{{ points[0]!.label }}</span><span>{{ points[points.length - 1]!.label }}</span></div>
    <table class="ui-visually-hidden">
      <caption>{{ label }}</caption>
      <tbody><tr v-for="item in points" :key="item.label"><th scope="row">{{ item.label }}</th><td>{{ format(item.value) }}</td></tr></tbody>
    </table>
  </figure>
</template>

<style scoped>
.ui-trend { --_mark: var(--ui-chart); --_ground: var(--ui-surface); --_muted: var(--ui-muted); --_ink: var(--ui-ink); position: relative; display: flex; flex-direction: column; gap: var(--ui-space-2); height: 14rem; margin: 0; }
.ui-trend[data-tone="chrome"] { --_mark: var(--ui-on-chrome); --_ground: var(--ui-chrome); --_muted: var(--ui-on-chrome); --_ink: var(--ui-on-chrome); }
.ui-trend[data-bare] { height: 5rem; }
.ui-trend__plot { container-type: inline-size; position: relative; flex: 1; min-height: 0; border-bottom: var(--ui-border-width) solid color-mix(in srgb, var(--_muted) 45%, var(--_ground)); touch-action: pan-y; }
.ui-trend[data-tone="chrome"] .ui-trend__plot:focus-visible { outline-color: var(--ui-on-chrome); }
.ui-trend__svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ui-trend__line { fill: none; stroke: var(--_mark); stroke-width: 2px; stroke-linejoin: round; }
.ui-trend__area { fill: color-mix(in srgb, var(--_mark) 14%, transparent); }
.ui-trend__bars { position: absolute; inset: 0; display: flex; align-items: flex-end; gap: max(2px, 2.4cqi); }
/* Rounded at the data end only, never more than the preset's own small radius. */
.ui-trend__bar { position: relative; flex: 1; min-width: 0; max-width: 4rem; margin-inline: auto; min-height: 1px; background: var(--_mark); border-radius: min(var(--ui-radius-sm), var(--ui-space-1)) min(var(--ui-radius-sm), var(--ui-space-1)) 0 0; }
.ui-trend__bars:has([data-active]) .ui-trend__bar:not([data-active]) { opacity: 0.45; }
.ui-trend__rule { position: absolute; inset-block: 0; width: 1px; background: color-mix(in srgb, var(--_muted) 60%, var(--_ground)); pointer-events: none; }
.ui-trend__dot { position: absolute; width: var(--ui-space-3); height: var(--ui-space-3); background: var(--_mark); border: 2px solid var(--_ground); border-radius: var(--ui-radius-pill); transform: translate(-50%, 50%); pointer-events: none; }
.ui-trend__tip { position: absolute; top: 0; margin-inline: var(--ui-space-2); padding: var(--ui-space-1) var(--ui-space-2); background: var(--ui-raised); color: var(--ui-ink); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-sm); box-shadow: var(--ui-shadow-md); font-size: var(--ui-text-xs); white-space: nowrap; pointer-events: none; }
.ui-trend__tip[data-side="left"] { transform: translateX(calc(-100% - var(--ui-space-4))); }
/* Above its bar; the plot keeps a line of room for the tallest. */
.ui-trend__value { position: absolute; inset: auto -1rem 100%; padding-bottom: var(--ui-space-1); color: var(--_ink); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); text-align: center; white-space: nowrap; }
.ui-trend__plot:has(.ui-trend__value) { margin-top: var(--ui-space-6); }
.ui-trend__axis[data-each] > span { flex: 1; overflow: hidden; text-align: center; text-overflow: ellipsis; }
.ui-trend__axis { display: flex; justify-content: space-between; color: var(--_muted); font-size: var(--ui-text-xs); }
</style>
