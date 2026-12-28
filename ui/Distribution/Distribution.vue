<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { Bin } from './distribution'

export type { Bin }
export interface DistributionMark { value: number; label: string }
export interface OpenItem { key: string; label: string; value: number; to?: RouteLocationRaw | undefined }
</script>

<script setup lang="ts">
// Distribution: how often each value came out (how long something took), with the lines most of them
// stay under, and what is still open at its value of today on the same axis. All numbers are text.
// With v-model a bar is a filter; then the bars are one tab stop with arrow keys, and a finger, which
// is wider than a bar on a phone, may land beside the one it wants and slide there.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../Button/Button.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { useKeptFocus } from '../focus'
import { formatNumber } from '../format'
import { binOf, nearestLine, placeOf } from './distribution'

const props = withDefaults(defineProps<{
  /** What is counted, "Working days until an issue is done": names the list, not shown. */
  label: string
  bins: readonly Bin[]
  /** What the axis counts, "Working days". */
  axis: string
  /** What a bar counts, "Finished". */
  counted: string
  /** Where the first bin begins. */
  from?: number | undefined
  /** Lines that most stay under. The label says it in full: "85 of 100 within 5 days". */
  marks?: readonly DistributionMark[] | undefined
  /** What has no result yet, at its value of today. */
  open?: readonly OpenItem[] | undefined
  /** What they are, "Open now". Needed with `open`. */
  openLabel?: string | undefined
  /** The key of the chosen bar, `null` for none. Leave it out and nothing can be pressed. */
  modelValue?: string | null | undefined
  /** The height of the highest bar, a CSS length. */
  height?: string | undefined
  /** A sentence below: "Too few for a statement (4 of 10)." */
  note?: string | undefined
  loading?: boolean | undefined
  /** Why it could not be read; offers to try again. Bars that are there stay. */
  error?: string | undefined
}>(), { from: 0, marks: () => [], open: () => [], openLabel: '', modelValue: undefined, height: '9rem' })
const emit = defineEmits<{ 'update:modelValue': [key: string | null]; retry: [] }>()
defineSlots<{ empty?: () => unknown }>()

const { t, locale } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
useKeptFocus(root)
const say = (value: number): string => formatNumber(value, locale.value)
/** So many names have room under a bar; the rest is a number. */
const named = 3
const highest = computed(() => Math.max(1, ...props.bins.map(({ count }) => count)))
const lines = computed(() => props.marks.flatMap(mark => {
  const at = placeOf(mark.value, props.bins, props.from)
  return at === undefined ? [] : [{ ...mark, at }]
}))
/** What stands behind the last line takes longer than nearly all did. */
const limit = computed(() => props.marks.reduce<DistributionMark | undefined>((last, mark) => (last && last.value > mark.value ? last : mark), undefined))
const columns = computed(() => props.bins.map((bin, index) => {
  const items = props.open.filter(item => binOf(item.value, props.bins) === index).sort((a, b) => b.value - a.value).map(item => ({ ...item, late: limit.value !== undefined && item.value > limit.value.value }))
  const line = nearestLine(index, lines.value.map(({ at }) => at), props.bins.length)
  return { ...bin, items, line, shown: items.length > named + 1 ? items.slice(0, named) : items, sentence: `${bin.label}: ${[`${props.counted} ${say(bin.count)}`, ...(items.length > 0 ? [`${props.openLabel} ${say(items.length)}`] : [])].join(', ')}` }
}))
/** Older than the axis goes: no bin is theirs, so they are named below it. */
const beyond = computed(() => props.open.filter(item => binOf(item.value, props.bins) < 0))

const selectable = computed(() => props.modelValue !== undefined)
const list = useTemplateRef<HTMLElement>('list')
const last = ref<string>()
const stop = computed(() => [last.value, props.modelValue, props.bins[0]?.key].find(key => props.bins.some(bin => bin.key === key)))
const mirrored = (): boolean => getComputedStyle(list.value!).direction === 'rtl'

/** The bar a finger is over, from where it came down until it lets go; that one is chosen. */
const over = ref<string>()
let cameDown: string | undefined
let slid = false
function barAt(x: number): string | undefined {
  const box = list.value!.getBoundingClientRect()
  const share = (mirrored() ? box.right - x : x - box.left) / box.width
  return props.bins[Math.min(props.bins.length - 1, Math.max(0, Math.floor(share * props.bins.length)))]?.key
}
function onDown(event: PointerEvent): void {
  if (!selectable.value || event.pointerType !== 'touch' || !(event.target as Element).closest('.ui-distribution__bin')) return
  cameDown = over.value = barAt(event.clientX)
}
function onMove(event: PointerEvent): void {
  if (over.value !== undefined) over.value = barAt(event.clientX)
}
/** Where it came down the browser makes a click of it; elsewhere it is chosen here, and a late click is not a second press. */
function onUp(): void {
  const key = over.value
  over.value = undefined
  if (key === undefined || key === cameDown) return
  slid = true
  setTimeout(() => { slid = false }, 300)
  last.value = key
  if (key !== props.modelValue) emit('update:modelValue', key)
}
function press(key: string): void {
  if (!slid) emit('update:modelValue', props.modelValue === key ? null : key)
}
const shown = computed(() => over.value ?? props.modelValue)
function onKey(event: KeyboardEvent): void {
  const all = [...list.value!.querySelectorAll<HTMLButtonElement>('.ui-distribution__bin')]
  const index = all.indexOf(event.target as HTMLButtonElement)
  const ahead = mirrored() ? -1 : 1
  const next = { ArrowRight: index + ahead, ArrowLeft: index - ahead, Home: 0, End: all.length - 1 }[event.key]
  if (index < 0 || next === undefined) return
  event.preventDefault()
  all[next]?.focus()
}
</script>

<template>
  <div ref="root" class="ui-distribution" :data-state="loading && bins.length > 0 ? 'refreshing' : undefined" :aria-busy="loading || undefined" :style="{ '--bins': bins.length, '--high': height, '--lines': lines.length }">
    <div v-if="error && bins.length === 0" class="ui-distribution__instead" role="alert">{{ error }} <Button size="sm" data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></div>
    <div v-else-if="loading && bins.length === 0" class="ui-distribution__waiting"><Skeleton v-for="high in [35, 100, 72, 60, 30, 14, 8]" :key="high" shape="rect" :height="`${high}%`" /></div>
    <p v-else-if="bins.length === 0" class="ui-distribution__instead"><slot name="empty">{{ t('ui.chartEmpty') }}</slot></p>
    <div v-else class="ui-distribution__frame">
      <span class="ui-distribution__head" data-of="bars" aria-hidden="true">{{ counted }}</span>
      <span class="ui-distribution__head" data-of="axis" aria-hidden="true">{{ axis }}</span>
      <span v-if="open.length > beyond.length" class="ui-distribution__head" data-of="open" aria-hidden="true">{{ openLabel }}</span>

      <!-- `role` because Safari drops a list without bullets. -->
      <ul v-if="lines.length > 0" class="ui-distribution__marks" role="list">
        <li v-for="(line, index) in lines" :key="line.label" class="ui-distribution__mark" :style="{ '--at': line.at, '--row': index }"><span>{{ line.label }}</span></li>
      </ul>

      <ol ref="list" class="ui-distribution__bins" role="list" :aria-label="label" :data-slides="selectable || undefined" @keydown="onKey" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="over = undefined">
        <li v-for="column in columns" :key="column.key" class="ui-distribution__column">
          <component
            :is="selectable ? 'button' : 'div'" class="ui-distribution__bin" :type="selectable ? 'button' : undefined" :tabindex="selectable ? (column.key === stop ? 0 : -1) : undefined"
            :aria-pressed="selectable ? modelValue === column.key : undefined" :data-chosen="(selectable && shown === column.key) || undefined" v-on="selectable ? { click: () => press(column.key), focus: () => { last = column.key } } : {}"
          >
            <span class="ui-visually-hidden">{{ column.sentence }}</span>
            <span class="ui-distribution__room" aria-hidden="true">
              <span class="ui-distribution__bar" :data-none="column.count === 0 || undefined" :style="{ '--up': `${(column.count / highest) * 100}%` }"><span class="ui-distribution__count" :data-line="column.line === undefined ? undefined : column.line < 0.5 ? 'before' : 'after'" :style="{ '--line': column.line, '--chars': say(column.count).length }">{{ say(column.count) }}</span></span>
            </span>
            <span class="ui-distribution__tick" aria-hidden="true">{{ column.short ?? column.label }}</span>
          </component>
          <div v-if="column.items.length > 0" class="ui-distribution__open">
            <span class="ui-distribution__many" :data-late="column.items.some(({ late }) => late) || undefined" aria-hidden="true">{{ say(column.items.length) }}</span>
            <TransitionGroup name="ui-distribution" tag="ul" role="list" :aria-label="openLabel">
              <li v-for="item in column.shown" :key="item.key" class="ui-distribution__item" :data-late="item.late || undefined">
                <component :is="item.to ? RouterLink : 'span'" :to="item.to">{{ item.label }}<span v-if="item.late" class="ui-visually-hidden">, {{ t('ui.pastLine', { label: limit!.label }) }}</span></component>
              </li>
              <li v-if="column.shown.length < column.items.length" key="more" class="ui-distribution__item" data-more>{{ t('ui.andMore', { n: column.items.length - column.shown.length }) }}</li>
            </TransitionGroup>
          </div>
        </li>
      </ol>
    </div>
    <p v-if="beyond.length > 0" class="ui-distribution__note">{{ t('ui.beyondAxis', { what: openLabel, names: beyond.map(item => item.label).join(', ') }) }}</p>
    <p v-if="note" class="ui-distribution__note">{{ note }}</p>
    <p v-if="error && bins.length > 0" class="ui-distribution__failed" role="alert">{{ error }} <Button size="sm" variant="ghost" data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
  </div>
</template>

<style scoped src="./Distribution.css"></style>
