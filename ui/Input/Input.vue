<script setup lang="ts">
// Input: the one text-like input. Native types only (D9); a password gets a reveal button, a search
// its icon and a button that clears it. Takes id, describedby, invalid and required from a surrounding
// Field. Attributes (aria-label, data-action, autofocus) land on the <input>, class and style on the box.
import { computed, nextTick, onMounted, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { fieldId, useControl, useTextRules } from '../Field/field'
import { afterPress } from '../Field/validity'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: string | null | undefined
  type?: 'text' | 'email' | 'password' | 'search' | 'url' | 'tel' | 'date' | 'time' | 'datetime-local' | undefined
  name?: string | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  /** `end`: figures that stand under each other. */
  align?: 'start' | 'end' | undefined
  autocomplete?: string | undefined
  min?: number | string | undefined
  max?: number | string | undefined
  step?: number | string | undefined
  /** Most characters: counted in the Field, nothing is cut off. */
  limit?: number | undefined
  /** A button that empties it; a search has one anyway. */
  clearable?: boolean | undefined
  /** What was typed is being looked up or checked. */
  loading?: boolean | undefined
}>(), { type: 'text', size: 'md', modelValue: '' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
defineSlots<{ prefix?(): unknown; suffix?(): unknown }>()

const { t } = useI18n()
const input = ref<HTMLInputElement | null>(null)
const id = fieldId()
// "Amount, EUR": what stands beside the text belongs to it for somebody who hears it; a button there
// speaks for itself.
const beside = ref<string[]>([])
onMounted(() => {
  const affixes = [...input.value!.parentElement!.querySelectorAll(':scope > .ui-input__affix[id]')]
  beside.value = affixes.filter((affix) => !affix.querySelector('button, a, select') && affix.textContent?.trim()).map((affix) => affix.id)
})
const { field, native, box, name: called } = useControl(() => beside.value)
const checkText = useTextRules(input, () => props.limit, () => props.type === 'password')

const revealed = ref(false)
const actualType = computed(() => (props.type === 'password' && revealed.value ? 'text' : props.type))
const picker = computed(() => (props.type === 'time' ? 'clock' : props.type.startsWith('date') ? 'calendar' : undefined))
const clears = computed(() => (props.clearable || props.type === 'search') && Boolean(props.modelValue) && !props.disabled && !props.readonly)

function onInput(): void {
  checkText()
  emit('update:modelValue', input.value!.value)
}
/** Deleted the way a person does it, so that undo brings the text back; the browser says it with an input event. */
function clear(): void {
  const control = input.value!
  control.focus()
  control.select()
  document.execCommand?.('delete')
  if (control.value !== '') emit('update:modelValue', '')
}

/** A password nobody can read is refused, and nobody sees why. Every key and press knows it; what a password manager sends is neither. */
function lookAtCaps(event: KeyboardEvent | PointerEvent): void {
  if (props.type === 'password' && field) field.note.value = event.getModifierState?.('CapsLock') ? t('ui.capsLock') : ''
}
function forgetCaps(): void {
  if (props.type === 'password' && field) afterPress(() => (field.note.value = ''))
}

// Sent as a password, not as text: browsers offer to remember only the first, and keep the second in lists.
let form: HTMLFormElement | null = null
const hide = (): void => void (revealed.value = false)
watch(revealed, (shown) => {
  form?.removeEventListener('submit', hide, true)
  form = shown ? input.value?.form ?? null : null
  form?.addEventListener('submit', hide, true)
})
onScopeDispose(() => form?.removeEventListener('submit', hide, true))

/** A press on the icon, the unit or the empty space means the field; the focus never leaves it for that. */
function press(event: PointerEvent): void {
  if (event.target === input.value || props.disabled) return
  if (!(event.target as Element).closest('button, a, input, select')) void nextTick(() => input.value?.focus())
}
/** mousedown moves the focus, pointerdown does not. */
function keep(event: MouseEvent): void {
  if (event.target !== input.value && !(event.target as Element).closest('a, input, select')) event.preventDefault()
}

defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select(), input })
</script>

<template>
  <div class="ui-input ui-control" v-bind="box" :data-size="size" :data-align="align" @pointerdown="press" @mousedown="keep">
    <span v-if="$slots.prefix || type === 'search'" :id="`${id}-prefix`" class="ui-input__affix"><slot name="prefix"><Icon name="search" /></slot></span>
    <input
      ref="input"
      v-bind="native"
      class="ui-control__native"
      :type="actualType"
      :name="name"
      :value="modelValue ?? ''"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :autocomplete="autocomplete"
      :min="min"
      :max="max"
      :step="step"
      @input="onInput"
      @keydown="lookAtCaps"
      @keyup="lookAtCaps"
      @pointerdown="lookAtCaps"
      @blur="forgetCaps"
    >
    <Transition name="ui-input-part">
      <span v-if="loading" class="ui-input__affix ui-input__busy"><Icon name="loader-circle" busy :label="t('ui.loading')" /></span>
    </Transition>
    <Transition name="ui-input-part">
      <button v-if="clears" type="button" class="ui-input__button" tabindex="-1" :aria-label="type === 'search' ? t('ui.clearSearch') : t('ui.clearOf', { field: called })" @click="clear">
        <Icon name="x" size="sm" />
      </button>
    </Transition>
    <span v-if="$slots.suffix" :id="`${id}-suffix`" class="ui-input__affix"><slot name="suffix" /></span>
    <button v-if="type === 'password'" type="button" class="ui-input__button" :disabled="disabled" :aria-label="revealed ? t('ui.hidePassword') : t('ui.showPassword')" @click="revealed = !revealed">
      <Icon :name="revealed ? 'eye-off' : 'eye'" />
    </button>
    <Icon v-else-if="picker" :name="picker" class="ui-input__picker" />
  </div>
</template>

<style scoped>
.ui-input { position: relative; display: flex; align-items: center; cursor: text; }
.ui-input:has(> .ui-control__native:disabled) { cursor: not-allowed; }
.ui-input[data-align="end"] .ui-control__native { text-align: end; }

.ui-input__affix { display: inline-flex; align-items: center; padding-inline: var(--ui-control-px); color: var(--ui-muted); white-space: nowrap; user-select: none; unicode-bidi: plaintext; }
/* The marks step back with the value. */
.ui-input:has(> .ui-control__native:disabled) :is(.ui-input__affix > svg, .ui-input__picker) { color: var(--ui-disabled-ink); }
.ui-input__affix + .ui-control__native { padding-inline-start: 0; }
.ui-input__affix:has(+ .ui-control__native) { padding-inline-end: var(--ui-space-1); }
.ui-input__affix:has(> svg):has(+ .ui-control__native) { padding-inline-end: var(--ui-space-2); }
.ui-control__native:has(~ .ui-input__affix) { padding-inline-end: var(--ui-space-2); }
.ui-control__native ~ .ui-input__affix { padding-inline-start: 0; }
.ui-input[data-size="sm"] { --ui-icon-md: var(--ui-icon-sm); }

/* As high as the box with its border, and at least as wide: a full target on touch screens. */
.ui-input__button {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  min-width: var(--ui-control-h);
  margin: calc(-1 * var(--ui-border-width));
  margin-inline-start: 0;
  padding: 0;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-control);
  color: var(--ui-muted);
}
.ui-input[data-size="sm"] .ui-input__button { min-width: var(--ui-control-h-sm); }
.ui-input__button:focus-visible { outline-offset: calc(-3 * var(--ui-border-width)); }
.ui-input__button:active { color: var(--ui-ink); }
.ui-input__button:disabled { color: var(--ui-disabled-ink); cursor: not-allowed; }
@media (hover: hover) {
  .ui-input__button:hover:not(:disabled) { color: var(--ui-ink); }
}

.ui-input-part-enter-active, .ui-input-part-leave-active { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-input-part-enter-from, .ui-input-part-leave-to { opacity: 0; }
/* A fast answer shows nothing. */
.ui-input__busy.ui-input-part-enter-active { transition-delay: var(--ui-loading-delay); }

/* The browser's own marks: its X and its arrows go, its calendar button lies unseen over our icon. */
.ui-control__native::-webkit-search-cancel-button { display: none; }
.ui-input__picker { display: none; }
@supports selector(::-webkit-calendar-picker-indicator) {
  /* A date reads from left to right in every language, and the browser's button stands behind it. */
  .ui-input:has(> .ui-input__picker) { direction: ltr; }
  .ui-input:has(> .ui-input__picker) .ui-control__native { padding-inline-end: 0; }
  .ui-input__picker { display: block; position: absolute; inset-inline-end: calc((var(--ui-control-h) - var(--ui-icon-md)) / 2 - var(--ui-border-width)); color: var(--ui-muted); pointer-events: none; }
  /* Nothing to choose where nothing can be changed. */
  .ui-control__native[readonly] ~ .ui-input__picker, .ui-control__native[readonly]::-webkit-calendar-picker-indicator { display: none; }
  .ui-control__native::-webkit-datetime-edit { margin-inline-start: -1px; }
  .ui-control__native::-webkit-calendar-picker-indicator { width: var(--ui-control-h); height: 100%; margin: 0; padding: 0; opacity: 0; cursor: pointer; }
}
</style>
