<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface Waiting {
  key: string
  /** How many, and behind `to` stand exactly these. */
  count: number
  /** What they are, in the number of `count`: "orders wait for payment". */
  text: string
  /** What of it is past its time. */
  late?: string
  to: RouteLocationRaw
}
</script>

<script setup lang="ts">
// What waits for somebody, one line each: how many, what, and what of it is late. The whole line leads to
// the rows it counts. A line that is worked off goes, the others close up.
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'

defineProps<{
  items: readonly Waiting[]
  loading: boolean
  /** Why a part of it is not known: what is known stays, and an empty list never says that nothing waits. */
  unread?: string | undefined
}>()
const { t } = useI18n({ useScope: 'global' })
</script>

<template>
  <div v-if="loading" class="waiting" aria-busy="true"><Skeleton v-for="row in 4" :key="row" class="waiting__shape" :width="`${[70, 55, 40, 50][row - 1]}%`" /></div>
  <template v-else>
    <TransitionGroup v-if="items.length > 0" tag="ul" name="ui-list" class="waiting">
      <li v-for="item in items" :key="item.key">
        <RouterLink :to="item.to">
          <b>{{ item.count }}</b>{{ ' ' }}
          <span class="waiting__what">{{ item.text }}{{ ' ' }}<span v-if="item.late" class="waiting__late">{{ item.late }}</span></span>
          <Icon name="chevron-right" size="sm" />
        </RouterLink>
      </li>
    </TransitionGroup>
    <p v-if="unread" class="waiting__unread">{{ unread }}</p>
    <EmptyState v-else-if="items.length === 0" kind="all-clear" :title="t('home.dashboard.waiting.none')" :description="t('home.dashboard.waiting.noneHint')" />
  </template>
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
.waiting__what { min-width: 0; color: var(--ui-link-name); }
.waiting__late { display: block; color: var(--ui-danger); font-size: var(--ui-text-sm); }
/* The drawing, not its box, ends on the edge. */
.ui-icon { align-self: center; margin-inline-end: calc(-0.25 * var(--ui-icon-sm)); color: var(--ui-muted); }
[dir="rtl"] .ui-icon { scale: -1 1; }
.waiting__shape { grid-column: 1 / -1; margin-block: var(--_pad); }
.waiting__unread { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.waiting + .waiting__unread { margin-block-start: var(--ui-space-3); }
</style>
