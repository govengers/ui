<script setup lang="ts">
// The last 24 hours of WatchDashboard on one line of time that ends now: a lane for each thing that
// happens, a mark for each time it did. A mark leads to its record, or to the row that stands above; marks
// that stand too close to be hit alone are one Button, and a Menu names them.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
// In a project: import type { DayEvent } from '@/api/api'
import type { DayEvent } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Menu from '../../ui/Menu/Menu.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Tooltip from '../../ui/Tooltip/Tooltip.vue'
import { formatCurrency, formatDateTime, formatTime } from '../../ui/format'
import { useNow } from '../../ui/now'
import { bunchesOf, hoursOf, nightsOf, placeOf } from './day'

const props = withDefaults(defineProps<{
  events: readonly DayEvent[]
  loading?: boolean | undefined
  failed?: boolean | undefined
  /** The connection is lost: that nothing has happened is then nothing anybody knows. */
  old?: boolean | undefined
  /** When people work, in full hours: the rest is shaded. */
  hours?: readonly [number, number] | undefined
}>(), { hours: () => [8, 18] })
const emit = defineEmits<{ retry: []; find: [event: DayEvent] }>()
const { t, te, locale } = useI18n()

const kinds = ['placed', 'paid', 'shipped', 'stopped'] as const
const now = useNow()
const ticks = computed(() => hoursOf(now.value.getTime()))
const nights = computed(() => nightsOf(now.value.getTime(), props.hours))
const marks = computed(() => props.events
  .map((event) => ({ event, kind: event.kind, place: placeOf(new Date(event.at).getTime(), now.value.getTime()), label: said(event) }))
  .filter(({ place }) => place >= 0))
/** What is pressed: a mark, or several that stand closer together than one can hit. `id` is that of the newest. */
interface Hit { id: string; kind: DayEvent['kind']; from: number; to: number; marks: Mark[] }
type Mark = (typeof marks.value)[number]
/** Room for one press, as a share of the line: 44 px for a finger, 24 for a pointer. */
const gap = ref(0)
const ground = useTemplateRef<HTMLElement>('ground')
const measure = (): void => { gap.value = ground.value?.offsetWidth ? (matchMedia('(pointer: coarse)').matches ? 4400 : 2400) / ground.value.offsetWidth : 0 }
let observer: ResizeObserver | undefined
onMounted(() => {
  measure()
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(measure)
  observer.observe(ground.value!.parentElement!)
})
onBeforeUnmount(() => observer?.disconnect())
const lanes = computed(() => kinds.map((kind, index) => ({
  kind, bones: [9 + 21 * index, 88 - 13 * index],
  hits: bunchesOf(marks.value.filter((mark) => mark.kind === kind), gap.value).map((bunch): Hit => ({ id: bunch.at(-1)!.event.id, kind, from: bunch[0]!.place, to: bunch.at(-1)!.place, marks: bunch })),
})))
const hits = computed(() => lanes.value.flatMap((lane) => lane.hits).sort((one, other) => one.to - other.to))
const bunch = ({ kind, marks: together }: Hit): string => t(`home.watch.day.bunch.${kind}`, { n: together.length, from: formatTime(together[0]!.event.at, locale.value), to: formatTime(together.at(-1)!.event.at, locale.value) })

function said({ kind, at, name, number, amount }: DayEvent): string {
  const when = formatDateTime(at, locale.value, { weekday: 'short', hour: 'numeric', minute: '2-digit' })
  if (number === null) return t('home.watch.day.mark.job', { when, name: te(`home.watch.job.${name}`) ? t(`home.watch.job.${name}`) : name })
  return t(`home.watch.day.mark.${kind}`, { when, name, number, amount: amount === null ? '' : formatCurrency(amount, locale.value, 'EUR') })
}

// ---- The keys: one stop for Tab, the arrows go from mark to mark in time, up and down to the next lane ----
const line = useTemplateRef<HTMLElement>('line')
const active = ref<string>()
const stop = computed(() => (hits.value.find(({ marks: own }) => own.some(({ event }) => event.id === active.value)) ?? hits.value.at(-1))?.id)
/** The one nearest in time in the next lane that has any. */
function besides({ kind, to }: Hit, way: 1 | -1): Hit | undefined {
  const full = lanes.value.filter((lane) => lane.hits.length > 0)
  const away = (hit: Hit): number => Math.abs(hit.to - to)
  return full[full.findIndex((lane) => lane.kind === kind) + way]?.hits.reduce((near, hit) => (away(hit) < away(near) ? hit : near))
}
function onKey(event: KeyboardEvent): void {
  // The keys of an open menu are its own.
  if (event.altKey || event.ctrlKey || event.metaKey || (event.target as Element).closest('[popover]')) return
  const all = hits.value
  const at = all.findIndex(({ id }) => id === stop.value)
  const here = all[at]
  if (!here) return
  const later = getComputedStyle(event.currentTarget as Element).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  let next: Hit | undefined
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') next = besides(here, event.key === 'ArrowUp' ? -1 : 1)
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = all[at + (event.key === later ? 1 : -1)]
  else if (event.key === 'Home' || event.key === 'End') next = all.at(event.key === 'Home' ? 0 : -1)
  if (!next) return
  event.preventDefault()
  active.value = next.id
  focus(next)
}
function focus(hit: Hit): void {
  line.value?.querySelector<HTMLElement>(`[data-event="${CSS.escape(hit.id)}"]`)?.focus()
}
// A new mark beside the one with the focus makes another Button of the two, and the oldest leaves the line with the hour: one
// stays with the event, or goes on to the one that is the oldest now.
watch(hits, (all) => {
  if (!line.value?.contains(document.activeElement)) return
  void nextTick(() => {
    const here = all.find(({ marks: own }) => own.some(({ event }) => event.id === active.value)) ?? all[0]
    if (here && (document.activeElement ?? document.body) === document.body) focus(here)
  })
})
</script>

<template>
  <section class="day" :aria-label="t('home.watch.day.title')" :aria-busy="loading || undefined">
    <h2 class="day__title">{{ t('home.watch.day.title') }}</h2>
    <div class="day__hours" aria-hidden="true">
      <span v-for="tick in ticks" :key="tick.at.getTime()" :style="{ insetInlineStart: `${tick.place}%` }" :data-minor="tick.minor || undefined" :data-midnight="tick.midnight || undefined">{{ tick.midnight ? formatDateTime(tick.at, locale, { weekday: 'short', day: 'numeric', month: 'short' }) : formatDateTime(tick.at, locale, { hour: 'numeric' }) }}</span>
      <span class="day__now">{{ formatTime(now, locale) }}</span>
    </div>

    <p v-if="failed" class="day__words" role="alert">{{ t('home.watch.day.failed') }}<Button size="sm" data-action="retry" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
    <div v-else ref="line" class="day__lanes" @keydown="onKey">
      <div ref="ground" class="day__ground" aria-hidden="true">
        <span v-for="night in nights" :key="night.start" class="day__night" :style="{ insetInlineStart: `${night.start}%`, width: `${night.end - night.start}%` }" />
        <span v-for="tick in ticks" :key="tick.at.getTime()" class="day__tick" :style="{ insetInlineStart: `${tick.place}%` }" :data-midnight="tick.midnight || undefined" />
      </div>
      <div v-for="lane in lanes" :key="lane.kind" class="day__lane" role="group" :aria-label="t(`home.watch.day.${lane.kind}`)" :data-kind="lane.kind">
        <span class="day__name" aria-hidden="true">{{ t(`home.watch.day.${lane.kind}`) }}</span>
        <div class="day__track">
          <template v-if="loading"><Skeleton v-for="place in lane.bones" :key="place" class="day__bone" shape="rect" width="0.25rem" height="auto" :style="{ insetInlineStart: `${place}%` }" /></template>
          <div v-for="hit in lane.hits" v-else :key="hit.id" class="day__hit" :style="{ insetInlineStart: `${hit.from}%`, width: `${hit.to - hit.from}%` }">
            <component
              :is="hit.marks[0]!.event.route ? RouterLink : 'button'" v-if="hit.marks.length === 1" class="day__mark" v-bind="hit.marks[0]!.event.route ? { to: hit.marks[0]!.event.route } : { type: 'button' }"
              :data-event="hit.id" :aria-label="hit.marks[0]!.label" :tabindex="hit.id === stop ? undefined : -1" @focus="active = hit.id" @click="hit.marks[0]!.event.route || emit('find', hit.marks[0]!.event)"
            ><span class="day__bars"><i /></span><Tooltip :text="hit.marks[0]!.label" kind="label" placement="top" /></component>
            <Menu v-else align="start" :label="bunch(hit)" :items="hit.marks.map(({ event, label }) => ({ label, ...(event.route ? { to: event.route } : { run: () => emit('find', event) }) }))">
              <template #trigger="{ toggle, expanded }">
                <button type="button" class="day__mark" v-bind="expanded" :data-event="hit.id" :aria-label="bunch(hit)" :tabindex="hit.id === stop ? undefined : -1" @focus="active = hit.id" @click="toggle">
                  <span class="day__bars"><i v-for="{ event, place } in hit.marks" :key="event.id" :style="{ insetInlineStart: `${((place - hit.from) / (hit.to - hit.from || 1)) * 100}%` }" /></span><Tooltip :text="bunch(hit)" kind="label" placement="top" />
                </button>
              </template>
            </Menu>
          </div>
        </div>
      </div>
      <p v-if="!loading && !old && marks.length === 0" class="day__quiet"><span>{{ t('home.watch.day.quiet', { since: formatDateTime(now.getTime() - 86_400_000, locale, { weekday: 'long', hour: 'numeric', minute: '2-digit' }) }) }}</span></p>
    </div>
  </section>
</template>

<style scoped>
/* A band over the whole width of the page. Where the screen has room it stays at its lower edge. */
.day {
  --_name: 7rem;
  --_lane: 1.5rem;
  --_hours: 1.75rem;
  display: grid;
  grid-template: var(--_hours) auto / var(--_name) minmax(0, 1fr);
  margin: auto calc(-1 * var(--ui-page-p)) calc(-1 * var(--ui-page-p));
  padding: var(--ui-space-1) var(--ui-page-p) var(--ui-space-3);
  --_ground: var(--ui-bg);
  /* Lines of the ink, so they are seen on any ground. */
  --_line: color-mix(in srgb, var(--ui-ink) 20%, transparent);
  background: var(--_ground);
  border-block-start: var(--ui-border-width) solid var(--ui-border);
  container-type: inline-size;
}
.day > * { color: var(--ui-ink); }
/* There it is an instrument and has the ground a look gives it; elsewhere it is the last section of the page. */
@media screen and (min-width: 48.01rem) and (min-height: 36rem) {
  .day { --_ground: var(--ui-strip); position: sticky; bottom: var(--ui-sticky-bottom); z-index: var(--ui-z-sticky); border-color: var(--ui-strip-line); }
  .day > * { color-scheme: var(--ui-strip-scheme); }
  /* What is above it scrolls clear of it: a row the arrow keys lead to, and toasts. */
  :global(:root:has(.day)) { --ui-toast-lift: 8.875rem; scroll-padding-block-end: calc(max(0px, var(--ui-sticky-bottom)) + var(--ui-toast-lift) + var(--ui-space-3)); }
}
@media screen and (min-width: 48.01rem) and (min-height: 36rem) and (pointer: coarse) { :global(:root:has(.day)) { --ui-toast-lift: 13.875rem; } }
.day__title { align-self: center; font-size: var(--ui-text-sm); white-space: nowrap; }
.day__hours { position: relative; color: var(--ui-muted); font-size: var(--ui-text-xs); line-height: var(--_hours); }
.day__hours > span { position: absolute; inset-block-start: 0; translate: -50% 0; white-space: nowrap; }
[dir="rtl"] .day__hours > span { translate: 50% 0; }
.day__hours > [data-midnight] { color: var(--ui-ink-2); font-weight: var(--ui-weight-medium); }
.day__hours > .day__now { inset-inline-end: 0; translate: none; color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }

.day__lanes { position: relative; grid-column: 1 / -1; }
.day__ground { position: absolute; inset-block: 0; inset-inline: var(--_name) 0; }
/* This moment: where the line ends. */
.day__ground::after { content: ""; position: absolute; inset-block: 0; inset-inline-end: 0; width: 0.125rem; background: var(--ui-ink); }
.day__ground > span { position: absolute; inset-block: 0; }
.day__night { background: color-mix(in srgb, var(--ui-ink) 5%, transparent); }
.day__tick { border-inline-start: 1px solid color-mix(in srgb, var(--ui-ink) 11%, transparent); }
.day__tick[data-midnight] { border-color: var(--ui-border-strong); }

/* A lane is a line, a mark stands on it like a pulse. */
.day__lane { position: relative; display: grid; grid-template-columns: var(--_name) minmax(0, 1fr); align-items: center; height: var(--_lane); }
.day__name { padding-inline-end: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-xs); }
.day__track { position: relative; height: 100%; }
.day__track::before { content: ""; position: absolute; inset: auto 0 0.25rem; border-block-end: 1px solid var(--_line); }
/* From the first mark in it to the last, and what is pressed reaches past both. */
.day__hit { position: absolute; inset-block: 0; }
.day__mark { --_past: calc(max(1.5rem, var(--_reach, 0px)) / -2); position: absolute; inset: 0 var(--_past); padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); }
.day__bars { position: absolute; inset: 0.3125rem calc(-1 * var(--_past)) 0.25rem; }
.day__bars > i { position: absolute; inset-block: 0; inset-inline-start: 0; width: 0.25rem; margin-inline-start: -0.125rem; background: var(--ui-chart); }
[data-kind="stopped"] .day__bars > i { background: var(--ui-danger); }
.day__mark:focus-visible { outline-offset: -2px; z-index: 1; }
@media (hover: hover) { .day__mark:hover { z-index: 1; } .day__mark:hover .day__bars > i { background: var(--ui-ink); } }
/* The browser takes the grounds away, the marks of a stopped job too: they are the data. */
@media (forced-colors: active) { .day__bars > i { background: LinkText; } [data-kind="stopped"] .day__bars > i { background: ButtonText; } }
.day__bone { position: absolute; inset-block: 0.3125rem 0.25rem; }

.day__quiet { position: absolute; inset: 0 0 0 var(--_name); display: grid; place-items: center; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.day__quiet > span { padding: var(--ui-space-1) var(--ui-space-3); background: var(--_ground); }
.day__words { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); min-height: calc(4 * var(--_lane)); font-size: var(--ui-text-sm); }

/* A finger needs its height. */
@media (pointer: coarse) { .day { --_lane: 2.75rem; --_reach: 2.75rem; } }
@media (max-width: 48rem) { .day { --_name: 5.5rem; } }
/* As many hours as have room beside each other, also when the letters are twice the size. */
@container (max-width: 42rem) { .day__hours > [data-minor] { display: none; } }
@container (max-width: 16rem) { .day__hours > :not(.day__now) { display: none; } }
@media print { .day { --_ground: transparent; position: static; break-inside: avoid; print-color-adjust: exact; } }
</style>
