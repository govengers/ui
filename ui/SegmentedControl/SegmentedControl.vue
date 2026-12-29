<script setup lang="ts" generic="Value extends string | number">
// SegmentedControl: two to five short choices beside each other, one of them on. Radios underneath, so
// the arrow keys move the choice and a form can post it. All segments are equally wide: the marker
// slides by whole segments and nothing has to be measured for it.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useField, useReset } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import Tooltip from '../Tooltip/Tooltip.vue'

const props = withDefaults(defineProps<{
  modelValue?: Value | null | undefined
  options: readonly { value: Value; label: string; icon?: IconName | undefined; count?: number | undefined; disabled?: boolean | undefined }[]
  /** What is chosen here, for assistive technology ("View"). Leave it out in a `Field group`: its label is the name. */
  label?: string | undefined
  /** Icons alone; each label becomes the tooltip and stays the name. */
  iconOnly?: boolean | undefined
  size?: 'sm' | 'md' | undefined
  /** As wide as its box: in a form, on a phone. */
  block?: boolean | undefined
  disabled?: boolean | undefined
  /** Shared by the radios; a generated id when not set. */
  name?: string | undefined
}>(), { modelValue: null, size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: Value] }>()

const field = useField()
const id = useId()
const root = ref<HTMLElement | null>(null)
const inputs = (): HTMLInputElement[] => [...root.value?.querySelectorAll('input') ?? []]
const at = computed(() => props.options.findIndex(({ value }) => value === props.modelValue))

// The marker slides for the person who chooses: then the browser has already turned the radio when the
// model follows. For an arrow key, a push, or a choice that comes from the address, it stands there at once.
const slides = ref(false)
/** The last thing that was used here is a key. Safari does not count a radio as `:focus-visible` that an arrow key went to: the ring goes by this. */
const keyed = ref(false)
watch(at, now => { slides.value = !keyed.value && inputs().findIndex(input => input.checked) === now })

// A parent that keeps its value gets its choice back after its turn (as RadioGroup).
const settle = (): void => inputs().forEach((input, index) => { input.checked = index === at.value })
async function choose(value: Value): Promise<void> {
  slides.value = !keyed.value
  emit('update:modelValue', value)
  await nextTick()
  settle()
  follow()
}
useReset(() => inputs()[0]?.form, settle)
/** The focus in the group is on the choice, also when the parent did not take the one an arrow key went to. */
function follow(): void {
  const all = inputs()
  if (all.includes(document.activeElement as HTMLInputElement)) all.find(input => input.checked)?.focus()
}
watch(at, follow, { flush: 'post' })

// Too little room for the widest segment: the icon goes above its word and both get smaller. `needed`
// is its width with every word in one line, measured in one go with the room it has now.
const needed = ref(0)
const tight = ref(false)
let observer: ResizeObserver | undefined
function fit(): void {
  const box = root.value
  const room = box?.offsetWidth
  if (!box || !room) return
  box.toggleAttribute('data-measured', true)
  needed.value = box.offsetWidth
  box.toggleAttribute('data-measured', false)
  tight.value = needed.value > room + 1
}
onMounted(() => {
  fit()
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  // In the next frame: the other form is higher when a word breaks, and an observer that changes what it observes reports an error.
  observer = new ResizeObserver(() => requestAnimationFrame(fit))
  observer.observe(root.value)
  // Another face has other widths, and in a `block` the box does not change with it.
  document.fonts?.addEventListener('loadingdone', fit)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  document.fonts?.removeEventListener('loadingdone', fit)
})
// Other words, another width.
watch(() => [props.options, props.iconOnly, props.size], fit, { deep: true, flush: 'post' })
</script>

<template>
  <div
    ref="root"
    class="ui-segmented"
    @keydown="keyed = true"
    @pointerdown="keyed = false"
    :role="label ? 'radiogroup' : undefined"
    :aria-label="label"
    :data-size="size"
    :data-block="block || undefined"
    :data-tight="tight || undefined"
    :data-slides="slides || undefined"
    :data-keys="keyed || undefined"
    :style="{ '--ui-segmented-n': options.length, '--ui-segmented-at': Math.max(0, at), '--ui-segmented-needed': needed ? `${needed}px` : undefined }"
  >
    <span v-if="at >= 0" class="ui-segmented__marker" :data-disabled="disabled || options[at]?.disabled || undefined" />
    <label v-for="option in options" :key="option.value" class="ui-segmented__segment" :data-disabled="disabled || option.disabled || undefined">
      <input
        class="ui-segmented__control"
        type="radio"
        :name="name ?? id"
        :value="option.value"
        :checked="option.value === modelValue"
        :disabled="disabled || option.disabled"
        :required="field?.required.value || undefined"
        :aria-invalid="field?.invalid.value || undefined"
        @change="choose(option.value)"
      >
      <Icon v-if="option.icon" :name="option.icon" class="ui-segmented__icon" />
      <span :class="iconOnly && option.icon ? 'ui-visually-hidden' : 'ui-segmented__label'">{{ option.label }}</span>
      <span v-if="option.count !== undefined" class="ui-segmented__count">{{ option.count }}</span>
      <Tooltip v-if="iconOnly && option.icon" :text="option.label" kind="label" />
    </label>
  </div>
</template>

<style scoped>
/* The segments fill the whole height, so all of it can be hit; frame and marker are drawn behind them.
   Outer height as a Button and a field beside it. */
.ui-segmented {
  --_height: var(--ui-control-h);
  --_pad: var(--ui-control-px);
  position: relative;
  isolation: isolate;
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  /* Its own width, also where the box would stretch it (a Field). In a row that does not wrap it gives way, as far as short words can be read. */
  width: max-content;
  min-width: min(100%, var(--ui-segmented-needed, 0px), calc(var(--ui-segmented-n) * 3.75rem));
  max-width: 100%;
  min-height: var(--_height);
  font-family: var(--ui-font-control);
  font-size: var(--ui-text-control);
  font-weight: var(--ui-weight-control);
}
.ui-segmented[data-size="sm"] { --_height: var(--ui-control-h-sm); font-size: var(--ui-text-control-sm); }
/* As wide as it would like to be in both forms, or the room would change with the form: not `min(100%, ...)`, which a box that takes
   its width from what is in it counts as the words alone, and the small form would hold itself in place. */
.ui-segmented[data-tight] { display: grid; width: var(--ui-segmented-needed); }
.ui-segmented[data-block] { display: grid; width: 100%; }
/* Also where the page gives it a width of its own: that is the room, not what the words need. */
.ui-segmented[data-measured] { flex: none; width: max-content !important; min-width: 0 !important; max-width: none !important; }
.ui-segmented::before {
  content: "";
  position: absolute;
  z-index: -2;
  inset: 0;
  background: var(--ui-surface);
  border: var(--ui-border-width) solid var(--ui-border-strong);
  border-radius: var(--ui-radius-control);
}
.ui-segmented:has([aria-invalid="true"], :user-invalid)::before { border-color: var(--ui-danger); }

/* It lies on the frame and brings its own line: one line around the choice, not a box in a box. */
.ui-segmented__marker {
  position: absolute;
  z-index: -1;
  inset-block: 0;
  inset-inline-start: 0;
  width: calc(100% / var(--ui-segmented-n));
  translate: calc(var(--ui-segmented-at) * 100%) 0;
  background: var(--ui-current);
  border: var(--ui-border-width) solid var(--ui-current-line);
  border-radius: var(--ui-radius-control);
  print-color-adjust: exact;
}
[dir="rtl"] .ui-segmented__marker { translate: calc(var(--ui-segmented-at) * -100%) 0; }
.ui-segmented__marker[data-disabled] { opacity: var(--ui-disabled-opacity); }
.ui-segmented[data-slides] > .ui-segmented__marker { transition: translate var(--ui-duration-move) var(--ui-ease); }

.ui-segmented__segment {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-2);
  min-width: var(--_height);
  padding-inline: var(--_pad);
  color: var(--ui-ink-2);
  line-height: var(--ui-leading-tight);
  text-align: center;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--ui-duration-fast) var(--ui-ease);
}
.ui-segmented__segment:has(:checked) { --_count: var(--ui-on-current-count); color: var(--ui-on-current); }
.ui-segmented__segment[data-disabled] { cursor: not-allowed; }
/* What is chosen can still be read: its ground has stepped back already. */
.ui-segmented__segment[data-disabled]:not(:has(:checked)) > :is(.ui-segmented__icon, .ui-segmented__label, .ui-segmented__count) { opacity: var(--ui-disabled-opacity); }
.ui-segmented__segment:has(.ui-segmented__label), .ui-segmented[data-size="sm"] > .ui-segmented__segment { --ui-icon-md: var(--ui-icon-sm); }
/* The radio lies over its segment, unseen: what it answers to the pointer and to a screen magnifier is the segment. */
.ui-segmented__control { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
.ui-segmented__count { font-family: var(--ui-font-sans); color: var(--_count, var(--ui-muted)); font-weight: var(--ui-weight-normal); }

.ui-segmented[data-tight]:not([data-measured]) > .ui-segmented__segment { flex-direction: column; gap: 0; padding: var(--ui-space-1); font-size: var(--ui-text-control-sm); white-space: normal; text-wrap: balance; hyphens: auto; overflow-wrap: anywhere; }
.ui-segmented__label { max-width: 100%; }

/* Ground of a segment under the pointer, inside the frame. */
.ui-segmented__segment::before {
  --_in: calc(var(--ui-border-width) + 2px);
  content: "";
  position: absolute;
  z-index: -1;
  inset: var(--_in);
  border-radius: max(0px, calc(var(--ui-radius-control) - var(--_in)));
}
/* A line between two that are not chosen: without a choice the words would stand in one box like the text of a field. */
.ui-segmented__segment + .ui-segmented__segment::after { content: ""; position: absolute; inset-inline-start: 0; inset-block: calc(var(--_height) / 4); border-inline-start: var(--ui-border-width) solid var(--ui-border); }
.ui-segmented__segment:has(:checked)::after, .ui-segmented__segment:has(:checked) + .ui-segmented__segment::after { visibility: hidden; }
@media (hover: hover) {
  .ui-segmented__segment:not(:has(:checked), [data-disabled]):hover { color: var(--ui-ink); }
  .ui-segmented__segment:not(:has(:checked), [data-disabled]):hover::before { background: var(--ui-surface-2); }
}
.ui-segmented__segment:not(:has(:checked), [data-disabled]):active { --_count: var(--ui-ink-2); color: var(--ui-ink); }
.ui-segmented__segment:not(:has(:checked), [data-disabled]):active::before { background: var(--ui-surface-3); }
.ui-segmented__segment:has(:is(:focus-visible, [data-keys] :focus)) { border-radius: var(--ui-radius-control); outline: 2px solid var(--ui-focus); outline-offset: 2px; }

/* A trough without a line, and in it the plate that marks the current one of Tabs. The rest steps back, so that the choice is
   told by more than its ground. */
@container style(--ui-segments: trough) {
  /* Its own ground, not that of a Button: at night the grey of a Button is that of the plate. */
  .ui-segmented::before { background: color-mix(in srgb, var(--ui-ink) 8%, transparent); border-color: var(--ui-button-line); }
  .ui-segmented__marker { inset-block: 0.1875rem; margin-inline: 0.1875rem; width: calc(100% / var(--ui-segmented-n) - 0.375rem); translate: calc(var(--ui-segmented-at) * (100% + 0.375rem)) 0; background: var(--ui-tab-ground); border-color: transparent; box-shadow: var(--ui-tab-shadow); }
  [dir="rtl"] .ui-segmented__marker { translate: calc(var(--ui-segmented-at) * (-100% - 0.375rem)) 0; }
  .ui-segmented__segment { color: var(--ui-muted); }
  .ui-segmented__segment:has(:checked) { --_count: var(--ui-ink-2); color: var(--ui-on-tab); }
}

/* Windows contrast themes replace every ground: the state is drawn in the system's own colours. */
@media (forced-colors: active) {
  .ui-segmented__marker { background: Highlight; border-color: Highlight; forced-color-adjust: none; }
  .ui-segmented__segment:has(:checked), .ui-segmented__segment:has(:checked) > .ui-segmented__count { color: HighlightText; forced-color-adjust: none; }
  .ui-segmented__segment:has(:is(:focus-visible, [data-keys] :focus)) { outline-color: CanvasText; }
  /* GrayText says it alone; what is chosen and locked has the frame without the ground, or its word is lost in it. */
  .ui-segmented__segment[data-disabled], .ui-segmented__segment[data-disabled] > .ui-segmented__count { color: GrayText; }
  .ui-segmented__segment[data-disabled]:not(:has(:checked)) > :is(.ui-segmented__icon, .ui-segmented__label, .ui-segmented__count) { opacity: 1; }
  .ui-segmented__marker[data-disabled] { background: Canvas; border: 2px solid GrayText; opacity: 1; }
}
</style>
