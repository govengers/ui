<script setup lang="ts">
// RadioGroup: native radios under one name, drawn with CSS (appearance: none) like Checkbox, one
// label per option, as a list or as cards beside each other. The browser moves the choice with the
// arrow keys; the caller wraps it in `Field group` for the legend, and the group takes the Field's
// invalid and required state.
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useField, useReset } from '../Field/field'

export interface RadioOption {
  value: string | number
  label: string
  /** A second, muted line: what it means, or why it cannot be chosen. */
  description?: string | undefined
  /** A short fact at the far end: a price, a date. */
  detail?: string | undefined
  disabled?: boolean | undefined
}

const props = withDefaults(defineProps<{
  modelValue?: string | number | null | undefined
  options: readonly RadioOption[]
  /** cards: framed and side by side where all of them have room, else one under the other. pictures: the `extra` slot is a picture of the choice, up to four in a row. */
  layout?: 'list' | 'cards' | 'pictures' | undefined
  /** Shared by every radio; a generated id when not set. */
  name?: string | undefined
  disabled?: boolean | undefined
}>(), { modelValue: null, layout: 'list' })

const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()
defineSlots<{
  /** More about an option, under its text: a picture, a list of what is in it. Nothing to press. */
  extra?: (scope: { option: RadioOption; checked: boolean }) => unknown
}>()

const field = useField()
const id = useId()
const groupName = computed(() => props.name ?? id)
const root = ref<HTMLElement | null>(null)
const inputs = (): HTMLInputElement[] => [...root.value?.querySelectorAll<HTMLInputElement>('.ui-radio-group__control') ?? []]

// The dot moves for the person who chooses: then the browser has already turned the radio when the
// model follows. What an arrow key or a push changes is there at once.
const moves = ref(false)
/** The last thing that was used here is a key. Safari does not count a radio as `:focus-visible` that an arrow key went to: the ring goes by this. */
const keyed = ref(false)
watch(() => props.modelValue, now => { moves.value = !keyed.value && props.options[inputs().findIndex(input => input.checked)]?.value === now })

// Vue patches `checked` only when modelValue changes, so a parent that keeps its value would leave
// the clicked radio checked: after the parent had its turn, every radio follows modelValue again.
const settle = (): void => inputs().forEach((input, index) => { input.checked = props.options[index]?.value === props.modelValue })
async function choose(value: string | number): Promise<void> {
  moves.value = !keyed.value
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
watch(() => props.modelValue, follow, { flush: 'post' })
</script>

<template>
  <div ref="root" class="ui-radio-group" @keydown="keyed = true" @pointerdown="keyed = false" :data-layout="layout" :data-moves="moves || undefined" :data-keys="keyed || undefined" :style="{ '--ui-radio-group-n': options.length }">
    <label v-for="(option, index) in options" :key="option.value" class="ui-radio-group__option" :data-disabled="disabled || option.disabled || undefined">
      <input
        type="radio"
        class="ui-radio-group__control"
        :name="groupName"
        :value="option.value"
        :checked="option.value === modelValue"
        :disabled="disabled || option.disabled"
        :required="field?.required.value || undefined"
        :aria-labelledby="`${id}-${index}`"
        :aria-describedby="[option.detail && `${id}-${index}-detail`, option.description && `${id}-${index}-description`, $slots.extra && `${id}-${index}-extra`].filter(Boolean).join(' ') || undefined"
        :aria-invalid="field?.invalid.value || undefined"
        @change="choose(option.value)"
      >
      <span class="ui-radio-group__head">
        <span :id="`${id}-${index}`" class="ui-radio-group__label">{{ option.label }}</span>
        <span v-if="option.detail" :id="`${id}-${index}-detail`" class="ui-radio-group__detail">{{ option.detail }}</span>
      </span>
      <span v-if="option.description" :id="`${id}-${index}-description`" class="ui-radio-group__description">{{ option.description }}</span>
      <span v-if="$slots.extra" :id="`${id}-${index}-extra`" class="ui-radio-group__extra"><slot name="extra" :option="option" :checked="option.value === modelValue" /></span>
    </label>
  </div>
</template>

<style scoped>
.ui-radio-group { display: flex; flex-direction: column; font-size: var(--ui-text-sm); }

/* The row is the click target: a control's height, the circle centred on the first line (as Checkbox). */
.ui-radio-group__option {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  /* What is left over goes under the text, not between it and the circle. */
  grid-auto-rows: max-content;
  align-content: start;
  align-items: start;
  column-gap: var(--ui-space-3);
  width: fit-content;
  min-height: var(--ui-control-h);
  padding-block: calc((var(--ui-control-h) - 1lh) / 2);
  color: var(--ui-ink);
  overflow-wrap: anywhere;
  cursor: pointer;
}
/* Details form a column of their own. */
.ui-radio-group__option:has(.ui-radio-group__detail) { width: 100%; }
/* The circle fades, the words do not: why it cannot be chosen has to be readable. */
.ui-radio-group__option[data-disabled] { color: var(--ui-placeholder); cursor: not-allowed; }
.ui-radio-group__option[data-disabled] > .ui-radio-group__control { opacity: var(--ui-disabled-opacity); }

/* The detail stands at the far end; where it and the longest word of the label have no room beside each other, under the label. */
.ui-radio-group__head { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-3); }
.ui-radio-group__label { flex: 1 1 min-content; min-width: 0; overflow-wrap: break-word; }
.ui-radio-group__description { grid-column: 2; color: var(--ui-muted); text-wrap: pretty; }
.ui-radio-group__extra { grid-column: 2; margin-top: var(--ui-space-2); }

/* Chosen: a filled circle with a dot. */
.ui-radio-group__control {
  --_box: var(--ui-space-5);
  --_ground: var(--ui-surface);
  --_line: var(--ui-border-strong);
  --_dot: var(--ui-on-accent);
  --_ground-over: var(--ui-surface-2);
  --_line-over: color-mix(in srgb, var(--ui-border-strong) 55%, var(--ui-ink));
  --_ground-down: var(--ui-surface-3);
  display: grid;
  place-content: center;
  width: var(--_box);
  height: var(--_box);
  margin: calc((1lh - var(--_box)) / 2) 0;
  appearance: none;
  background: var(--_ground);
  border: var(--ui-border-width) solid var(--_line);
  border-radius: var(--ui-radius-pill);
  cursor: inherit;
  print-color-adjust: exact;
}
.ui-radio-group__control::before {
  content: "";
  width: calc(var(--_box) * 0.4);
  height: calc(var(--_box) * 0.4);
  background: var(--_dot);
  border-radius: var(--ui-radius-pill);
  /* Gone by size; where nothing grows, by fading. */
  scale: calc(1 - var(--ui-moves));
  opacity: var(--ui-moves);
}
.ui-radio-group__control:checked {
  --_ground: var(--ui-accent);
  --_line: var(--ui-accent);
  --_ground-over: var(--ui-accent-hover);
  --_line-over: var(--ui-accent-hover);
  --_ground-down: var(--ui-accent-active);
}
.ui-radio-group__control:checked::before { scale: 1; opacity: 1; }
/* What is wrong is the option that was chosen; with none chosen it is all of them. */
.ui-radio-group:not(:has(:checked)) .ui-radio-group__control:is([aria-invalid="true"], :user-invalid):enabled { --_line: var(--ui-danger); --_line-over: var(--ui-danger); }
.ui-radio-group__control[aria-invalid="true"]:checked { --_ground: var(--ui-danger); --_line: var(--ui-danger); --_dot: var(--ui-surface); --_ground-over: var(--ui-danger); --_line-over: var(--ui-danger); --_ground-down: var(--ui-danger); }

.ui-radio-group[data-keys] .ui-radio-group__control:focus { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ui-radio-group[data-moves] .ui-radio-group__control { transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
.ui-radio-group[data-moves] .ui-radio-group__control::before { transition: scale calc(var(--ui-moves) * var(--ui-duration-fast)) var(--ui-ease), opacity calc((1 - var(--ui-moves)) * var(--ui-duration-fast)) var(--ui-ease); }
.ui-radio-group[data-moves] .ui-radio-group__control:checked::before { transition: scale calc(var(--ui-moves) * var(--ui-duration-spring)) var(--ui-ease-spring), opacity calc((1 - var(--ui-moves)) * var(--ui-duration-fast)) var(--ui-ease); }

@media (hover: hover) {
  .ui-radio-group__option:hover > .ui-radio-group__control:enabled { background: var(--_ground-over); border-color: var(--_line-over); }
}
/* Pressed: in the first frame, as a Button (D104). */
.ui-radio-group__option:active > .ui-radio-group__control:enabled { background: var(--_ground-down); transition: none; }

/* Cards: side by side when each gets 12rem (9rem for a picture and its name), else all of them one under the other, never two and one left over.
   The basis is far below nothing or far above the whole width, so the row never breaks in between. */
.ui-radio-group[data-layout="cards"] { --_gap: var(--ui-space-3); --_least: 12rem; flex-flow: row wrap; gap: var(--_gap); margin-block-start: var(--ui-space-2); }
.ui-radio-group[data-layout="cards"]:has(.ui-radio-group__extra):not(:has(.ui-radio-group__detail, .ui-radio-group__description)) { --_least: 9rem; }
.ui-radio-group[data-layout="cards"] > .ui-radio-group__option {
  flex: 1 1 calc((var(--ui-radio-group-n) * var(--_least) + (var(--ui-radio-group-n) - 1) * var(--_gap) - 100%) * 999);
  width: auto;
  max-width: 100%;
  padding: calc(var(--ui-space-4) - var(--ui-border-width));
  background: var(--ui-surface);
  border: var(--ui-border-width) solid var(--ui-choice-line);
  border-radius: var(--ui-radius-control);
}
.ui-radio-group[data-layout="cards"] .ui-radio-group__label { font-weight: var(--ui-weight-medium); }
/* Pictures side by side stand on one line, also when the name over one of them breaks. */
.ui-radio-group[data-layout="cards"]:has(.ui-radio-group__extra):not(:has(.ui-radio-group__detail, .ui-radio-group__description)) > .ui-radio-group__option { align-content: space-between; }
.ui-radio-group[data-moves][data-layout="cards"] > .ui-radio-group__option { transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
.ui-radio-group[data-layout="cards"] > .ui-radio-group__option:has(:checked) { background: var(--ui-selected-page); border-color: var(--ui-choice-on); box-shadow: inset 0 0 0 1px var(--ui-choice-on); color: var(--ui-on-selected); }
.ui-radio-group[data-layout="cards"] > .ui-radio-group__option:has([aria-invalid="true"]:checked) { background: var(--ui-surface); border-color: var(--ui-danger); box-shadow: inset 0 0 0 1px var(--ui-danger); }
.ui-radio-group[data-layout="cards"] > .ui-radio-group__option[data-disabled] { background: transparent; border-color: var(--ui-divider); color: var(--ui-placeholder); }
@media (hover: hover) {
  .ui-radio-group[data-layout="cards"] > .ui-radio-group__option:not(:has(:checked), [data-disabled]):hover { background: var(--ui-surface-2); border-color: var(--ui-border-strong); }
}
.ui-radio-group[data-layout="cards"] > .ui-radio-group__option:not(:has(:checked), [data-disabled]):active { background: var(--ui-surface-3); transition: none; }
/* The whole card has the focus. */
.ui-radio-group[data-layout="cards"] > .ui-radio-group__option:has(:is(:focus-visible, [data-keys] :focus)) { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ui-radio-group[data-layout="cards"] .ui-radio-group__control:is(:focus-visible, [data-keys] :focus) { outline: 0; }

/* Pictures: what is chosen between can be seen. The picture has the frame, its name stands under it with the circle; no
   card around both, so that they may stand in one. The line of the chosen one keeps off a picture that has its colour. Three beside each other on a phone, four at most, and none left over:
   four go two and two where they have no room in one row, five and nine go in threes. */
.ui-radio-group[data-layout="pictures"] { --_gap: var(--ui-space-3); --_n: 4; --_least: calc((100% - (var(--_n) - 1) * var(--_gap)) / var(--_n)); display: grid; grid-template-columns: repeat(auto-fill, minmax(max(5.25rem, var(--_least)), 1fr)); gap: var(--ui-space-4) var(--_gap); margin-block-start: var(--ui-space-2); }
.ui-radio-group[data-layout="pictures"]:has(> :is(:nth-child(5), :nth-child(9)):last-child) { --_n: 3; }
.ui-radio-group[data-layout="pictures"]:has(> :nth-child(4):last-child) { --_least: max((100% - 3 * var(--_gap)) / 4, min((100% - var(--_gap)) / 2, (4 * 5.25rem + 3 * var(--_gap) - 100%) * 999)); }
.ui-radio-group[data-layout="pictures"] > .ui-radio-group__option { width: auto; min-height: 0; padding: 0; column-gap: var(--ui-space-2); }
.ui-radio-group[data-layout="pictures"] .ui-radio-group__control { --_box: 1rem; }
.ui-radio-group[data-layout="pictures"] .ui-radio-group__extra { grid-column: 1 / -1; grid-row: 1; margin: 0 0 var(--ui-space-2); overflow: hidden; border: var(--ui-border-width) solid var(--ui-choice-line); border-radius: var(--ui-radius-control); }
.ui-radio-group[data-layout="pictures"] > .ui-radio-group__option[data-disabled] > .ui-radio-group__extra { opacity: var(--ui-disabled-opacity); }
.ui-radio-group[data-moves][data-layout="pictures"] .ui-radio-group__extra { transition: border-color var(--ui-duration-fast) var(--ui-ease); }
.ui-radio-group[data-layout="pictures"] > .ui-radio-group__option:has(:checked) > .ui-radio-group__extra { outline: 2px solid var(--ui-choice-on); outline-offset: 2px; }
.ui-radio-group[data-layout="pictures"] > .ui-radio-group__option:has([aria-invalid="true"]:checked) > .ui-radio-group__extra { outline-color: var(--ui-danger); }
.ui-radio-group[data-layout="pictures"] > .ui-radio-group__option:has(:checked) .ui-radio-group__label { font-weight: var(--ui-weight-medium); }
@media (hover: hover) {
  .ui-radio-group[data-layout="pictures"] > .ui-radio-group__option:not(:has(:checked), [data-disabled]):hover > .ui-radio-group__extra { border-color: var(--ui-border-strong); }
}
.ui-radio-group[data-layout="pictures"] > .ui-radio-group__option:has(:is(:focus-visible, [data-keys] :focus)) { outline: 2px solid var(--ui-focus); outline-offset: var(--ui-space-1); border-radius: var(--ui-radius-sm); }
/* One frame, not two: what has the focus is the choice. */
.ui-radio-group[data-layout="pictures"] > .ui-radio-group__option:has(:is(:focus-visible, [data-keys] :focus)) > .ui-radio-group__extra { outline: 0; }
.ui-radio-group[data-layout="pictures"] .ui-radio-group__control:is(:focus-visible, [data-keys] :focus) { outline: 0; }
@media (pointer: coarse) { .ui-radio-group[data-layout="pictures"] .ui-radio-group__head { min-height: var(--ui-space-6); } }

/* Windows contrast themes replace every ground: the state is drawn in the system's own colours. */
@media (forced-colors: active) {
  .ui-radio-group .ui-radio-group__control:checked { --_ground: Highlight; --_line: Highlight; --_dot: HighlightText; --_ground-over: Highlight; --_line-over: Highlight; --_ground-down: Highlight; forced-color-adjust: none; }
  .ui-radio-group__control:not(:checked)::before { visibility: hidden; }
  .ui-radio-group__control:is(:focus-visible, [data-keys] :focus) { outline-color: CanvasText; }
  .ui-radio-group[data-layout="cards"] > .ui-radio-group__option:has(:checked), .ui-radio-group[data-layout="pictures"] > .ui-radio-group__option:has(:checked) > .ui-radio-group__extra { border-color: Highlight; outline-color: Highlight; }
  .ui-radio-group__option[data-disabled] { color: GrayText; }
}
</style>
