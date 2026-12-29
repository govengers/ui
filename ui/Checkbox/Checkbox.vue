<script setup lang="ts">
// Checkbox: the native checkbox, drawn with CSS (appearance: none), with its own label. Binds a
// boolean, or toggles `value` in an array like Vue's v-model on native checkboxes. Takes
// describedby and invalid from a surrounding Field (a group's hint and error), never its id.
import { computed, nextTick, ref, watch } from 'vue'
import Icon from '../Icon/Icon.vue'
import { fieldId, useField, useReset } from '../Field/field'

const props = withDefaults(defineProps<{
  modelValue?: boolean | (string | number)[] | undefined
  /** The value this checkbox stands for: toggled in an array model, posted with the form. */
  value?: string | number | undefined
  label?: string | undefined
  /** A second, muted line under the label. */
  description?: string | undefined
  indeterminate?: boolean | undefined
  disabled?: boolean | undefined
  name?: string | undefined
  /** This one box has to be ticked (the terms). A group says what is missing through its Field. */
  required?: boolean | undefined
  /** What is wrong with this one box, as a sentence under it. A group has the `error` of its Field. */
  error?: string | undefined
  /** sm for dense rows: a table, a list of filters. */
  size?: 'sm' | 'md' | undefined
  /** Keep the label for assistive technology only (a table's row selector). */
  hideLabel?: boolean | undefined
}>(), { modelValue: false, size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: boolean | (string | number)[]] }>()

const field = useField()
const id = fieldId()
const labelId = `${id}-label`
const descriptionId = `${id}-description`
const errorId = `${id}-error`
const input = ref<HTMLInputElement | null>(null)
const describedBy = computed(() => [props.error && errorId, props.description && descriptionId, field?.describedBy.value].filter(Boolean).join(' ') || undefined)
const checked = computed(() => (Array.isArray(props.modelValue)
  ? props.value !== undefined && props.modelValue.includes(props.value)
  : props.modelValue))

// The tick draws itself for the person who ticks it: then the browser has already turned the box when
// the model follows. What a push or a "select all" changes is there at once.
const drawn = ref(false)
watch(() => [checked.value, Boolean(props.indeterminate)], ([now, some]) => { drawn.value = input.value?.checked === now && input.value?.indeterminate === some })

async function onChange(event: Event): Promise<void> {
  const box = event.target as HTMLInputElement
  const model = props.modelValue
  // "Some of them" becomes all of them, whatever the model says underneath.
  const on = props.indeterminate || box.checked
  drawn.value = true
  if (!Array.isArray(model)) emit('update:modelValue', on)
  else if (props.value !== undefined) emit('update:modelValue', on ? [...new Set([...model, props.value])] : model.filter(item => item !== props.value))
  // Vue patches `checked` only when the model changes: a parent that keeps its value gets its box back.
  await nextTick()
  settle(box)
}
function settle(box: HTMLInputElement): void {
  box.checked = checked.value
  box.indeterminate = Boolean(props.indeterminate)
}
useReset(() => input.value?.form, () => { if (input.value) settle(input.value) })
</script>

<template>
  <label class="ui-checkbox" :data-size="size" :data-bare="hideLabel || undefined" :data-disabled="disabled || undefined">
    <span class="ui-checkbox__box" :data-drawn="drawn || undefined">
      <input
        ref="input"
        type="checkbox"
        class="ui-checkbox__control"
        :name="name"
        :value="value"
        :checked="checked"
        :indeterminate.prop="indeterminate"
        :disabled="disabled"
        :required="required"
        :aria-labelledby="label || $slots.default ? labelId : undefined"
        :aria-describedby="describedBy"
        :aria-invalid="Boolean(error) || field?.invalid.value || undefined"
        @change="onChange"
      >
      <svg class="ui-checkbox__mark" viewBox="0 0 20 20" aria-hidden="true">
        <path class="ui-checkbox__tick" pathLength="1" d="M5 10.5 8.5 14 15 6.5" />
        <path class="ui-checkbox__dash" d="M5.5 10h9" />
      </svg>
    </span>
    <span v-if="label || $slots.default || description || error" class="ui-checkbox__text" :class="{ 'ui-visually-hidden': hideLabel && !error }">
      <span v-if="label || $slots.default" :id="labelId" class="ui-checkbox__label" :class="{ 'ui-visually-hidden': hideLabel }"><slot>{{ label }}</slot><span v-if="required" class="ui-checkbox__required" aria-hidden="true"> *</span></span>
      <span v-if="description" :id="descriptionId" class="ui-checkbox__description" :class="{ 'ui-visually-hidden': hideLabel }">{{ description }}</span>
      <span v-if="error" :id="errorId" class="ui-checkbox__error" role="alert"><Icon name="circle-exclamation-point" size="sm" class="ui-checkbox__error-icon" />{{ error }}</span>
    </span>
  </label>
</template>

<style scoped>
/* Box and words are the click target: a control's height (the touch target on coarse pointers, through the tokens), the box centred on the first line. */
.ui-checkbox {
  --_box: var(--ui-space-5);
  --_row: var(--ui-control-h);
  display: flex;
  align-items: flex-start;
  gap: var(--ui-space-3);
  width: fit-content;
  min-height: var(--_row);
  padding-block: calc((var(--_row) - 1lh) / 2);
  font-size: var(--ui-text-sm);
  color: var(--ui-ink);
  cursor: pointer;
}
.ui-checkbox[data-size="sm"] { --_box: var(--ui-space-4); --_row: var(--ui-control-h-sm); gap: var(--ui-space-2); }
/* Alone in a row: wide enough to be hit, the box stays at the edge; for a finger it takes the gap beside it too. */
.ui-checkbox[data-bare] { min-width: var(--ui-space-6); }
@media (pointer: coarse) { .ui-checkbox[data-bare] { min-width: var(--ui-touch-min); margin-inline-end: calc(-1 * var(--ui-space-3)); } }
/* The box fades, the words do not: why it cannot be ticked has to be readable. */
.ui-checkbox[data-disabled] { color: var(--ui-placeholder); cursor: not-allowed; }
.ui-checkbox[data-disabled] > .ui-checkbox__box { opacity: var(--ui-disabled-opacity); }

.ui-checkbox__box {
  display: grid;
  flex: none;
  margin-top: calc((1lh - var(--_box)) / 2);
}
.ui-checkbox__box > * { grid-area: 1 / 1; }
/* A square in every look, however round the look is: a circle means "one of these". */
.ui-checkbox__control {
  --_ground: var(--ui-surface);
  --_line: var(--ui-border-strong);
  --_ground-over: var(--ui-surface-2);
  --_line-over: color-mix(in srgb, var(--ui-border-strong) 55%, var(--ui-ink));
  --_ground-down: var(--ui-surface-3);
  width: var(--_box);
  height: var(--_box);
  margin: 0;
  appearance: none;
  background: var(--_ground);
  border: var(--ui-border-width) solid var(--_line);
  border-radius: min(var(--ui-radius-sm), calc(var(--_box) * 0.25));
  cursor: inherit;
  print-color-adjust: exact;
}
.ui-checkbox__control:focus-visible { box-shadow: var(--ui-focus-band); }
/* Not a locked one: nobody can put it right there. */
.ui-checkbox__control:is([aria-invalid="true"], :user-invalid):where(:enabled) { --_line: var(--ui-danger); --_line-over: var(--ui-danger); }
.ui-checkbox__control:is(:checked, :indeterminate) {
  --_ground: var(--ui-accent);
  --_line: var(--ui-accent);
  --_ground-over: var(--ui-accent-hover);
  --_line-over: var(--ui-accent-hover);
  --_ground-down: var(--ui-accent-active);
}
/* Ticked, and refused all the same (the box has a sentence of its own): as the chosen circle of a RadioGroup. */
.ui-checkbox:has(.ui-checkbox__error) .ui-checkbox__control:is(:checked, :indeterminate):where(:enabled) {
  --_ground: var(--ui-danger);
  --_line: var(--ui-danger);
  --_ground-over: var(--ui-danger);
  --_line-over: var(--ui-danger);
  --_ground-down: var(--ui-danger);
}
.ui-checkbox:has(.ui-checkbox__error) .ui-checkbox__control:enabled + .ui-checkbox__mark { stroke: var(--ui-surface); }
.ui-checkbox__box[data-drawn] > .ui-checkbox__control { transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
@media (hover: hover) {
  .ui-checkbox:hover .ui-checkbox__control:enabled { background: var(--_ground-over); border-color: var(--_line-over); }
}
/* Pressed: in the first frame, as a Button (D104). */
.ui-checkbox:active .ui-checkbox__control:enabled { background: var(--_ground-down); transition: none; }

/* The mark is always there, so a box that starts ticked does not draw. It goes in one frame. */
.ui-checkbox__mark {
  width: var(--_box);
  height: var(--_box);
  fill: none;
  stroke: var(--ui-on-accent);
  stroke-width: 2.25;
  stroke-linecap: round;
  stroke-linejoin: round;
  pointer-events: none;
}
.ui-checkbox__tick { opacity: 0; stroke-dasharray: 1; stroke-dashoffset: 1; }
.ui-checkbox__dash { opacity: 0; scale: calc(1 - var(--ui-moves)) 1; transform-box: fill-box; transform-origin: center; }
.ui-checkbox__control:checked:not(:indeterminate) + .ui-checkbox__mark > .ui-checkbox__tick { opacity: 1; stroke-dashoffset: 0; }
.ui-checkbox__control:indeterminate + .ui-checkbox__mark > .ui-checkbox__dash { opacity: 1; scale: 1; }
/* Where nothing travels the mark fades in. */
.ui-checkbox__box[data-drawn] > :checked:not(:indeterminate) + .ui-checkbox__mark > .ui-checkbox__tick { transition: stroke-dashoffset var(--ui-duration-move) var(--ui-ease-out), opacity calc((1 - var(--ui-moves)) * var(--ui-duration-fast)) var(--ui-ease); }
.ui-checkbox__box[data-drawn] > :indeterminate + .ui-checkbox__mark > .ui-checkbox__dash { transition: scale var(--ui-duration-move) var(--ui-ease-out), opacity calc((1 - var(--ui-moves)) * var(--ui-duration-fast)) var(--ui-ease); }

/* With a width of its own the row is all label: a line to pick in a list. In a line with others, a figure in a row of a Table, its words stand on that line and not the foot of the box. */
.ui-checkbox__text { display: flex; flex: 1 1 auto; align-self: first baseline; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.ui-checkbox__description { color: var(--ui-muted); text-wrap: pretty; }
/* A link in the label: a finger that lands just beside it means the link, not the tick. */
@media (pointer: coarse) {
  .ui-checkbox__label :slotted(a) { padding-block: calc((var(--ui-touch-min) - 1lh) / 2); }
}
.ui-checkbox__required { color: var(--ui-danger); }
.ui-checkbox__error { display: flex; gap: var(--ui-space-1); align-items: flex-start; margin-top: var(--ui-space-1); color: var(--ui-danger); }
.ui-checkbox__error-icon { margin-top: calc((1lh - var(--ui-icon-sm)) / 2); }

/* Windows contrast themes replace every ground: the state is drawn in the system's own colours. */
@media (forced-colors: active) {
  .ui-checkbox__control:is(:checked, :indeterminate) { --_ground: Highlight; --_line: Highlight; --_ground-over: Highlight; --_line-over: Highlight; --_ground-down: Highlight; forced-color-adjust: none; }
  .ui-checkbox__control:focus-visible { outline-color: CanvasText; }
  .ui-checkbox__mark { stroke: HighlightText; forced-color-adjust: none; }
  .ui-checkbox[data-disabled] { color: GrayText; }
}
</style>
