<script setup lang="ts">
// The marks of a Chart: bars, lines with their wash, outlines and dots, placed in percent by the
// numbers `places` holds. It draws what it is given and knows neither the scale nor the pointer.
import { computed } from 'vue'
import { placeName, segmentsOf, sumsOf, valueAt, type ChartCategory, type ChartPoint, type ChartTone, type DrawnSeries } from './chart'

const props = defineProps<{
  categories: readonly ChartCategory[]
  series: readonly DrawnSeries[]
  /** Percent from the bottom, by `placeName`. */
  places: ReadonlyMap<string, number>
  /** The zero line, in percent from the bottom. */
  zero: number
  /** The middle of a category from the left, in percent. */
  across: (index: number) => number
  grouped?: boolean | undefined
  /** The category being read. */
  reading?: number | undefined
  /** The one category that counts; the others step back. */
  highlight?: string | undefined
  /** The key of the one series somebody follows; the others step back. */
  followed?: string | undefined
  /** Texts at the ends of the bars. */
  values?: readonly { index: number; lane: number; text: string; place: number; under: boolean; key: boolean; read: boolean }[] | undefined
}>()

const back = (key: string): boolean | undefined => (props.followed !== undefined && props.followed !== key) || undefined
const place = (series: DrawnSeries, index: number, foot = false): number => props.places.get(placeName(series.key, props.categories[index]!.key, foot)) ?? props.zero
const toneOf = (series: DrawnSeries, value: number): ChartTone => (value < 0 && series.below ? series.below : series.tone)
const bars = computed(() => props.series.filter(entry => entry.draw === 'bar' && !entry.compare))
const outlines = computed(() => props.series.filter(entry => entry.draw === 'bar' && entry.compare))
/** From one place to another, held at the end where a value begins: the least height of a small one grows away from there. */
const boxAt = (from: number, to: number, under: boolean) => ({ [under ? 'top' : 'bottom']: `${under ? 100 - from : from}%`, height: `${Math.abs(to - from)}%` })
/** One lane holds a whole stack; side by side each series has its own. */
const lanes = computed(() => (props.grouped ? bars.value.map(entry => [entry]) : [bars.value]))

function boxesOf(lane: readonly DrawnSeries[], index: number) {
  const found = lane.flatMap((series) => {
    const value = valueAt(series, index)
    return value === null || value === 0 ? [] : [{ series, value, from: place(series, index, true), to: place(series, index) }]
  })
  const last = { up: found.filter(each => each.value > 0).at(-1), down: found.filter(each => each.value < 0).at(-1) }
  return found.map((each) => {
    // The side it is drawn on: on its way from a shortage to a surplus a bar goes through 0 and is a shortage until then.
    const under = each.to === each.from ? each.value < 0 : each.to < each.from
    return {
      key: each.series.key, tone: under && each.series.below ? each.series.below : each.series.tone, under,
      end: each === last.up || each === last.down, foot: Math.abs(each.from - props.zero) < 0.01, style: boxAt(each.from, each.to, under),
    }
  })
}
/** Where a stack lacks a part nobody knows: it is open at the top, or it would look like a small sum. */
const sums = computed(() => (props.grouped || bars.value.length < 2 ? [] : sumsOf(bars.value, props.categories.length)))
function openAt(index: number): string | undefined {
  const known = bars.value.filter(series => valueAt(series, index) !== null)
  return sums.value[index] === null && known.length > 0 ? `${Math.max(props.zero, ...known.map(series => place(series, index)))}%` : undefined
}
const bands = computed(() => props.categories.map((category, index) => ({
  key: category.key,
  mark: props.highlight === category.key,
  quiet: props.highlight !== undefined && props.highlight !== category.key,
  lanes: lanes.value.map(lane => boxesOf(lane, index)),
  open: openAt(index),
  // An outline that hugs its bar says nothing: only what would change is drawn.
  outlines: outlines.value.flatMap((series) => {
    const value = valueAt(series, index)
    if (value === null || (value === bars.value.reduce((sum, bar) => sum + (valueAt(bar, index) ?? 0), 0))) return []
    const end = place(series, index)
    return [{ key: series.key, under: end < props.zero, style: boxAt(props.zero, end, end < props.zero) }]
  }),
})))

const step = computed(() => 100 / Math.max(1, props.categories.length))
/** The middle of a bar: of its band, or of its place among those side by side, as wide as ChartMarks.css makes them. */
const laneAt = (index: number, lane: number): string => (lanes.value.length === 1 ? `${props.across(index)}%` : `calc(${props.across(index)}% + ${lane - (lanes.value.length - 1) / 2} * min(${(0.72 * step.value) / lanes.value.length}%, 2.25rem))`)
const text = (points: readonly [number, number][]): string => points.map(([x, y]) => `${+x.toFixed(3)},${+(100 - y).toFixed(3)}`).join(' ')
/** A step holds its value over the whole band of its category, a line goes from middle to middle. */
function courseOf(series: DrawnSeries, run: readonly ChartPoint[]): [number, number][] {
  return run.flatMap(({ index }): [number, number][] => {
    const [x, y] = [props.across(index), place(series, index)]
    return series.draw === 'step' ? [[x - step.value / 2, y], [x + step.value / 2, y]] : [[x, y]]
  })
}
const lines = computed(() => props.series.filter(entry => entry.draw !== 'bar').map((series) => {
  const runs = segmentsOf(props.categories.map((_, index) => valueAt(series, index)))
  const courses = runs.filter(run => run.length > 1 || series.draw === 'step').map(run => courseOf(series, run))
  const last = runs.at(-1)?.at(-1)
  // Above and below zero in two tones: two windows on the same drawing.
  const slices = series.below !== undefined && props.zero > 0.01
    ? [{ tone: series.tone, top: 0, height: 100 - props.zero }, { tone: series.below, top: 100 - props.zero, height: props.zero }]
    : [{ tone: series.tone, top: 0, height: 100 }]
  return {
    series, slices, whole: slices.length === 1,
    paths: courses.map(text),
    washes: series.draw === 'area' ? courses.map(course => text([[course[0]![0], props.zero], ...course, [course.at(-1)![0], props.zero]])) : [],
    // A value between two gaps has no line, so its dot is all there is of it.
    dots: [
      ...(series.draw === 'step' ? [] : runs.filter(run => run.length === 1 && (run[0] !== last || series.compare)).map(run => run[0]!)),
      ...(last && !series.compare && !(series.draw === 'step' && runs.at(-1)!.length > 1) ? [last] : []),
    ],
  }
}))
const read = computed(() => props.reading === undefined ? [] : lines.value.flatMap(({ series }) => {
  const value = valueAt(series, props.reading!)
  return value === null ? [] : [{ series, index: props.reading!, value }]
}))
/** All values stand or none: each by its own width left out the longest, which are the worst months. */
const widest = computed(() => Math.max(0, ...(props.values ?? []).map(({ text }) => text.length)))
const at = (series: DrawnSeries, point: ChartPoint) => ({ left: `${props.across(point.index)}%`, bottom: `${place(series, point.index)}%` })
</script>

<template>
  <div class="ui-chart-marks">
    <template v-if="bars.length > 0 || outlines.length > 0">
      <div v-for="(band, index) in bands" :key="band.key" class="ui-chart-marks__band" :data-mark="band.mark || undefined" :data-quiet="band.quiet || undefined" :style="{ left: `${across(index)}%`, width: `${step}%` }">
        <div class="ui-chart-marks__lanes" :style="{ '--ui-chart-lanes': lanes.length }">
          <div v-for="(lane, position) in band.lanes" :key="position" class="ui-chart-marks__lane">
            <span v-for="box in lane" :key="box.key" class="ui-chart-marks__bar" :data-tone="box.tone" :data-under="box.under || undefined" :data-end="box.end || undefined" :data-foot="box.foot || undefined" :data-back="back(box.key)" :style="box.style" />
          </div>
          <span v-if="band.open" class="ui-chart-marks__open" :style="{ bottom: band.open }" />
          <span v-for="box in band.outlines" :key="box.key" class="ui-chart-marks__outline" :data-under="box.under || undefined" :style="box.style" />
        </div>
      </div>
      <span
        v-for="value in values" :key="`${categories[value.index]!.key}-${value.lane}`" class="ui-chart-marks__value" :data-under="value.under || undefined" :data-key="value.key || undefined" :data-read="value.read || undefined"
        :style="{ left: laneAt(value.index, value.lane), bottom: `${value.place}%`, '--ui-chart-count': lanes.length > 1 ? categories.length * lanes.length / 0.72 : categories.length, '--ui-chart-chars': widest }"
      >{{ value.text }}</span>
    </template>

    <template v-for="line in lines" :key="line.series.key">
      <svg
        v-for="slice in line.slices" :key="slice.top" class="ui-chart-marks__line" :data-tone="slice.tone" :data-dashed="line.series.dashed || undefined" :data-compare="line.series.compare" :data-whole="line.whole || undefined" :data-back="back(line.series.key)" :data-followed="followed === line.series.key || undefined"
        :viewBox="`0 ${slice.top} 100 ${slice.height}`" preserveAspectRatio="none" :style="{ top: `${slice.top}%`, height: `${slice.height}%` }"
      >
        <polygon v-for="(points, run) in line.washes" :key="`wash-${run}`" :points="points" />
        <polyline v-for="(points, run) in line.paths" :key="run" :points="points" vector-effect="non-scaling-stroke" />
      </svg>
    </template>
    <template v-for="line in lines" :key="line.series.key">
      <span v-for="point in line.dots" :key="point.index" class="ui-chart-marks__dot" :data-tone="toneOf(line.series, point.value)" :data-back="back(line.series.key)" :style="at(line.series, point)" />
    </template>
    <span v-for="point in read" :key="point.series.key" class="ui-chart-marks__dot" data-read :data-tone="toneOf(point.series, point.value)" :data-back="back(point.series.key)" :style="at(point.series, point)" />
  </div>
</template>

<style scoped src="./Chart.tones.css"></style>
<style scoped src="./ChartMarks.css"></style>
