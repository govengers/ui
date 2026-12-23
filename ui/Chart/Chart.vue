<script setup lang="ts">
// Chart: lines, or stacked bars, over ordered categories (D116). The plot is one slider whose value
// is the category being read; the same numbers stand below in a table. Every position is a
// percentage, so nothing is measured and no text is scaled.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Skeleton from '../Skeleton/Skeleton.vue'
import { labelled, segmentsOf, stepOf, ticks, type ChartCategory, type ChartPoint, type ChartSeries } from './chart'

const props = withDefaults(defineProps<{
  /** Measure and period, "Orders per day, last 30 days": names the plot and the table. */
  label: string
  type: 'line' | 'bar'
  categories: ChartCategory[]
  series: ChartSeries[]
  format: (value: number) => string
  /** For the axis when `format` is long: "€10k" for "€10,000.00". */
  tickFormat?: ((value: number) => string) | undefined
  /** Counts: no axis step below 1. */
  whole?: boolean | undefined
  /** The plot's height, a CSS length. */
  height?: string | undefined
  loading?: boolean | undefined
}>(), { height: '12rem' })

defineSlots<{ empty?: () => unknown }>()

const { t } = useI18n()
const plot = ref<HTMLElement | null>(null)
/** The category last read, by key, so a push that adds a day does not move the reading. */
const readKey = ref<string>()
const open = ref(false)

const count = computed(() => props.categories.length)
const at = (series: ChartSeries, index: number): number | null => series.values[index] ?? null
const known = computed(() => props.series.some(series => props.categories.some((_, index) => at(series, index) !== null)))
const highest = computed(() => Math.max(0, ...props.categories.map((_, index) => {
  const values = props.series.map(series => at(series, index) ?? 0)
  return props.type === 'bar' ? values.reduce((sum, value) => sum + value, 0) : Math.max(...values)
})))
const scale = computed(() => ticks(highest.value, props.whole))
const top = computed(() => scale.value.at(-1)!)
/** The middle of a category's band, from the left. */
const across = (index: number): number => ((index + 0.5) / count.value) * 100
const up = (value: number): number => (Math.max(0, value) / top.value) * 100

const lines = computed(() => props.type === 'bar' ? [] : props.series.map((series) => {
  const runs = segmentsOf(props.categories.map((_, index) => at(series, index)))
  const last = runs.at(-1)?.at(-1)
  return {
    series,
    paths: runs.filter(run => run.length > 1).map(run => run.map(point => `${across(point.index)},${100 - up(point.value)}`).join(' ')),
    // A value between two gaps has no line, so its dot is all there is of it.
    dots: [...runs.filter(run => run.length === 1).map(run => run[0]!), ...(last && runs.at(-1)!.length > 1 ? [last] : [])],
  }
}))
const dashed = (series: ChartSeries): boolean => props.type === 'line' && (series.dashed ?? (typeof series.tone === 'number' && series.tone > 3))
const place = (point: ChartPoint) => ({ left: `${across(point.index)}%`, bottom: `${up(point.value)}%` })

/** Two sets of labels, one per container width; the band keeps a long label off its neighbour. */
const axes = computed(() => ([['wide', 8], ['narrow', 4]] as const).map(([width, max]) => {
  const indices = labelled(count.value, max)
  return { width, indices, band: `${100 / Math.max(1, indices.length)}%` }
}))

const index = computed<number>((before = 0) => {
  const latest = count.value - 1
  if (readKey.value === undefined) return latest
  const found = props.categories.findIndex(category => category.key === readKey.value)
  // A category that a push dropped leaves the reading in its place, not at the other end of the plot.
  return found < 0 ? Math.min(latest, Math.max(0, before)) : found
})
const say = (value: number | null): string => (value === null ? t('ui.chartNoValue') : props.format(value))
const reading = computed(() => props.categories[index.value])
const valueText = computed(() => `${reading.value?.label}: ${props.series.map(series => `${series.label} ${say(at(series, index.value))}`).join(', ')}`)

function read(next: number) {
  readKey.value = props.categories[next]?.key
  open.value = true
}

function onPointer(event: PointerEvent) {
  const box = plot.value!.getBoundingClientRect()
  if (box.width > 0) read(Math.min(count.value - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * count.value))))
}

// A finger leaves the plot when it lifts: the reading stays, and the focus makes the next tap elsewhere end it.
function onUp(event: PointerEvent) {
  if (event.pointerType === 'touch') plot.value?.focus({ preventScroll: true })
}

// Keyboard focus, or a click, holds the reading until blur or Escape.
function onLeave() {
  if (document.activeElement !== plot.value) open.value = false
}

function onKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const next = stepOf(event.key, index.value, count.value)
  if (next === undefined) return
  event.preventDefault()
  read(next)
}

// On the document: a reading opened by the mouse has no focus. Cancelled, so a dialog under it stays for the next Escape.
function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  open.value = false
}
const listen = (on: boolean) => on ? document.addEventListener('keydown', onEscape, true) : document.removeEventListener('keydown', onEscape, true)
watch(open, listen)
watch(known, () => (open.value = false))
onBeforeUnmount(() => listen(false))
</script>

<template>
  <div class="ui-chart" :data-type="type" :data-state="loading && known ? 'refreshing' : undefined" :aria-busy="loading || undefined">
    <ul v-if="series.length > 1" class="ui-chart__legend">
      <li v-for="entry in series" :key="entry.key" class="ui-chart__name"><span class="ui-chart__key" :data-tone="entry.tone" :data-dashed="dashed(entry) || undefined" />{{ entry.label }}</li>
    </ul>

    <div v-if="known" class="ui-chart__frame">
      <div class="ui-chart__y" aria-hidden="true"><span v-for="tick in scale" :key="tick">{{ (tickFormat ?? format)(tick) }}</span></div>
      <div
        ref="plot" class="ui-chart__plot" :style="{ height }"
        role="slider" tabindex="0" :aria-label="label" aria-valuemin="1" :aria-valuemax="count" :aria-valuenow="index + 1" :aria-valuetext="valueText"
        @pointermove="onPointer" @pointerdown="onPointer" @pointerup="onUp" @pointerleave="onLeave" @pointercancel="open = false"
        @focus="open = true" @blur="open = false" @keydown="onKey"
      >
        <span v-for="tick in scale" :key="tick" class="ui-chart__grid" :style="{ bottom: `${up(tick)}%` }" />
        <span v-if="open" class="ui-chart__cursor" :style="{ left: `${across(index)}%`, width: type === 'bar' ? `${100 / count}%` : undefined }" />

        <!-- Everything else in the plot is placed from the left, so the columns run that way in every script. -->
        <div v-if="type === 'bar'" class="ui-chart__columns" dir="ltr">
          <div v-for="(category, position) in categories" :key="category.key" class="ui-chart__column">
            <template v-for="entry in series" :key="entry.key">
              <span v-if="(at(entry, position) ?? 0) > 0" class="ui-chart__bar" :data-tone="entry.tone" :style="{ height: `${up(at(entry, position)!)}%` }" />
            </template>
          </div>
        </div>
        <template v-else>
          <svg class="ui-chart__lines" viewBox="0 0 100 100" preserveAspectRatio="none">
            <g v-for="line in lines" :key="line.series.key" :data-tone="line.series.tone" :data-dashed="dashed(line.series) || undefined">
              <polyline v-for="(points, run) in line.paths" :key="run" :points="points" vector-effect="non-scaling-stroke" />
            </g>
          </svg>
          <template v-for="line in lines" :key="line.series.key">
            <span v-for="point in line.dots" :key="point.index" class="ui-chart__dot" :data-tone="line.series.tone" :style="place(point)" />
            <span v-if="open && at(line.series, index) !== null" class="ui-chart__dot" :data-tone="line.series.tone" :style="place({ index, value: at(line.series, index)! })" />
          </template>
        </template>

        <div v-if="open" class="ui-chart__tip" :data-side="across(index) > 50 ? 'start' : 'end'" :style="across(index) > 50 ? { right: `${100 - across(index)}%` } : { left: `${across(index)}%` }" aria-hidden="true">
          <strong>{{ reading?.label }}</strong>
          <span v-for="entry in series" :key="entry.key" class="ui-chart__row">
            <span class="ui-chart__name"><span class="ui-chart__key" :data-tone="entry.tone" :data-dashed="dashed(entry) || undefined" />{{ entry.label }}</span><b>{{ say(at(entry, index)) }}</b>
          </span>
        </div>
      </div>
      <div class="ui-chart__x" aria-hidden="true">
        <template v-for="axis in axes" :key="axis.width">
          <span v-for="position in axis.indices" :key="position" :data-width="axis.width" :style="{ left: `${across(position)}%`, maxWidth: axis.band }">{{ categories[position]!.short ?? categories[position]!.label }}</span>
        </template>
      </div>
    </div>
    <!-- The same frame with an empty axis line, so the plot that replaces the placeholder moves nothing. -->
    <div v-else class="ui-chart__frame">
      <Skeleton v-if="loading" class="ui-chart__instead" shape="rect" :height="height" />
      <div v-else class="ui-chart__instead ui-chart__empty" :style="{ minHeight: height }"><slot name="empty">{{ t('ui.chartEmpty') }}</slot></div>
      <div class="ui-chart__x" aria-hidden="true" />
    </div>

    <details v-if="known" class="ui-chart__data">
      <summary :aria-label="`${t('ui.chartTable')}: ${label}`">{{ t('ui.chartTable') }}</summary>
      <div class="ui-chart__scroll" role="region" tabindex="0" :aria-label="label">
        <table>
          <thead><tr><th scope="col">{{ t('ui.chartCategory') }}</th><th v-for="entry in series" :key="entry.key" scope="col">{{ entry.label }}</th></tr></thead>
          <tbody>
            <tr v-for="(category, position) in categories" :key="category.key">
              <th scope="row">{{ category.label }}</th><td v-for="entry in series" :key="entry.key">{{ say(at(entry, position)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
    <div v-else class="ui-chart__data" aria-hidden="true" />
  </div>
</template>

<style scoped src="./Chart.tones.css"></style>
<style scoped src="./Chart.css"></style>
