<script setup lang="ts">
// LanesHead: what is written above the time, and in the corner the name of the rows and the few tools.
import { computed, inject } from 'vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { headOf, type Tick } from './axis'
import { lanesKey } from './context'

const props = defineProps<{ heading?: string | undefined; label: string; now: number; showNow: boolean; /** There is more to see that way. */ out: boolean; in: boolean; asTable: boolean; weekNumbers: boolean }>()
defineEmits<{ now: []; zoom: [by: 1 | -1]; table: [] }>()
const lanes = inject(lanesKey)!
const { axis, measure, words } = lanes
const { t, locale } = words

const head = computed(() => headOf(axis.value, measure.px.value, locale.value, props.now, props.weekNumbers ? (number) => `${t('ui.weekShort')} ${number}` : undefined))
const here = computed(() => (props.showNow && !head.value.ticks.some((tick) => tick.now) ? axis.value.at(props.now) : undefined))
const hours = computed(() => axis.value.scale === 'hours')
const nowText = computed(() => (hours.value ? words.clock(props.now) : t('ui.lanesToday')))
const half = computed(() => measure.textWidth(nowText.value) / 2 + 8)
const width = computed(() => axis.value.units * measure.px.value)
/** Its middle in px: at the ends of the time it stands beside its line, where all of it can be read. */
const nowAt = computed(() => (here.value === undefined ? undefined : Math.max(Math.min(here.value * measure.px.value, width.value - half.value), half.value)))
/** All of the time is in sight: there is nowhere to go back from. */
const fits = computed(() => {
  const { box, name, ends } = measure.size.value
  return box > 0 && width.value <= box - name - ends + 1
})
/** A label with too little room to the end, or under the one that says now, is left out: half a word says nothing. */
function labelOf(tick: Tick): string {
  const start = tick.at * measure.px.value + 8
  const end = start + measure.textWidth(tick.label)
  const now = nowAt.value
  return end > width.value || (now !== undefined && start < now + half.value && end > now - half.value) ? '' : tick.label
}
const brief = computed(() => new Intl.DateTimeFormat(locale.value, hours.value ? { weekday: 'short', day: 'numeric' } : { month: 'short' }))
/** The names of the months, or in hours of the days: whole, or short where one comes into sight at the end, or not yet. The first one that is read says the year, and so does each January. */
const names = computed(() => {
  const { from, to } = measure.sight.value
  let known = false
  return head.value.groups.map(({ at, size, label, plain }) => {
    if (at >= to) return label
    // It is written larger than what is measured here.
    const room = ((Math.min(at + size, to) - Math.max(at, from)) * measure.px.value - 16) / 1.2
    const whole = known && plain !== undefined && label !== '' ? plain : label
    const name = [whole, brief.value.format(axis.value.timeAt(at))].find((text) => measure.textWidth(text) <= room) ?? ''
    if (at + size > from && name === label && name !== '') known = true
    return name
  })
})
const range = computed(() => words.range())
</script>

<template>
  <div class="ui-lanes__head" role="row" aria-rowindex="1" :data-flat="axis.scale === 'elapsed' || undefined">
    <div class="ui-lanes__corner" role="columnheader" data-lanes-part="name">
      <span class="ui-lanes__tools">
        <Button v-if="showNow && !fits" class="ui-lanes__today" size="sm" variant="ghost" @click="$emit('now')">{{ hours ? t('ui.lanesNow') : t('ui.lanesToday') }}</Button>
        <Button size="sm" variant="ghost" :label="t('ui.lanesZoomOut')" :disabled="!out" @click="$emit('zoom', -1)"><template #icon><Icon name="zoom-out" /></template></Button>
        <Button size="sm" variant="ghost" :label="t('ui.lanesZoomIn')" :disabled="!props.in" @click="$emit('zoom', 1)"><template #icon><Icon name="zoom-in" /></template></Button>
        <Button v-if="asTable" size="sm" variant="ghost" :label="t('ui.lanesAsTable')" data-lanes-swap @click="$emit('table')"><template #icon><Icon name="list" /></template></Button>
      </span>
      <span class="ui-lanes__heading">{{ heading }}</span>
    </div>
    <div class="ui-lanes__scale" role="columnheader" :aria-label="`${label}, ${range}`" :data-groups="head.groups.length > 0 || undefined">
      <span v-for="(group, index) in head.groups" :key="group.key" class="ui-lanes__group" :style="{ '--at': group.at, '--size': group.size }"><span>{{ names[index] }}</span></span>
      <span v-for="tick in head.ticks" :key="tick.key" class="ui-lanes__tick" :data-now="tick.now || undefined" :data-point="axis.scale === 'hours' || axis.scale === 'elapsed' || undefined" :style="{ '--at': tick.at, '--size': tick.size }">{{ labelOf(tick) }}</span>
      <span v-if="nowAt !== undefined" class="ui-lanes__now-label" :style="{ '--at': nowAt / measure.px.value }">{{ nowText }}</span>
    </div>
    <div v-if="lanes.columns().length > 0" class="ui-lanes__heads" data-lanes-part="ends">
      <div v-for="column in lanes.columns()" :key="column.key" class="ui-lanes__col" role="columnheader">{{ column.label }}</div>
    </div>
  </div>
</template>

<style scoped>
.ui-lanes__head {
  position: sticky;
  z-index: 4;
  inset-block-start: 0;
  display: flex;
  inline-size: max-content;
  min-inline-size: 100%;
  background: var(--ui-table-head);
  border-block-end: var(--ui-border-width) solid var(--ui-border);
  color: var(--ui-on-table-head);
  font-size: var(--ui-text-xs);
  --ui-button-ghost-ink: var(--ui-on-table-head);
}
.ui-lanes__corner {
  position: sticky;
  z-index: 1;
  inset-inline-start: 0;
  display: flex;
  flex: none;
  flex-direction: column;
  justify-content: space-between;
  inline-size: var(--_name);
  padding-block: var(--ui-space-1) var(--ui-space-2);
  padding-inline: var(--ui-space-3) var(--ui-space-1);
  background: var(--ui-table-head);
  border-inline-end: var(--ui-border-width) solid var(--ui-border);
}
.ui-lanes__tools { display: flex; gap: 0; justify-content: flex-end; }
/* The corner is always in sight. Without this the focus on one of its buttons would scroll the time back to its start. */
.ui-lanes__tools > * { scroll-margin-block-start: -4.5rem; scroll-margin-inline-start: calc(-1 * (var(--_name) + var(--ui-space-8))); }
/* Its word stands over the heading: the button's own room hangs out. */
.ui-lanes__today { margin-inline: calc(-1 * (var(--ui-space-3) + var(--ui-border-width))) auto; }
/* On a phone it has the place of the heading: the names say what they are, and the way back to now is needed most there. */
@media (max-width: 40rem) {
  .ui-lanes__corner { padding-inline: 0; }
  .ui-lanes__heading { padding-inline: var(--ui-space-3); }
  .ui-lanes__tools { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); justify-items: center; }
  .ui-lanes__today { grid-area: 2 / 1 / auto / -1; justify-self: start; min-block-size: max(2rem, var(--ui-touch-floor)); block-size: max(2rem, var(--ui-touch-floor)); margin: 0; }
  .ui-lanes__tools:has(.ui-lanes__today) + .ui-lanes__heading { position: absolute; inline-size: 1px; block-size: 1px; clip-path: inset(50%); }
}
/* So for a finger where the bars have two lines: their days need the room more than the names do. */
@media (pointer: coarse) and (min-width: 40.0625rem) {
  .ui-lanes[data-tall] .ui-lanes__tools { flex-wrap: wrap; }
  /* Under the others, also where there is room beside them. */
  .ui-lanes[data-tall] .ui-lanes__tools:has(.ui-lanes__today)::after { content: ""; order: 1; flex-basis: 100%; }
  .ui-lanes[data-tall] .ui-lanes__today { order: 2; min-block-size: max(2rem, var(--ui-touch-floor)); block-size: max(2rem, var(--ui-touch-floor)); }
  .ui-lanes[data-tall] .ui-lanes__tools:has(.ui-lanes__today) + .ui-lanes__heading { position: absolute; inline-size: 1px; block-size: 1px; clip-path: inset(50%); }
}
.ui-lanes__heading { overflow: hidden; font-weight: var(--ui-weight-medium); text-overflow: ellipsis; white-space: nowrap; }
.ui-lanes__scale { position: relative; flex: none; inline-size: calc(var(--u) * var(--units)); min-block-size: 4rem; }
.ui-lanes__group, .ui-lanes__tick { position: absolute; inset-inline-start: calc(var(--u) * var(--at)); inline-size: calc(var(--u) * var(--size)); white-space: nowrap; }
.ui-lanes__group { inset-block-start: 0; block-size: 2rem; border-inline-start: var(--ui-border-width) solid var(--ui-table-rule); color: var(--ui-on-table-head-active); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); line-height: 2rem; }
.ui-lanes__group:first-child { border-inline-start-color: transparent; }
/* The month stays readable while its days scroll by. */
.ui-lanes__group > span { position: sticky; inset-inline-start: var(--_name); display: inline-block; padding-inline: var(--ui-space-2); }
.ui-lanes__tick { inset-block-end: 0; block-size: 2rem; padding-inline: var(--ui-space-2); line-height: 2rem; }
.ui-lanes__tick::before { content: ""; position: absolute; inset-block-end: 0; inset-inline-start: 0; inline-size: var(--ui-border-width); block-size: 0.375rem; background: currentcolor; opacity: 0.6; }
.ui-lanes__tick[data-now] { color: var(--ui-on-table-head-active); font-weight: var(--ui-weight-semibold); }
.ui-lanes__now-label {
  position: absolute;
  inset-block-end: 0.25rem;
  inset-inline-start: calc(var(--u) * var(--at));
  padding-inline: var(--ui-space-1);
  translate: calc(var(--_side, 1) * -50%) 0;
  background: var(--ui-ink);
  border-radius: var(--ui-radius-sm);
  color: var(--ui-surface);
  font-weight: var(--ui-weight-medium);
  line-height: 1.5rem;
  white-space: nowrap;
}
/* Seconds have nothing over them: one line is enough. */
@media (min-width: 40.0625rem) {
  .ui-lanes__head[data-flat] .ui-lanes__corner { flex-direction: row-reverse; align-items: center; padding-block: 0; }
  .ui-lanes__head[data-flat] .ui-lanes__scale { min-block-size: 2.25rem; }
}
.ui-lanes__heads { position: sticky; z-index: 1; inset-inline-end: 0; display: flex; flex: none; align-items: flex-end; background: var(--ui-table-head); }
.ui-lanes__col { inline-size: var(--_value); padding-inline: var(--ui-space-2) var(--ui-space-3); font-weight: var(--ui-weight-medium); line-height: 2rem; text-align: end; }
</style>
