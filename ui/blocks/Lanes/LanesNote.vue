<script setup lang="ts">
// LanesNote: the small card at a bar. At rest: its dates, its length, its state, what it waits for. In the
// hand: the new dates, what gives way to it and what then contradicts, or why it may not stand there.
import { computed, inject, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Icon from '../../Icon/Icon.vue'
import { follow, type Box } from '../../place'
import { lanesKey } from './context'
import type { Shown } from './lanes'
import type { Draft } from './moving'
import type { Tie } from './ties'

const props = defineProps<{
  item: Shown | undefined
  draft?: Draft | undefined
  /** A link is being drawn to it. */
  tie?: Tie | undefined
  /** "5 working days to spare before Inspection". */
  spare?: { text: string; before: string } | undefined
  /** Why the last move was not made. */
  refusal?: string | undefined
  /** What the move would overload out of sight. */
  strained?: readonly string[] | undefined
  anchor: () => Element | Box | null
  /** The row it is over, when that is another one. */
  rowLabel?: string | undefined
}>()
defineSlots<{ default?: (props: { item: Shown['item'] }) => unknown }>()

const lanes = inject(lanesKey)!
const { words } = lanes
const { t } = words
const panel = ref<HTMLElement | null>(null)
let leave = (): void => {}

watch(() => props.item && (props.draft ? 'draft' : props.tie ? `tie ${props.item.id}` : props.refusal ?? props.item.id), async (now) => {
  leave()
  if (now === undefined) return
  await nextTick()
  if (!panel.value) return
  panel.value.showPopover?.()
  leave = follow(props.anchor, panel.value, () => ({ placement: 'top', align: 'start', gap: 6 }), () => {})
}, { immediate: true, flush: 'post' })
onBeforeUnmount(() => leave())

const names = (ids: readonly string[]): string => words.list(ids.filter((id) => lanes.itemOf(id)).map((id) => lanes.nameOf(id, props.item?.id)))
/** What the last line names already is not said twice. */
const waiting = computed(() => (props.item ? lanes.waiting.value.get(props.item.id) ?? [] : []).filter((id, _, all) => all.length > 1 || id !== props.spare?.before))
const conflicts = computed(() => (props.draft ? props.draft.conflicts : props.tie ? [props.tie.conflict].filter((each) => each !== undefined) : (props.item && lanes.conflicts.value.get(props.item.id)) ?? []))
const refused = computed(() => props.draft?.refused ?? props.tie?.refused ?? props.refusal)
const dates = computed(() => props.item && words.dates(props.draft ? { ...props.item, start: props.draft.start, end: props.draft.end } : props.item))
const length = computed(() => props.item && words.length(props.draft ? { ...props.item, start: props.draft.start, end: props.draft.end } : props.item))
</script>

<template>
  <div v-if="item" ref="panel" popover="manual" class="ui-lanes__note ui-panel" :data-draft="draft ? '' : undefined" :aria-hidden="refusal && !draft ? undefined : 'true'" :role="refusal && !draft ? 'alert' : undefined">
    <p class="ui-lanes__note-name">{{ item.item.label }}<template v-if="draft && rowLabel"> <span class="ui-lanes__note-quiet">{{ rowLabel }}</span></template></p>
    <p v-if="tie && refused === undefined" class="ui-lanes__note-dates">{{ t('ui.lanesAfterLine', { names: names([tie.after]) }) }}</p>
    <p v-if="!tie && !(refusal && !draft)" class="ui-lanes__note-dates">{{ dates }}<span v-if="length" class="ui-lanes__note-quiet">{{ length }}</span></p>
    <template v-if="!draft && !tie && !refusal">
      <p class="ui-lanes__note-line ui-lanes__note-state">{{ words.state(item) }}<template v-if="item.item.load !== undefined">, {{ lanes.loadText(item.item.load) }}</template><span v-if="item.item.note" class="ui-lanes__note-quiet">{{ item.item.note }}</span></p>
      <p v-if="typeof item.item.fixed === 'string'" class="ui-lanes__note-line">{{ item.item.fixed }}</p>
      <p v-if="names(item.after)" class="ui-lanes__note-line">{{ t('ui.lanesAfterLine', { names: names(item.after) }) }}</p>
      <p v-if="names(waiting)" class="ui-lanes__note-line">{{ t('ui.lanesHoldsUpLine', { names: names(waiting) }) }}</p>
      <p v-if="item.item.problem" class="ui-lanes__note-line" data-problem><Icon name="triangle-exclamation-point" size="sm" />{{ item.item.problem }}</p>
      <slot :item="item.item" />
    </template>
    <p v-if="refused !== undefined" class="ui-lanes__note-line" data-problem><Icon name="ban" size="sm" />{{ refused }}</p>
    <template v-else>
      <p v-if="draft && draft.pushed.length > 0" class="ui-lanes__note-line">{{ words.follows(draft.pushed, lanes, draft.id) }}</p>
      <p v-for="conflict in conflicts.slice(0, 3)" :key="`${conflict.id} ${conflict.after}`" class="ui-lanes__note-line" data-problem><Icon name="triangle-exclamation-point" size="sm" />{{ words.conflict(conflict, lanes) }}</p>
      <p v-for="text in draft ? strained : []" :key="text" class="ui-lanes__note-line" data-problem><Icon name="triangle-exclamation-point" size="sm" />{{ text }}</p>
      <p v-if="spare && !tie" class="ui-lanes__note-line">{{ spare.text }}</p>
    </template>
  </div>
</template>

<style scoped>
.ui-lanes__note {
  position: fixed;
  inset: auto;
  max-inline-size: min(22rem, calc(100vw - var(--ui-space-4)));
  margin: 0;
  padding: var(--ui-space-2) var(--ui-space-3);
  background: var(--ui-raised);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-control);
  box-shadow: var(--ui-shadow-md);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  line-height: var(--ui-leading);
  pointer-events: none;
}
.ui-lanes__note-name { font-weight: var(--ui-weight-semibold); }
.ui-lanes__note-name, .ui-lanes__note-dates, .ui-lanes__note-state { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
.ui-lanes__note-quiet { unicode-bidi: plaintext; color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.ui-lanes__note[data-draft] .ui-lanes__note-dates { font-weight: var(--ui-weight-medium); }
.ui-lanes__note[data-draft] .ui-lanes__note-name { color: var(--ui-ink-2); font-weight: var(--ui-weight-normal); }
.ui-lanes__note-line { color: var(--ui-ink-2); }
.ui-lanes__note-line[data-problem] { display: flex; gap: var(--ui-space-2); color: var(--ui-danger); }
.ui-lanes__note-line[data-problem] > :deep(svg) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
</style>
