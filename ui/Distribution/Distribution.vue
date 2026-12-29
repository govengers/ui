<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { Bin } from './distribution'

export type { Bin }
export interface DistributionMark { value: number; label: string }
export interface OpenItem {
  key: string
  label: string
  /** null: not known. */
  value: number | null
  to?: RouteLocationRaw | undefined
}
</script>

<script setup lang="ts">
// Distribution: how often each value came out (how long something took), with the lines most of them
// stay under, and what is still open at its value of today on the same axis. All numbers are text.
// With v-model a bar is a filter; then the bars are one tab stop with arrow keys. Where there is no
// room for the names of what is open or for a finger, the bars lie: a row each, with its names at the end.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../Button/Button.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { hold, useKeptFocus } from '../focus'
import { formatNumber } from '../format'
import { binOf, nearestLine, placesOf } from './distribution'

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
  /** `'count'`: only how many there are at each bar, for a phone, where a press on the bar shows them. */
  openAs?: 'names' | 'count' | undefined
  /** The key of the chosen bar, `null` for none. Leave it out and nothing can be pressed. */
  modelValue?: string | null | undefined
  /** The height of the highest bar, a CSS length. */
  height?: string | undefined
  /** A sentence below: "Too few for a statement (4 of 10)." */
  note?: string | undefined
  loading?: boolean | undefined
  /** Why it could not be read; offers to try again. Bars that are there stay. */
  error?: string | undefined
}>(), { from: 0, marks: () => [], open: () => [], openLabel: '', openAs: 'names', modelValue: undefined, height: '9rem' })
const emit = defineEmits<{ 'update:modelValue': [key: string | null]; retry: [] }>()
defineSlots<{ empty?: () => unknown }>()

const { t, locale } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
useKeptFocus(root)
const say = (value: number): string => formatNumber(value, locale.value)
/** So many names have room under a bar; the rest is a number that shows them. */
const named = 3
const opened = ref<readonly string[]>([])
/** The number goes when its names come: the keyboard goes on at the first of them. */
function open(key: string, event: Event): void {
  const list = (event.currentTarget as HTMLElement).closest('ul')!
  opened.value = [...opened.value, key]
  void nextTick(() => {
    const first = list.querySelectorAll<HTMLElement>('.ui-distribution__item > :not(button)')[named]
    if (first) hold(first, true)
  })
}
/** Nothing happened less than never: a count below zero is a fault, and not known. */
const known = computed(() => props.bins.map(bin => ({ ...bin, count: Number.isFinite(bin.count) && bin.count! >= 0 ? bin.count : null })))
const highest = computed(() => Math.max(1, ...known.value.map(({ count }) => count ?? 0)))
const lines = computed(() => {
  const places = placesOf(props.marks.map(({ value }) => value), props.bins, props.from)
  const drawn = props.marks.flatMap((mark, index) => {
    const at = places[index]
    // Between rows a line stands at the end that is nearer; its words say the value.
    const place = ((at ?? 0) / 100) * props.bins.length
    return at === undefined ? [] : [{ ...mark, at, after: Math.round(place), through: Math.abs(place - Math.round(place)) > 0.05 }]
  })
  return drawn.map((line, index) => ({ ...line, below: drawn.slice(0, index).filter(({ after }) => after === line.after).length }))
})
/** Lines that would stand beyond the axis are said below it. */
const unseen = computed(() => props.marks.filter(mark => !Number.isNaN(mark.value) && !lines.value.some(({ label }) => label === mark.label)))
/** What stands behind the last line takes longer than nearly all did. */
const limit = computed(() => props.marks.reduce<DistributionMark | undefined>((last, mark) => (Number.isNaN(mark.value) || (last && last.value > mark.value) ? last : mark), undefined))
/** The oldest first; a value nobody knows is a NaN from here on, and last. */
const items = computed(() => props.open.map(item => ({ ...item, value: item.value ?? Number.NaN })).map(item => ({ ...item, late: limit.value !== undefined && item.value > limit.value.value })).sort((a, b) => Number(Number.isNaN(a.value)) - Number(Number.isNaN(b.value)) || b.value - a.value))
const columns = computed(() => known.value.map((bin, index) => {
  const own = items.value.filter(item => binOf(item.value, props.bins, props.from) === index)
  const line = nearestLine(index, lines.value.map(({ at }) => at), props.bins.length)
  return { ...bin, items: own, line, tally: props.openAs === 'count' && own.length > 0 ? { count: say(own.length), late: own.some(({ late }) => late) } : undefined, shown: props.openAs === 'count' ? [] : own.length > named + 1 && !opened.value.includes(bin.key) ? own.slice(0, named) : own, sentence: `${bin.label}: ${[`${props.counted} ${bin.count === null ? t('ui.notKnown') : say(bin.count)}`, ...(own.length > 0 ? [`${props.openLabel} ${say(own.length)}`] : [])].join(', ')}` }
}))
/** Older than the axis goes, or nobody knows how old: no bin is theirs, so they are named below it. The oldest are here. */
const apart = computed(() => [false, true].flatMap(unknown => {
  const own = items.value.filter(item => Number.isNaN(item.value) === unknown && binOf(item.value, props.bins, props.from) < 0)
  const [before = '', after = ''] = t(unknown ? 'ui.valueNotKnown' : 'ui.beyondAxis', { what: props.openLabel, names: '\n' }).split('\n')
  return own.length === 0 ? [] : [{ before, after, items: own.map(item => ({ ...item, label: unknown ? item.label : `${item.label} (${say(item.value)})` })) }]
}))

const selectable = computed(() => props.modelValue !== undefined)
/** The longest count, in signs: the lying bars leave room for it. */
const widest = computed(() => Math.max(1, ...known.value.map(({ count }) => (count === null ? 1 : say(count).length))))
/** A line through a bar and not at its end: the counts beside it step aside, and need twice the room for that. */
const crossed = computed(() => lines.value.some(({ through }) => through))
/** Rows where it is narrow: for something to press or to read at each bar, for counts that have no room beside each other in 18rem, and for a line with a long name. */
const lies = computed(() => selectable.value || props.openLabel !== '' || props.bins.length * (crossed.value ? widest.value * 1.05 + 0.75 : widest.value * 0.45 + 0.25) > 18 || lines.value.some(({ label }) => label.length > 36))
const list = useTemplateRef<HTMLElement>('list')
const last = ref<string>()
const stop = computed(() => [last.value, props.modelValue, props.bins[0]?.key].find(key => props.bins.some(bin => bin.key === key)))
function onKey(event: KeyboardEvent): void {
  const all = [...list.value!.querySelectorAll<HTMLButtonElement>('.ui-distribution__bin')]
  const index = all.indexOf(event.target as HTMLButtonElement)
  const ahead = getComputedStyle(list.value!).direction === 'rtl' ? -1 : 1
  const next = { ArrowRight: index + ahead, ArrowLeft: index - ahead, ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: all.length - 1 }[event.key]
  if (index < 0 || next === undefined) return
  event.preventDefault()
  all[next]?.focus()
}
</script>

<template>
  <div ref="root" class="ui-distribution" :data-lies="lies || undefined" :data-counts="openAs === 'count' || undefined" :data-state="loading && bins.length > 0 ? 'refreshing' : undefined" :aria-busy="loading || undefined" :style="{ '--bins': bins.length, '--rows': bins.length * 2 + 1, '--high': height, '--lines': lines.length, '--widest': widest }">
    <div v-if="error && bins.length === 0" class="ui-distribution__instead" role="alert">{{ error }} <Button size="sm" data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></div>
    <div v-else-if="loading && bins.length === 0" class="ui-distribution__waiting"><span v-for="long in [35, 100, 72, 60, 30, 14, 8]" :key="long" :style="{ '--up': `${long}%` }"><Skeleton shape="rect" height="100%" /></span></div>
    <p v-else-if="bins.length === 0" class="ui-distribution__instead"><slot name="empty">{{ t('ui.chartEmpty') }}</slot></p>
    <div v-else class="ui-distribution__frame">
      <span class="ui-distribution__head" data-of="bars" aria-hidden="true">{{ counted }}</span>
      <span class="ui-distribution__head" data-of="axis" aria-hidden="true">{{ axis }}</span>
      <span v-if="columns.some(column => column.items.length > 0)" class="ui-distribution__head" data-of="open" aria-hidden="true">{{ openLabel }}</span>

      <!-- `role` because Safari drops a list without bullets. -->
      <ul v-if="lines.length > 0" class="ui-distribution__marks" role="list">
        <li v-for="(line, index) in lines" :key="line.label" class="ui-distribution__mark" :data-through="line.through || undefined" :style="{ '--at': line.at, '--row': index, '--after': line.after, '--below': line.below }"><span>{{ line.label }}</span></li>
      </ul>

      <ol ref="list" class="ui-distribution__bins" role="list" :aria-label="label" @keydown="onKey">
        <li v-for="(column, index) in columns" :key="column.key" class="ui-distribution__column" :style="{ '--nth': index + 1 }">
          <component
            :is="selectable ? 'button' : 'div'" class="ui-distribution__bin" :type="selectable ? 'button' : undefined" :tabindex="selectable ? (column.key === stop ? 0 : -1) : undefined"
            :aria-pressed="selectable ? modelValue === column.key : undefined" v-on="selectable ? { click: () => emit('update:modelValue', modelValue === column.key ? null : column.key), focus: () => { last = column.key } } : {}"
          >
            <span class="ui-visually-hidden">{{ column.sentence }}</span>
            <span class="ui-distribution__room" :data-unknown="column.count === null || undefined" aria-hidden="true">
              <span class="ui-distribution__bar" :data-none="!column.count || undefined" :style="{ '--up': `${((column.count ?? 0) / highest) * 100}%` }"><span v-if="column.count !== null" class="ui-distribution__count" :data-line="column.line === undefined ? undefined : column.line < 0.5 ? 'before' : 'after'" :style="{ '--line': column.line, '--chars': say(column.count).length }">{{ say(column.count) }}</span></span>
            </span>
            <span class="ui-distribution__tick" aria-hidden="true"><span>{{ column.short ?? column.label }}</span><span>{{ column.label }}</span></span>
          </component>
          <!-- It stays without an entry, so that the last one can leave; then it is no list. -->
          <TransitionGroup v-if="openLabel" name="ui-distribution" @before-leave="(row) => row.setAttribute('inert', '')" tag="ul" class="ui-distribution__open" :role="column.shown.length > 0 ? 'list' : 'presentation'" :aria-label="column.shown.length > 0 ? openLabel : undefined">
            <li v-for="item in column.shown" :key="item.key" class="ui-distribution__item" :data-late="item.late || undefined">
              <component :is="item.to ? RouterLink : 'span'" :to="item.to">{{ item.label }}<span v-if="item.late" class="ui-visually-hidden">, {{ t('ui.pastLine', { label: limit!.label }) }}</span></component>
            </li>
            <!-- The bar beside it says the same in words. -->
            <li v-if="column.tally" key="tally" class="ui-distribution__item" :data-late="column.tally.late || undefined" aria-hidden="true"><span>{{ column.tally.count }}</span></li>
            <li v-else-if="column.shown.length < column.items.length" key="more" class="ui-distribution__item"><button type="button" class="ui-distribution__more" @click="open(column.key, $event)">{{ t('ui.andMore', { n: column.items.length - column.shown.length }) }}</button></li>
          </TransitionGroup>
        </li>
      </ol>
    </div>
    <p v-if="unseen.length > 0" class="ui-distribution__note">{{ t('ui.linesBeyond', { names: unseen.map(mark => mark.label).join(', ') }) }}</p>
    <p v-for="group in apart" :key="group.before" class="ui-distribution__note ui-distribution__apart">
      {{ group.before }}
      <span v-for="item in group.items" :key="item.key" class="ui-distribution__item" :data-late="item.late || undefined"><component :is="item.to ? RouterLink : 'span'" :to="item.to">{{ item.label }}<span v-if="item.late" class="ui-visually-hidden">, {{ t('ui.pastLine', { label: limit!.label }) }}</span></component></span>
      {{ group.after }}
    </p>
    <p v-if="note" class="ui-distribution__note">{{ note }}</p>
    <p v-if="error && bins.length > 0" class="ui-distribution__failed" role="alert">{{ error }} <Button size="sm" variant="ghost" data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
  </div>
</template>

<style scoped src="./Distribution.css"></style>
