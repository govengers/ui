<script setup lang="ts">
// The customer orders that wait for this part, each on the days of the chart above it: from the day that
// was promised to the day it ships. What a ticked fix wins back is left as an outline.
import { useI18n } from 'vue-i18n'
import RecordLink from '../RecordLink.vue'
import ShipDate from '../ShipDate.vue'
import { useWords } from '../words'
import type { HeldUp } from '../world/reads'

const props = defineProps<{
  orders: readonly HeldUp[]
  /** The days of the chart. */
  days: readonly string[]
  /** Where a day stands in it, in percent. */
  across: (index: number) => number
}>()
const { t } = useI18n()
const words = useWords()
/** A day before the first one or after the last stands at the edge. */
function placeOf(day: string): number {
  const at = props.days.findIndex((each) => Date.parse(each) >= Date.parse(day))
  return at < 0 ? 100 : props.across(at)
}
function track({ promised, ships, then }: HeldUp) {
  const [from, was, to] = [promised, ships, then.ships].map(placeOf) as [number, number, number]
  // Far to the right there is more room before the bar than behind it.
  return { 'data-side': Math.max(was, to) > 64 && from > 36 ? 'before' : undefined, style: { '--_from': `${from}%`, '--_to': `${to}%`, '--_was': `${was}%`, '--_end': `${Math.max(was, to)}%` } }
}
</script>

<template>
  <ul class="held">
    <li v-for="order in orders" :key="order.id" v-bind="track(order)">
      <p class="who"><strong>{{ order.customer }}</strong><RecordLink :id="order.id" /><span class="note"><span>{{ words.say('erp.shortages.promised', { day: order.promised }) }}</span></span><span class="total">{{ words.money(order.total) }}</span></p>
      <p class="track"><span v-if="order.ships !== order.then.ships" class="was" /><span class="delay" /><span class="wish" /><ShipDate class="ships" :date="order.then.ships" :late="order.then.late" :changed="order.ships !== order.then.ships" /></p>
    </li>
  </ul>
</template>

<style scoped>
.held { margin: 0; padding: 0; list-style: none; color: var(--ui-ink); font-size: var(--ui-text-sm); }
li { padding-block: var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
p { margin: 0; }
.who { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
strong { font-weight: var(--ui-weight-medium); }
/* Said where it has room beside the name and the total; else it falls out of its line, and the mark on the days says it. */
.note { flex: 1 1 0; min-inline-size: 0; block-size: 1lh; display: flex; flex-wrap: wrap; overflow: hidden; color: var(--ui-muted); white-space: nowrap; }
.note::before { content: ""; inline-size: 1px; block-size: 1lh; }
.total { margin-inline-start: auto; font-variant-numeric: tabular-nums lining-nums; }
/* The words stand behind the bar. Where the rest of the line is too short for them they take the next one, in any language. */
.track { position: relative; display: flex; flex-wrap: wrap; align-items: center; }
.track::before { content: ""; flex: none; inline-size: calc(var(--_end) + var(--ui-space-2)); block-size: 0.8lh; }
.ships { flex: none; flex-wrap: nowrap; white-space: nowrap; }
li[data-side="before"] .track::before { block-size: 1lh; }
li[data-side="before"] .ships { position: absolute; inset-inline-end: calc(100% - var(--_from) + var(--ui-space-2)); }
.delay, .was, .wish { position: absolute; inset-block-start: 0.3em; block-size: 0.8em; inset-inline-start: var(--_from); }
.delay { inline-size: calc(var(--_to) - var(--_from)); background: var(--ui-danger); transition: inline-size var(--ui-duration-move) var(--ui-ease-out); }
/* As the bars above are left behind by a fix. */
.was { inline-size: calc(var(--_was) - var(--_from)); border: 1px solid var(--ui-ink-2); border-inline-start: 0; }
.wish { inset-block-start: 0.1em; block-size: 1.2em; margin-inline-start: -1px; border-inline-start: 2px solid var(--ui-ink); }
@media (forced-colors: active) { .delay { border: 1px solid; } }
</style>
