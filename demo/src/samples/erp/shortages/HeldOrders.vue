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
  // Near the left edge the day that was promised has no room before its mark and stands behind the words.
  return { 'data-side': from < 18 ? 'after' : undefined, style: { '--_from': `${from}%`, '--_to': `${to}%`, '--_was': `${was}%`, '--_end': `${Math.max(was, to)}%` } }
}
</script>

<template>
  <TransitionGroup tag="ul" name="ui-list" class="held" @before-leave="(row) => row.setAttribute('inert', '')">
    <li v-for="order in orders" :key="order.id" v-bind="track(order)">
      <p class="who"><strong>{{ order.customer }}</strong><RecordLink :id="order.id" /><span v-if="order.trucks.length > 1" class="note">{{ t('erp.oneOf', { n: order.trucks.length }) }}</span><span class="total">{{ words.money(order.total) }}</span></p>
      <p class="track"><span v-if="order.ships !== order.then.ships" class="was" /><span class="delay" /><span class="wish" /><span v-if="order.then.late > 0" class="promised"><span class="said">{{ t('erp.order.promised') }}</span> {{ words.day(order.promised) }}</span><ShipDate class="ships" :date="order.then.ships" :late="order.then.late" :changed="order.ships !== order.then.ships" /></p>
    </li>
  </TransitionGroup>
</template>

<style scoped>
.held { position: relative; margin: 0; padding: 0; list-style: none; color: var(--ui-ink); font-size: var(--ui-text-sm); }
li { width: 100%; padding-block: var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
li:not(.ui-list-leave-active) { position: relative; }
/* The one that goes covers what comes up under it, the ones that close up go over it: never two lines printed on each other. */
li:is(.ui-list-move, .ui-list-leave-active) { z-index: 1; background: var(--ui-surface); }
li.ui-list-move:not(.ui-list-leave-active) { z-index: 2; }
p { margin: 0; }
/* The whole line leads to the order: a finger does not have to meet its number. */
.who :deep(.record)::after { content: ""; position: absolute; inset: 0; }
.who { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
strong { font-weight: var(--ui-weight-medium); }
.note, .promised { color: var(--ui-muted); }
.total { margin-inline-start: auto; font-variant-numeric: tabular-nums lining-nums; }
/* What it is now stands under the total. Where the rest of the line is too short for it, it takes the next one, in any language. */
.track { position: relative; display: flex; flex-wrap: wrap; align-items: center; }
.track::before { content: ""; flex: none; inline-size: calc(var(--_end) + var(--ui-space-1)); block-size: 0.8lh; }
.ships { flex: none; flex-wrap: nowrap; margin-inline-start: auto; column-gap: var(--ui-space-1); white-space: nowrap; }
/* What was promised stands at its mark. */
.promised { white-space: nowrap; }
li:not([data-side]) .promised { position: absolute; inset-block-start: 0; inset-inline-end: calc(100% - var(--_from) + var(--ui-space-2)); }
li[data-side] .promised { order: 1; margin-inline-start: var(--ui-space-2); }
li:not([data-side]) .said { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
.delay, .was, .wish { position: absolute; inset-block-start: 0.3em; block-size: 0.8em; inset-inline-start: var(--_from); }
.delay { inline-size: calc(var(--_to) - var(--_from)); background: var(--ui-danger); transition: inline-size var(--ui-duration-move) var(--ui-ease-out); }
/* As the bars above are left behind by a fix. */
.was { inline-size: calc(var(--_was) - var(--_from)); border: 1px solid var(--ui-ink-2); border-inline-start: 0; }
.wish { inset-block-start: 0.1em; block-size: 1.2em; inline-size: 2px; margin-inline-start: -1px; background: var(--ui-ink); }
@media (forced-colors: active) { .delay, .wish { border: 1px solid; } }
</style>
