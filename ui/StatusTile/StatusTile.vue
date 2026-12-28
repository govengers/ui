<script lang="ts">
export interface TileState {
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'
  /** The word for it: "Above the limit". */
  label: string
}
</script>

<script setup lang="ts">
// StatusTile: one Figure on a card of a dashboard, with a word when it is not as it should be, its
// course below and the way to the list behind it. The page reads and passes values.
import type { RouteLocationRaw } from 'vue-router'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Figure from '../Figure/Figure.vue'
import Icon from '../Icon/Icon.vue'
import { controlsIn, useKeptFocus } from '../focus'

const props = withDefaults(defineProps<{
  label: string
  /** null: not known. */
  value: number | null
  format?: ((value: number) => string) | undefined
  /** Quiet behind the number, "pcs". Not with a `format` that has one, like money. */
  unit?: string | undefined
  /** `lg`: the one that leads the row. */
  size?: 'sm' | 'md' | 'lg' | undefined
  /** What it was; the label goes on after "more than" and "less than": "in October". */
  compare?: { value: number; label: string } | undefined
  /** The comparison in percent. */
  relative?: boolean | undefined
  /** Which way is good: colours the comparison. Left out, it is neither. */
  better?: 'more' | 'less' | undefined
  /** How a difference is written, where it is not written like the value: "1.3 points". */
  formatDifference?: ((value: number) => string) | undefined
  /** A sentence in place of the comparison. */
  note?: string | undefined
  /** Only when it is not as it should be: a word on every tile is a word on none. */
  state?: TileState | undefined
  /** The list behind the number, with the filter that counts the same rows. */
  to?: RouteLocationRaw | undefined
  /** Why there is no value, in place of "Not known yet". */
  missing?: string | undefined
  loading?: boolean | undefined
  /** Why it could not be read; offers to try again. */
  error?: string | undefined
}>(), { size: 'md' })
const emit = defineEmits<{ retry: [] }>()
const slots = defineSlots<{ default?: () => unknown }>()

const { t } = useI18n()
const card = useTemplateRef('card')
const root = computed<HTMLElement | null>(() => card.value?.$el ?? null)
// When Retry goes, its link takes the focus, else the tile.
useKeptFocus(root, () => root.value && controlsIn(root.value)[0])
/** A number that is there stays while it is read again and when that fails; the line under it says so. */
const figure = computed(() => {
  const { label, value, format, unit, size, relative, better, formatDifference } = props
  const loading = props.loading && value === null && !props.error
  return {
    label, value, format, unit, size, relative, better, formatDifference, loading,
    compare: props.error ? undefined : props.compare,
    // A note is about the number: without one it says nothing.
    note: value === null ? undefined : props.error ?? props.note,
    missing: props.error ?? props.missing,
    still: props.error ? value === null : !props.compare && !props.note,
  }
})
/** A word about the number: without one, or with an old one, it says nothing. */
const word = computed(() => (props.error || props.value === null ? undefined : props.state))
</script>

<template>
  <Card ref="card" class="ui-status-tile" :to="to" :label="to ? label : undefined" :data-size="size">
    <div class="ui-status-tile__body">
      <Figure v-bind="figure" />
      <div v-if="to || word" class="ui-status-tile__end">
        <Badge v-if="word" plain dot :variant="word.tone">{{ word.label }}</Badge>
        <Icon v-if="to" name="chevron-right" size="sm" class="ui-status-tile__way" />
      </div>
      <Button v-if="error" size="sm" class="ui-status-tile__retry" data-action="retry" :aria-label="`${t('ui.retry')}: ${label}`" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button>
      <div v-if="slots.default" class="ui-status-tile__below"><slot /></div>
      <!-- A read that fails later is said, not only shown. -->
      <span class="ui-visually-hidden" role="status">{{ error && `${label}: ${error}` }}</span>
    </div>
  </Card>
</template>

<style scoped>
/* The number gets smaller rather than broken: Figure measures it against this box. */
.ui-status-tile :deep(.ui-card__body) { container-type: inline-size; }
/* The parts of the Figure stand on the tile's own grid, so that a word can stand beside its name and the
   number still has the whole width. */
.ui-status-tile__body { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: repeat(4, auto) 1fr; align-items: start; column-gap: var(--ui-space-3); height: 100%; font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.ui-status-tile__body > :deep(.ui-figure) { display: contents; }
.ui-status-tile__body :deep(.ui-figure > *) { grid-column: 1 / -1; }
.ui-status-tile__body :deep(.ui-figure > .ui-figure__label) { grid-area: 1 / 1; overflow-wrap: anywhere; }
.ui-status-tile__end { grid-area: 1 / 2; display: flex; align-items: center; gap: var(--ui-space-2); min-height: 1lh; color: var(--ui-ink-2); }
/* Little room: the word has its own line under the number. */
@container (max-width: 20rem) {
  .ui-status-tile__end:has(.ui-badge) { grid-area: auto / 1 / auto / -1; justify-content: space-between; }
}

.ui-status-tile__way { color: var(--ui-muted); }
[dir="rtl"] .ui-status-tile__way { scale: -1 1; }
@media (hover: hover) { .ui-status-tile:hover .ui-status-tile__way { color: var(--ui-ink); } }

.ui-status-tile__retry { grid-column: 1 / -1; justify-self: start; margin-block-start: var(--ui-space-2); }
/* The course stands at the foot, so that those of a row are on one line. */
.ui-status-tile__below { grid-area: 5 / 1 / auto / -1; align-self: end; margin-block-start: var(--ui-space-3); color: var(--ui-muted); }
/* In the one that leads the course takes the room that is left. */
.ui-status-tile[data-size="lg"] .ui-status-tile__below { align-self: stretch; margin-block-start: var(--ui-space-5); }
.ui-status-tile[data-size="lg"] .ui-status-tile__below > :slotted(.ui-sparkline) { height: 100%; min-height: 4.5rem; }
</style>
