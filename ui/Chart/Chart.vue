<script setup lang="ts">
// Chart: lines, areas, steps or bars over ordered categories (D116). Over the plot lies one native slider
// whose value is the category being read; what is read stands above it, never over the marks, and the
// same numbers stand below in a table. Every position is a percentage, so nothing is measured.
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { useKeptFocus } from '../focus'
import ChartMarks from './ChartMarks.vue'
import ChartReading, { type ReadLine } from './ChartReading.vue'
import ChartTable from './ChartTable.vue'
import { apart, drawnSeries, fitting, labelled, placeName, segmentsOf, spanOf, stacksOf, sumsOf, ticks, valueAt, type ChartCategory, type ChartGap, type ChartMark, type ChartSeries, type ChartType } from './chart'
import { useGlide } from './glide'
import { useReading } from './reading'

const props = withDefaults(defineProps<{
  /** Measure and period, "Orders per day, last 30 days": names the plot and the table. */
  label: string
  type: ChartType
  categories: ChartCategory[]
  series: ChartSeries[]
  format: (value: number) => string
  /** For the axis, or over the bars with `values`, when `format` is long: "€10k" for "€10,000.00". `top` is true for the highest line, where a unit is enough once. */
  tickFormat?: ((value: number, top: boolean) => string) | undefined
  /** `sm` beside other things, `figure` for the one wide chart that leads a page. */
  size?: 'sm' | 'md' | 'figure' | undefined
  /** The plot's height when no size fits, a CSS length. */
  height?: string | undefined
  /** Several series of bars side by side; without it they stack. */
  grouped?: boolean | undefined
  /** Counts: no axis step below 1. */
  whole?: boolean | undefined
  /** Lines only: the scale runs from the lowest to the highest value, not from 0. */
  fit?: boolean | undefined
  /** Bars only: each says its value, and the axis goes. */
  values?: boolean | undefined
  /** "Today" at a category, "Minimum" at a value. */
  marks?: ChartMark[] | undefined
  /** The distance between two series at a category, drawn as a bracket with its words. */
  gap?: ChartGap | undefined
  /** The key of the one category that counts; the other bars step back. */
  highlight?: string | undefined
  /** `v-model:picked`: a press or Enter chooses a category; `null` for none yet. */
  picked?: string | null | undefined
  /** What stands above the plot while nobody reads: the total of the period. Without it, the latest category. */
  rest?: { label: string; value: string } | undefined
  /** The kind of category for the head of the table, "Day". */
  by?: string | undefined
  /** `chrome`: on a BrandPanel or another ground in the chrome colours, one series only. */
  ground?: 'surface' | 'chrome' | undefined
  loading?: boolean | undefined
  /** A sentence for a person; the numbers that are there stay. */
  error?: string | undefined
}>(), { size: 'md', ground: 'surface' })
const emit = defineEmits<{ 'update:picked': [key: string]; retry: [] }>()
const slots = defineSlots<{
  empty?: () => unknown
  /** After the value that is read and its category: a link to the rows behind it. */
  reading?: (scope: { category: ChartCategory }) => unknown
  /** Under the axis and exactly as wide as the plot: what lasts from one category to another. `across(2)` is where the third stands, in percent. */
  under?: (scope: { across: (index: number) => number }) => unknown
}>()

const { t } = useI18n()
const root = ref<HTMLElement | null>(null)
const plot = ref<HTMLElement | null>(null)
const slider = ref<HTMLInputElement | null>(null)
const above = ref<HTMLElement | null>(null)
useKeptFocus(root, () => slider.value)
const hint = useId()

const count = computed(() => props.categories.length)
const all = computed(() => drawnSeries(props.series, props.type))
/** What the others will be held against once there is something to compare: it has no values yet, and its name has its room. */
const coming = computed(() => all.value.filter(entry => entry.compare && entry.values.every(value => value === null)))
const drawn = computed(() => all.value.filter(entry => !coming.value.includes(entry)))
const own = computed(() => drawn.value.filter(entry => !entry.compare))
const bars = computed(() => drawn.value.filter(entry => entry.draw === 'bar'))
const known = computed(() => props.series.some(series => props.categories.some((_, index) => valueAt(series, index) !== null)))
const say = (value: number | null): string => (value === null ? t('ui.chartNoValue') : props.format(value))

// The scale: everything that is drawn is in it, 0 too unless lines ask for a fit.
const stacks = computed(() => stacksOf(bars.value, count.value, props.grouped))
const levels = computed(() => (props.marks ?? []).flatMap(mark => ('value' in mark ? [mark] : [])))
const extremes = computed(() => {
  const all = [...drawn.value.flatMap(series => props.categories.flatMap((_, index) => stacks.value.get(series.key)?.[index]?.to ?? valueAt(series, index) ?? [])), ...levels.value.map(mark => mark.value)]
  return { low: Math.min(...all), high: Math.max(...all) }
})
const flat = computed(() => props.size === 'sm' || parseFloat(props.height?.endsWith('rem') ? props.height : '12') < 9)
const scale = computed(() => ticks(extremes.value.high, { low: extremes.value.low, whole: props.whole, most: flat.value ? 3 : 5, fit: props.fit && bars.value.length === 0 }))
const up = (value: number): number => ((value - scale.value[0]!) / (scale.value.at(-1)! - scale.value[0]!)) * 100
const zero = computed(() => Math.min(100, Math.max(0, up(0))))

/** Lines run from edge to edge; bars and steps fill the band of their category. */
const edges = computed(() => drawn.value.every(entry => entry.draw === 'line' || entry.draw === 'area') && count.value > 1)
const across = (index: number): number => (edges.value ? index / (count.value - 1) : (index + 0.5) / Math.max(1, count.value)) * 100

const target = computed(() => ({
  keys: props.categories.map(category => category.key),
  places: new Map(drawn.value.flatMap(series => props.categories.flatMap((category, index): [string, number][] => {
    const bar = stacks.value.get(series.key)?.[index]
    const value = bar ? bar.to : valueAt(series, index)
    if (value === null) return []
    return [[placeName(series.key, category.key), up(value)], ...(bar ? [[placeName(series.key, category.key, true), up(bar.from)] as [string, number]] : [])]
  }))),
}))
const { places, behind, scene } = useGlide(() => target.value, () => plot.value)

// The axis names its first and its last category and the marked ones; how many between them fit is a question of the width.
const marked = computed(() => (props.marks ?? []).flatMap(mark => ('at' in mark ? props.categories.findIndex(category => category.key === mark.at) : [])))
const long = computed(() => Math.max(1, ...props.categories.map(category => (category.short ?? category.label).length)))
/** The days this chart is about, the most important first: marked, measured, picked. */
const about = computed(() => [...marked.value, ...[props.gap?.at, props.picked, props.highlight].map(key => props.categories.findIndex(category => category.key === key))])
/** The last label ends with the plot: on a line, whose last point is there, and on steps whose bands are narrower than a label. */
const closing = computed(() => edges.value || (bars.value.length === 0 && count.value > fitting(24, long.value)))
const axis = computed(() => {
  const sets = ([['xl', 56], ['lg', 36], ['md', 24], ['sm', 18], ['xs', 15]] as const).map(([name, rem]) => [name, labelled(count.value, fitting(rem, long.value), about.value)] as const)
  return [...new Set(sets.flatMap(([, indices]) => indices))].map(index => ({ index, at: sets.filter(([, indices]) => indices.includes(index)).map(([name]) => name).join(' ') }))
})
const moments = computed(() => (props.marks ?? []).flatMap((mark) => {
  const index = 'at' in mark ? props.categories.findIndex(category => category.key === mark.at) : -1
  // Where every course is a step, a day begins at the left of its band, and that is where it steps.
  return index < 0 ? [] : [{ index, label: mark.label, left: own.value.every(entry => entry.draw === 'step') ? (index / count.value) * 100 : across(index) }]
}))
/** From one series to the other; it glides along with them. Nothing where one of them has no value, or both the same. */
const bracket = computed(() => {
  if (!props.gap) return undefined
  const { at, from, to, label } = props.gap
  const index = props.categories.findIndex(category => category.key === at)
  const [low, high] = [from, to].map(key => places.value.get(placeName(key, at))).sort((a, b) => (a ?? 0) - (b ?? 0))
  return index < 0 || low === undefined || high === undefined || high === low ? undefined : { index, label, left: across(index), low, height: high - low }
})

// Reading. It rests on what was picked, else on the latest category the first series knows.
const rest = computed(() => {
  const chosen = props.categories.findIndex(category => category.key === props.picked)
  if (chosen >= 0) return chosen
  const last = segmentsOf(own.value[0]?.values.slice(0, count.value) ?? []).at(-1)?.at(-1)
  return last?.index ?? count.value - 1
})
const choose = (index: number): void => emit('update:picked', props.categories[index]!.key)
const { open, index, shown, touched, on, onLeave } = useReading({
  slider, keys: () => target.value.keys, rest: () => rest.value, edges: () => edges.value, known: () => known.value,
  pick: () => (props.picked === undefined ? undefined : choose),
  beside: () => above.value, holds: () => slots.reading !== undefined,
})
/** What stands out in the plot: what is read, else among lines what was picked. A bar says that by its own colour. */
const stands = computed(() => {
  if (open.value) return index.value
  const chosen = own.value.some(entry => entry.draw === 'bar') ? -1 : props.categories.findIndex(category => category.key === props.picked)
  return chosen < 0 ? undefined : chosen
})
const totals = computed(() => (own.value.length > 1 && !props.grouped && own.value.every(entry => entry.draw === 'bar') ? sumsOf(own.value, count.value) : undefined))
const sayTotal = (at: number): string => { const total = totals.value?.[at] ?? null; return total === null ? t('ui.chartIncomplete') : props.format(total) }
/** A series says nothing before it begins and after it ends, and a forecast nothing where it leaves the line it goes on from. */
const spans = computed(() => new Map(drawn.value.map(entry => [entry.key, spanOf(entry, count.value)])))
const silent = (entry: (typeof drawn.value)[number], at: number): boolean => {
  const span = spans.value.get(entry.key)
  if (!span || at < span.first || at > span.last) return true
  return entry.dashed && at === span.first && own.value.some(other => other.key !== entry.key && (spans.value.get(other.key)?.last === at || (other.tone === entry.tone && !other.dashed)) && valueAt(other, at) === valueAt(entry, at))
}
/** What lies under zero may have a tone of its own, at the name too. */
const toneAt = (entry: (typeof drawn.value)[number], value: number | null) => (entry.below !== undefined && value !== null && value < 0 ? entry.below : entry.tone)
const reads = (at: number): ReadLine[] => [
  ...drawn.value.map((entry) => { const value = valueAt(entry, at); return { key: entry.key, label: entry.label, text: own.value.length > 1 && silent(entry, at) ? '' : say(value), tone: toneAt(entry, value), draw: entry.draw, dashed: entry.dashed, compare: entry.compare } }),
  ...(totals.value ? [{ key: '\ntotal', label: t('ui.chartTotal'), text: sayTotal(at) }] : []),
]
/** A category by its name, and how far its value is from the line it is held against. */
const whenAt = (at: number): string | undefined => {
  const when = props.categories[at]?.label
  const before = own.value.length === 1 ? drawn.value.find(entry => entry.compare === 'line') : undefined
  const [value, held] = [before && valueAt(own.value[0]!, at), before && valueAt(before, at)]
  if (typeof value !== 'number' || typeof held !== 'number' || value === held) return when
  return t('ui.chartAgainst', { when: when!, n: `${value > held ? '+' : ''}${props.format(value - held)}`, label: before!.label })
}
const valueText = computed(() => [
  `${props.categories[index.value]?.label}: ${reads(index.value).filter(entry => entry.text).map(entry => `${entry.label} ${entry.text}`).join(', ')}`,
  ...moments.value.filter(moment => moment.index === index.value).map(moment => moment.label),
  ...(bracket.value?.index === index.value ? [bracket.value.label] : []),
].join(', '))
const resting = computed(() => (open.value ? undefined : props.rest))
/** Bars that say their values need no line above them; the bar being read always says its own. */
const quietly = computed(() => props.values && drawn.value.length === 1 && !props.rest && levels.value.length === 0 && !slots.reading)
/** One series needs no name, its value leads. Beside a comparison it is told apart by its name, which then has no value. */
const alone = computed(() => (own.value.length === 1 ? say(valueAt(own.value[0]!, shown.value)) : undefined))
/** What stands above the plot, and what will stand there instead: both have their room, so the plot stays under the finger. */
const told = computed(() => {
  const read = { figure: alone.value, when: whenAt(shown.value) }
  if (!props.rest) return read
  const kept = { figure: props.rest.value, when: props.rest.label }
  return open.value ? { ...read, instead: kept } : { ...kept, instead: read }
})
const listed = computed<ReadLine[]>(() => [
  ...reads(shown.value).flatMap((entry): ReadLine[] => (alone.value === undefined || entry.key !== own.value[0]!.key ? [entry] : drawn.value.length > 1 ? [{ ...entry, text: '', leads: true }] : [])),
  ...levels.value.map(mark => ({ key: `\n${mark.label}`, label: mark.label, text: props.format(mark.value), tone: 'level' as const, dashed: true })),
  // The only one is told apart by its name as well then.
  ...(coming.value.length === 0 ? [] : [...(alone.value !== undefined && drawn.value.length === 1 ? drawn.value : []), ...coming.value].map(({ key, label, tone, draw, compare }) => ({ key, label, text: '', tone, draw, compare, leads: !compare, waits: true }))),
])
/** As wide as its widest value, so nothing beside it moves while the reading does. */
const room = computed(() => (known.value ? `${Math.max(say(extremes.value.low).length, say(extremes.value.high).length)}ch` : undefined))

// Five and six of them are too many to tell apart at a glance: a name that is pressed or pointed at is followed alone.
const choosable = computed(() => own.value.length > 4)
const chosen = ref<string>()
const pointed = ref<string>()
const followed = computed(() => (choosable.value ? [pointed.value, chosen.value].find(key => drawn.value.some(entry => entry.key === key)) : undefined))

// Names at the end of the lines, for up to four of them, and the names of the levels; a phone has them in the list
// above only. No values: what is read may be months away from the end of its line.
const named = computed(() => drawn.value.length > 1 && drawn.value.length < 5 && bars.value.length === 0)
const ends = computed(() => {
  const lines = named.value ? drawn.value.flatMap((entry) => {
    const last = segmentsOf(entry.values.slice(0, count.value)).at(-1)?.at(-1)
    if (!last) return []
    const { key } = props.categories[last.index]!
    return [{ key: entry.key, label: entry.label, text: '', tone: toneAt(entry, last.value) as string | number, dashed: entry.dashed, compare: entry.compare, place: places.value.get(placeName(entry.key, key)) ?? zero.value }]
  }) : []
  const all = [...lines, ...levels.value.map(mark => ({ key: `\n${mark.label}`, label: mark.label, text: props.format(mark.value), tone: 'level', dashed: true, compare: undefined, place: up(mark.value) }))].sort((a, b) => b.place - a.place)
  const tops = apart(all.map(entry => 100 - entry.place))
  return all.map((entry, position) => ({ ...entry, top: tops[position]! }))
})

const texts = computed(() => {
  if (!props.values || bars.value.length === 0) return undefined
  // Side by side each bar says its own.
  const lanes = props.grouped ? own.value.filter(entry => entry.draw === 'bar').map(entry => [entry]) : [own.value]
  const all = props.categories.flatMap((category, at) => lanes.flatMap((lane, position) => {
    const value = !props.grouped && totals.value ? totals.value[at] ?? null : valueAt(lane[0]!, at)
    if (value === null) return []
    const tops = lane.map(entry => places.value.get(placeName(entry.key, category.key)) ?? zero.value)
    return [{ index: at, lane: position, value, text: props.tickFormat ? props.tickFormat(value, false) : props.format(value), under: value < 0, place: value < 0 ? Math.min(...tops) : Math.max(...tops) }]
  }))
  const top = all.reduce<(typeof all)[number] | undefined>((most, each) => (!most || each.value > most.value ? each : most), undefined)
  // What stands at every width: the highest, the lowest below zero, the last. Never two side by side on one side of the line.
  const keys: typeof all = []
  const least = all.reduce<(typeof all)[number] | undefined>((most, each) => (each.under && (!most || each.value < most.value) ? each : most), undefined)
  for (const each of lanes.length === 1 ? [top, least, all.at(-1)] : [top]) if (each && !keys.some(other => other.under === each.under && Math.abs(other.index - each.index) <= 2)) keys.push(each)
  return all.map(each => ({ ...each, read: open.value && each.index === index.value, key: keys.includes(each) }))
})
const steps = computed(() => (props.values ? [] : scale.value))
/** What the plot shows beside its values: the lines they are held against, and that a press chooses. */
const hints = computed(() => [...levels.value.map(mark => `${mark.label} ${props.format(mark.value)}`), ...(props.picked === undefined ? [] : [t('ui.chartPick')])].join(', '))
</script>

<template>
  <div
    ref="root" class="ui-chart" :data-type="type" :data-size="size" :data-ground="ground" :data-pick="picked !== undefined || undefined"
    :data-named="named || undefined" :data-values="values || undefined" :data-resting="resting !== undefined || undefined" :data-state="loading && known ? 'refreshing' : undefined" :aria-busy="loading || undefined" :style="{ '--ui-chart-h': height }"
  >
    <div v-if="!quietly" ref="above" class="ui-chart__reading" @focusout="onLeave">
      <ChartReading
        v-if="known" v-bind="told" :resting="resting !== undefined" :large="size === 'figure'" :lines="listed" :room="room"
        :choose="choosable" :chosen="chosen" @choose="key => (chosen = chosen === key ? undefined : key)" @point="key => (pointed = key)"
      ><template v-if="slots.reading" #default><slot v-if="categories[shown]" name="reading" :category="categories[shown]!" /></template></ChartReading>
      <template v-else-if="loading && !error"><Skeleton class="ui-chart__awaited" :width="size === 'figure' ? 'min(16rem, 60%)' : '9rem'" /><Skeleton v-if="size === 'figure'" width="min(22rem, 90%)" /><div v-if="size === 'figure' && slots.reading" class="ui-chart__beside" /></template>
    </div>

    <div v-if="known" class="ui-chart__frame" :data-marks="moments.length > 0 || undefined">
      <div class="ui-chart__y" aria-hidden="true"><span v-for="(tick, position) in steps" :key="tick">{{ (tickFormat ?? format)(tick, position === steps.length - 1) }}</span></div>
      <div
        ref="plot" class="ui-chart__plot" :data-moving="behind !== 0 || undefined"
      >
        <span v-for="tick in steps" :key="tick" class="ui-chart__grid" :data-zero="tick === 0 || undefined" :style="{ bottom: `${up(tick)}%` }" />
        <span v-if="steps.length === 0" class="ui-chart__grid" data-zero :style="{ bottom: `${zero}%` }" />
        <span v-for="moment in moments" :key="moment.label" class="ui-chart__moment" :data-side="moment.left > 60 ? 'before' : 'after'" :style="{ left: `${moment.left}%` }"><span>{{ moment.label }}</span></span>
        <span v-if="stands !== undefined" class="ui-chart__cursor" :data-band="!edges || undefined" :style="{ left: `${across(stands)}%`, width: edges ? undefined : `${100 / count}%` }" />
        <ChartMarks
          :key="scene" class="ui-chart__marks" :data-fresh="scene > 0 || undefined" :data-waiting="loading || undefined" :style="behind === 0 ? undefined : { transform: `translateX(${behind * (across(1) - across(0))}%)` }"
          :categories="categories" :series="drawn" :places="places" :zero="zero" :across="across" :grouped="grouped" :reading="stands" :highlight="picked ?? highlight" :followed="followed" :values="texts"
        />
        <span v-if="bracket" class="ui-chart__gap" :data-side="bracket.left > 60 ? 'before' : 'after'" :data-tall="bracket.height > 13 || undefined" :style="{ left: `${bracket.left}%`, bottom: `${bracket.low}%`, height: `${bracket.height}%` }"><span>{{ bracket.label }}</span></span>
        <span v-for="mark in levels" :key="mark.label" class="ui-chart__at" :style="{ bottom: `${up(mark.value)}%` }" />
        <!-- `form` with no such form: in one the chart is no field, and Enter does not send it. -->
        <input
          ref="slider" class="ui-chart__slider" type="range" form="" min="1" :max="count" step="1" :value="index + 1" :data-touched="touched || undefined" :style="{ '--ui-chart-thumb': edges ? '1px' : `${100 / count}%` }"
          :aria-label="label" :aria-valuetext="valueText" :aria-describedby="hints ? hint : undefined" v-on="on"
        >
      </div>
      <div v-if="ends.length > 0" class="ui-chart__ends" aria-hidden="true">
        <span v-for="end in ends" :key="end.key" class="ui-chart__end" :style="{ top: end.top }"><span class="ui-chart__key" :data-tone="end.tone" :data-dashed="end.dashed || undefined" :data-compare="end.compare" />{{ end.label }} <b v-if="end.text">{{ end.text }}</b></span>
      </div>
      <div class="ui-chart__x" aria-hidden="true">
        <span v-for="tick in axis" :key="tick.index" :data-at="tick.at" :data-last="closing && tick.index === count - 1 ? (ends.length > 0 ? 'named' : '') : undefined" :data-picked="[picked, highlight].includes(categories[tick.index]!.key) || marked.includes(tick.index) || undefined" :style="{ left: `${across(tick.index)}%` }">{{ categories[tick.index]!.short ?? categories[tick.index]!.label }}</span>
      </div>
      <div v-if="$slots.under" class="ui-chart__under"><slot name="under" :across="across" /></div>
      <span v-if="hints" :id="hint" hidden>{{ hints }}</span>
    </div>
    <!-- The same rows with nothing in them, so the plot that comes moves nothing. -->
    <div v-else class="ui-chart__frame">
      <Skeleton v-if="loading && !error" class="ui-chart__instead" :data-type="type" shape="rect" height="var(--ui-chart-plot-h)" />
      <div v-else class="ui-chart__instead ui-chart__none">
        <template v-if="error"><p role="alert">{{ error }}</p><Button size="sm" data-action="retry" :aria-label="`${t('ui.retry')}: ${label}`" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></template>
        <slot v-else name="empty">{{ t('ui.chartEmpty') }}</slot>
      </div>
      <div class="ui-chart__x" aria-hidden="true" />
    </div>

    <div class="ui-chart__foot">
      <ChartTable v-if="known" :label="label" :by="by" :categories="categories" :series="drawn" :totals="totals?.map((_, at) => sayTotal(at))" :say="(entry, at) => (drawn.length > 1 && silent(drawn.find(each => each.key === entry.key)!, at) ? '' : say(valueAt(entry, at)))" :picked="picked" @pick="key => emit('update:picked', key)" />
      <p v-if="known && error" class="ui-chart__failed" role="alert">{{ error }} <Button size="sm" variant="ghost" data-action="retry" :aria-label="`${t('ui.retry')}: ${label}`" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
    </div>
  </div>
</template>

<style scoped src="./Chart.tones.css"></style>
<style scoped src="./Chart.key.css"></style>
<style scoped src="./Chart.css"></style>
