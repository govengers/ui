<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface Waiting {
  key: string
  /** How many, and behind `to` stand exactly these; undefined while nobody has answered yet. */
  count: number | undefined
  /** What they are, in the number of `count`: "orders wait for payment". */
  text: string
  to: RouteLocationRaw
  /** What of it is past its time, with a way to these alone. */
  late?: { text: string; to: RouteLocationRaw } | undefined
}
</script>

<script setup lang="ts">
// What waits for somebody, one line each: how many, what, and under it what of it is late. The whole line leads to
// the rows it counts. A line that is worked off goes, the others close up; one whose number is still to come keeps
// its place, and the others are there already. In the slot: what waits and is no number, a job that has failed.
import { nextTick, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { rememberFocus } from '../../ui/focus'
import { vWithin } from '../../ui/rows'

const props = defineProps<{
  items: readonly Waiting[]
  /** What the slot shows is still to come: nobody says yet that nothing waits. */
  pending?: boolean | undefined
  /** Why a part of it is not known: what is known stays, and an empty list never says that nothing waits. */
  unread?: string | undefined
}>()
defineSlots<{ default?: () => unknown }>()
const { t } = useI18n({ useScope: 'global' })
const widths = [70, 55, 40, 50]
// A colleague works a line off while somebody stands on it with the keys: the next one takes the focus.
watch(() => props.items.map(({ key, late }) => key + (late ? ' late' : '')).join(), () => { if (document.activeElement?.closest('.waiting')) void nextTick(rememberFocus()) })
</script>

<template>
  <!-- What is done goes at once and the others move up: out of the list it would have lost the columns they share. -->
  <TransitionGroup v-if="items.length > 0" v-within tag="ul" name="ui-list" class="waiting" :aria-busy="items.some(({ count }) => count === undefined) || undefined" @leave="(_row, done) => done()">
    <li v-for="(item, index) in items" :key="item.key">
      <!-- The first has a second line as a rule: what of it is late. -->
      <Skeleton v-if="item.count === undefined" :lines="index === 0 ? 2 : 1" class="waiting__shape" :width="`${widths[index % 4]}%`" />
      <template v-else>
        <RouterLink :to="item.to">
          <b>{{ item.count }}</b>{{ ' ' }}
          <span class="waiting__what">{{ item.text }}</span>
          <Icon name="chevron-right" size="sm" />
        </RouterLink>
        <RouterLink v-if="item.late" :to="item.late.to" class="waiting__late">
          <span class="waiting__what">{{ item.late.text }}</span>
          <Icon name="chevron-right" size="sm" />
        </RouterLink>
      </template>
    </li>
  </TransitionGroup>
  <slot />
  <p v-if="unread" class="waiting__unread">{{ unread }}</p>
  <Skeleton v-else-if="items.length === 0 && pending" :lines="2" />
  <EmptyState v-else-if="items.length === 0 && !$slots.default" kind="all-clear" :title="t('home.dashboard.waiting.none')" :description="t('home.dashboard.waiting.noneHint')" />
</template>

<style scoped>
/* The numbers stand under each other, and the words begin on one line. */
.waiting { --_pad: var(--ui-space-2); position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; margin: calc(-1 * var(--_pad)) 0; padding: 0; list-style: none; }
li { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }
li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
a { position: relative; isolation: isolate; display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: baseline; column-gap: var(--ui-space-3); padding-block: var(--_pad); color: inherit; text-decoration: none; outline: none; }
@media (pointer: coarse) { a { min-height: var(--ui-touch-min); align-content: center; } }
/* The ground under the pointer reaches past the words on both sides. */
a::before { content: ""; position: absolute; inset: 0 calc(-1 * var(--_pad)); z-index: -1; border-radius: var(--ui-radius-sm); }
a:focus-visible::before { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
a:active::before { background: var(--ui-surface-3); }
@media (hover: hover) {
  a:hover:not(:active)::before { background: var(--ui-surface-2); }
  a:hover > .ui-icon { color: var(--ui-ink); }
}
b { text-align: end; font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); }
.waiting__what { grid-column: 2; min-width: 0; color: var(--ui-link-name); }
/* Under the line it is a part of, and as close to it as two lines of one text. */
.waiting__late { margin-block-start: calc(-1 * var(--_pad)); padding-block: 0 var(--_pad); font-size: var(--ui-text-sm); }
.waiting__late > .waiting__what { color: var(--ui-danger); }
@media (pointer: coarse) { .waiting__late { margin-block-start: 0; } }
/* The drawing, not its box, ends on the edge. */
.ui-icon { grid-column: 3; align-self: center; margin-inline-end: calc(-0.25 * var(--ui-icon-sm)); color: var(--ui-muted); }
@media print { .ui-icon { display: none; } }
.waiting__shape { grid-column: 1 / -1; margin-block: var(--_pad); }
@media (pointer: coarse) { .waiting__shape { margin-block: calc((var(--ui-touch-min) - 1lh) / 2); } }
.waiting__unread { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.waiting + .waiting__unread { margin-block-start: var(--ui-space-3); }
</style>
