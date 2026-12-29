<script setup lang="ts">
// Badge: a word or a number someone has to notice. Soft tokens per variant (D36), variant and size as
// attributes (D41), the corners of the look (--ui-radius-badge), a count round. `plain` is the same
// thing without a ground, for the normal case beside it; one that is told not to be plain stands among
// plain ones, so its ground hangs out and the words keep one line. With `removable` it has a button that takes
// it away; the page removes it, the focus goes to its neighbour.
import { computed, nextTick, onMounted, onUpdated, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import Tooltip from '../Tooltip/Tooltip.vue'

const props = withDefaults(defineProps<{
  variant?: 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger' | undefined
  size?: 'sm' | 'md' | undefined
  /** No ground, the size of the text around it: the normal case. A dot keeps the variant's colour. `false`, written out, is the one among plain ones: its ground hangs out of the column. */
  plain?: boolean | undefined
  dot?: boolean | undefined
  /** A number instead of the slot. */
  count?: number | undefined
  /** The highest number that is written out: 99 shows 120 as "99+". */
  max?: number | undefined
  /** What a screen reader says instead of the bare number: "3 bills to check". */
  label?: string | undefined
  removable?: boolean | undefined
}>(), { variant: 'neutral', size: 'md', plain: undefined })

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
/** The focus goes on to the next cross: a key that is held down would take away one after the other. */
function onKey(event: KeyboardEvent): void {
  const takes = event.key === 'Delete' || event.key === 'Backspace'
  if (!takes && !(event.repeat && event.key === 'Enter')) return
  event.preventDefault()
  if (!event.repeat) remove()
}

/** What the cross takes away, whole: for its tooltip, where the text beside it may be cut. */
const whole = ref('')
const read = (): void => { if (props.removable) whole.value = (props.label ?? text.value?.textContent ?? '').trim() }
onMounted(read)
onUpdated(read)

/** The whole text for the pointer, only where a part of it is missing. */
function tell(): void {
  if (text.value) text.value.title = text.value.scrollWidth > text.value.clientWidth ? text.value.textContent!.trim() : ''
}
</script>

<template>
  <span class="ui-badge" :data-variant="variant" :data-size="size" :data-plain="plain || undefined" :data-hang="plain === false || undefined" :data-count="count !== undefined || undefined" :data-removable="removable || undefined">
    <span v-if="dot" class="ui-badge__dot" aria-hidden="true" />
    <slot name="icon" />
    <template v-if="count !== undefined"><span ref="text" dir="ltr" :id="removable && !label ? `${id}-text` : undefined" :aria-hidden="label ? 'true' : undefined">{{ number }}</span><span v-if="label" :id="removable ? `${id}-text` : undefined" class="ui-visually-hidden">{{ label }}</span></template>
    <span v-else :id="removable ? `${id}-text` : undefined" ref="text" class="ui-badge__text" @pointerenter="tell"><slot /></span>
    <button v-if="removable" :id="id" type="button" class="ui-badge__remove" :aria-label="t('ui.remove')" :aria-labelledby="`${id} ${id}-text`" @click="remove" @keydown="onKey"><Icon name="x" /><Tooltip :text="`${t('ui.remove')} ${whole}`" kind="label" /></button>
  </span>
</template>

<style scoped>
/* Without weight, so that a list it leaves can take it out of the row and fade it (ui/motion.css, ui-list).
   Another state: the colour goes over, so that the eye can follow it. */
:where(.ui-badge) {
  position: relative;
  transition: background-color var(--ui-duration) var(--ui-ease), border-color var(--ui-duration) var(--ui-ease), color var(--ui-duration) var(--ui-ease);
}
.ui-badge {
  --ui-icon-md: 0.875rem;
  --_px: var(--ui-space-2);
  --_gap: var(--ui-space-1);
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--_gap);
  min-height: var(--ui-space-6);
  max-width: 100%;
  padding-inline: var(--_px);
  /* Its edge where a look draws one, and in forced colours, which leave no ground. */
  border: var(--ui-border-width) solid color-mix(in srgb, var(--_dot) var(--ui-badge-line), transparent);
  border-radius: var(--ui-radius-badge);
  /* A tint of what is under it, not of a card: it has a shape of its own on the page, on a hovered row
     and in a grey column too. The words on it are measured in the test. */
  background: color-mix(in srgb, var(--_dot) var(--ui-badge-tint), transparent);
  /* Its own face, also in a heading that has another one. */
  font-family: var(--ui-font-sans);
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-medium);
  line-height: 1.25;
  white-space: nowrap;
  vertical-align: middle;
}
/* The line of its words is the line of the text around it, also with a dot or an icon before them. */
.ui-badge::before { content: "\200b"; width: 0; margin-inline-end: calc(-1 * var(--_gap)); }
/* Among plain ones: the words stand under theirs, and the row is as high as the others. */
.ui-badge[data-hang] { --_out: calc(var(--_px) + var(--ui-border-width)); max-width: calc(100% + var(--_out)); margin-block: calc(-1 * var(--ui-space-1)); margin-inline-start: calc(-1 * var(--_out)); }
.ui-badge[data-size="sm"] { --_px: calc(var(--ui-space-1) * 1.5); min-height: var(--ui-space-5); }
/* Round, unless the look has no round parts: a badge radius of 0 stays 0. */
.ui-badge[data-count] { justify-content: center; min-width: var(--ui-space-6); border-radius: min(var(--ui-radius-pill), calc(var(--ui-radius-badge) * 999)); }
.ui-badge[data-count][data-size="sm"] { min-width: var(--ui-space-5); padding-inline: var(--ui-space-1); }
.ui-badge__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }

.ui-badge[data-variant="neutral"] { --_dot: var(--ui-muted); background: color-mix(in srgb, var(--ui-ink) min(9%, calc(0.56 * var(--ui-badge-tint))), transparent); color: var(--ui-badge-neutral-ink, var(--ui-ink-2)); }
.ui-badge[data-variant="accent"] { --_dot: var(--ui-accent); background: var(--ui-badge-accent); color: var(--ui-on-badge-accent); }
.ui-badge[data-variant="info"] { --_dot: var(--ui-info); color: var(--ui-on-badge, var(--ui-on-info-soft)); }
.ui-badge[data-variant="success"] { --_dot: var(--ui-success); color: var(--ui-on-badge, var(--ui-on-success-soft)); }
.ui-badge[data-variant="warning"] { --_dot: var(--ui-warning); background: var(--ui-badge-warning); color: var(--ui-on-badge, var(--ui-on-badge-warning)); }
.ui-badge[data-variant="danger"] { --_dot: var(--ui-danger); background: var(--ui-badge-danger); color: var(--ui-on-badge, var(--ui-on-danger-soft)); }

.ui-badge[data-plain] { --_gap: var(--ui-space-2); min-height: 0; padding: 0; border: 0; background: none; color: inherit; font-family: inherit; font-size: inherit; font-weight: inherit; vertical-align: baseline; }

.ui-badge__dot { flex: none; width: 0.375rem; height: 0.375rem; border-radius: var(--ui-radius-pill); background: var(--ui-on-badge, var(--_dot)); transition: background-color var(--ui-duration) var(--ui-ease); }
/* Its ground is the accent itself in a look that fills this Badge, and a dot of the same colour is none. */
.ui-badge[data-variant="accent"]:not([data-plain]) > .ui-badge__dot { background: currentColor; }
.ui-badge[data-plain] > .ui-badge__dot { width: 0.5rem; height: 0.5rem; background: var(--_dot); }

.ui-badge[data-removable] { padding-inline-end: 0; }
.ui-badge__remove {
  position: relative;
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
/* 24px high also in a small one: over its edge, where nothing else is pressed. */
.ui-badge[data-size="sm"] .ui-badge__remove::before { content: ""; position: absolute; inset: calc((var(--ui-space-5) - var(--ui-space-6)) / 2) 0; }
/* Drawn in the ink of its Badge: one filled with the accent has the colour of the ring. */
.ui-badge__remove:focus-visible { outline-color: currentColor; outline-offset: -2px; }
@media (pointer: coarse) {
  .ui-badge[data-removable] { min-height: var(--ui-touch-min); font-size: var(--ui-text-sm); }
  /* It is high enough for two lines, and no pointer rests on it that could ask for the rest: none is missing. */
  .ui-badge[data-removable] .ui-badge__text { padding-block: var(--ui-space-1); white-space: normal; overflow-wrap: anywhere; }
  .ui-badge__remove { width: var(--ui-touch-min); }
}
@media (forced-colors: active) {
  .ui-badge[data-variant] { --_dot: CanvasText; }
  .ui-badge__dot { forced-color-adjust: none; }
}
</style>
