<script setup lang="ts">
// Badge: a word or a number someone has to notice. Soft tokens per variant (D36), variant and size as
// attributes (D41), the corners of the look (--ui-radius-badge), a count round. `plain` is the same
// thing without a ground, for the normal case beside it. With `removable` it has a button that takes
// it away; the page removes it, the focus goes to its neighbour.
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'

const props = withDefaults(defineProps<{
  variant?: 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger' | undefined
  size?: 'sm' | 'md' | undefined
  /** No ground, the size of the text around it: the normal case. A dot keeps the variant's colour. */
  plain?: boolean | undefined
  dot?: boolean | undefined
  /** A number instead of the slot. */
  count?: number | undefined
  /** The highest number that is written out: 99 shows 120 as "99+". */
  max?: number | undefined
  /** What a screen reader says instead of the bare number: "3 bills to check". */
  label?: string | undefined
  removable?: boolean | undefined
}>(), { variant: 'neutral', size: 'md' })

const emit = defineEmits<{ remove: [] }>()
const { t, locale } = useI18n()
const id = useId()
const text = ref<HTMLElement | null>(null)

const number = computed(() => {
  if (props.count === undefined) return ''
  const format = (value: number) => new Intl.NumberFormat(locale.value).format(value)
  return props.max !== undefined && props.count > props.max ? `${format(props.max)}+` : format(props.count)
})

function remove(): void {
  const back = rememberFocus()
  emit('remove')
  void nextTick(back)
}

/** The whole text for the pointer, only where a part of it is missing. */
function tell(): void {
  if (text.value) text.value.title = text.value.scrollWidth > text.value.clientWidth ? text.value.textContent!.trim() : ''
}
</script>

<template>
  <span class="ui-badge" :data-variant="variant" :data-size="size" :data-plain="plain || undefined" :data-count="count !== undefined || undefined" :data-removable="removable || undefined">
    <span v-if="dot" class="ui-badge__dot" aria-hidden="true" />
    <slot name="icon" />
    <template v-if="count !== undefined"><span :aria-hidden="label ? 'true' : undefined">{{ number }}</span><span v-if="label" class="ui-visually-hidden">{{ label }}</span></template>
    <span v-else :id="removable ? `${id}-text` : undefined" ref="text" class="ui-badge__text" @pointerenter="tell"><slot /></span>
    <button v-if="removable" :id="id" type="button" class="ui-badge__remove" :aria-label="t('ui.remove')" :aria-labelledby="`${id} ${id}-text`" @click="remove" @keydown.delete.prevent="remove"><Icon name="x" /></button>
  </span>
</template>

<style scoped>
.ui-badge {
  --ui-icon-md: 0.875rem;
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--ui-space-1);
  min-height: var(--ui-space-6);
  max-width: calc(100% + var(--ui-badge-hang, 0px));
  /* In a column of text a surrounding lets the ground hang out, so that the words stand under each other. */
  margin-inline-start: calc(-1 * var(--ui-badge-hang, 0px));
  padding-inline: var(--ui-space-2);
  /* Without a ground (forced colours) this is its edge. */
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-badge);
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-medium);
  line-height: 1.25;
  white-space: nowrap;
  vertical-align: middle;
  /* Another state: the colour goes over, so that the eye can follow it. */
  transition: background-color var(--ui-duration) var(--ui-ease), color var(--ui-duration) var(--ui-ease);
}
.ui-badge[data-size="sm"] { min-height: var(--ui-space-5); padding-inline: calc(var(--ui-space-1) * 1.5); }
/* Round, unless the look has no round parts: a badge radius of 0 stays 0. */
.ui-badge[data-count] { justify-content: center; min-width: var(--ui-space-6); border-radius: min(var(--ui-radius-pill), calc(var(--ui-radius-badge) * 999)); }
.ui-badge[data-count][data-size="sm"] { min-width: var(--ui-space-5); padding-inline: var(--ui-space-1); }
.ui-badge__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }

/* Mixed from the ink with transparency: a grey of its own on a hovered row and in a grey column too. */
.ui-badge[data-variant="neutral"] { --_dot: var(--ui-muted); background: color-mix(in srgb, var(--ui-ink) 9%, transparent); color: var(--ui-ink-2); }
.ui-badge[data-variant="accent"] { --_dot: var(--ui-accent); background: var(--ui-accent-soft); color: var(--ui-on-accent-soft); }
.ui-badge[data-variant="info"] { --_dot: var(--ui-info); background: var(--ui-info-soft); color: var(--ui-on-info-soft); }
.ui-badge[data-variant="success"] { --_dot: var(--ui-success); background: var(--ui-success-soft); color: var(--ui-on-success-soft); }
.ui-badge[data-variant="warning"] { --_dot: var(--ui-warning); background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); }
.ui-badge[data-variant="danger"] { --_dot: var(--ui-danger); background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); }

.ui-badge[data-plain] { gap: var(--ui-space-2); min-height: 0; margin-inline-start: 0; padding: 0; border: 0; background: none; color: inherit; font-size: inherit; font-weight: inherit; vertical-align: baseline; }

.ui-badge__dot { flex: none; width: 0.375rem; height: 0.375rem; border-radius: var(--ui-radius-pill); background: var(--_dot); transition: background-color var(--ui-duration) var(--ui-ease); }
.ui-badge[data-plain] > .ui-badge__dot { width: 0.5rem; height: 0.5rem; }

.ui-badge[data-removable] { padding-inline-end: 0; }
.ui-badge__remove {
  display: inline-grid;
  flex: none;
  align-self: stretch;
  place-items: center;
  width: var(--ui-space-6);
  /* The target reaches over the edge of the Badge. */
  margin-block: calc(-1 * var(--ui-border-width));
  margin-inline-end: calc(-1 * var(--ui-border-width));
  padding: 0;
  background: none;
  border: 0;
  border-radius: inherit;
  color: inherit;
}
@media (hover: hover) {
  .ui-badge__remove:hover { background: color-mix(in srgb, currentColor 14%, transparent); }
}
.ui-badge__remove:active { background: color-mix(in srgb, currentColor 24%, transparent); }
.ui-badge__remove:focus-visible { outline-offset: calc(var(--ui-border-width) * -1); }
@media (pointer: coarse) {
  .ui-badge[data-removable] { min-height: var(--ui-touch-min); font-size: var(--ui-text-sm); }
  .ui-badge__remove { width: var(--ui-touch-min); }
}
@media (forced-colors: active) {
  .ui-badge__dot { forced-color-adjust: none; background: CanvasText; }
}
</style>
