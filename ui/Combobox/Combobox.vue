<script setup lang="ts" generic="Value extends string | number | null | undefined">
// Combobox: one value out of many, found by typing, from a given list or the page's search (D114).
// The APG combobox with a list popup: the focus stays in the field, which points at the active row.
// What happens in the list is OptionList's options.ts; this file is the field and what leaving it means.
import { computed, ref, useAttrs, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useControl } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import type { ListOption } from '../listbox'
import { fromFooter, typeInto, useLeftText, useOtherValue } from '../OptionList/left'
import { fewOptions, useOptions, type OptionCreate, type OptionSearch } from '../OptionList/options'
import OptionFace from '../OptionList/OptionFace.vue'
import OptionList from '../OptionList/OptionList.vue'
import OptionPanel from '../OptionList/OptionPanel.vue'
import { useSheet } from '../OptionList/phone'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: Value | undefined
  /** The whole list; filtered here. Or `search`. */
  options?: readonly ListOption[] | undefined
  /** Asks the server; wins over `options`. */
  search?: OptionSearch | undefined
  /** The option of `modelValue` while `options` does not hold it: with `search`, always pass it. */
  selected?: ListOption | null | undefined
  /** Offers what was typed and is not in the list as a new one, and answers it. */
  create?: OptionCreate | undefined
  placeholder?: string | undefined
  name?: string | undefined
  disabled?: boolean | undefined
  /** `xl`: beside a NumberField of that size, for gloves. */
  size?: 'sm' | 'md' | 'lg' | 'xl' | undefined
}>(), { size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: Value | null]; select: [option: ListOption] }>()
defineSlots<{ option?: (scope: { option: ListOption; active: boolean; chosen: boolean }) => unknown; footer?: () => unknown }>()

const { t } = useI18n()
const attrs = useAttrs()
const id = useId()
const { native, box, name: called } = useControl(() => [hint.value ? `${id}-hint` : undefined])
/** The sheet of a phone takes the focus and gives it back: for the page the field was not left. */
const passed = computed(() => {
  const own = { ...native.value }
  for (const left of ['onBlur', 'onFocusout'] as const) {
    const told = own[left]
    if (typeof told === 'function') own[left] = (event: FocusEvent) => { if (!(open.value && sheet.value)) told(event) }
  }
  return own
})
const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const view = ref<InstanceType<typeof OptionList> | null>(null)

const value = computed(() => (props.modelValue === '' ? null : props.modelValue ?? null))
const list = useOptions(props, {
  values: () => (value.value === null ? [] : [value.value]),
  take: (option) => {
    list.close()
    if (option.value !== value.value) set(option)
  },
})
const { open, text, left, activeId } = list
/** On a phone a long list would cover the field it belongs to. */
const sheet = useSheet(open, () => props.search !== undefined || (props.options?.length ?? 0) > fewOptions)
const { onItsWay, hush } = useLeftText(input, list, () => shown.value)
// What was typed for the old value is gone, also when its answer is still on its way.
const { mine } = useOtherValue(() => (value.value === null ? [] : [value.value]), () => (left.value || list.waiting.value ? list.close() : list.hold()))
function set(option: ListOption | null): void {
  mine(option ? [option.value] : [])
  emit('update:modelValue', (option?.value ?? null) as Value | null)
  if (option) emit('select', option)
}

const title = computed(() => called.value || props.placeholder || t('ui.results'))
const chosen = computed(() => (value.value === null ? null : list.find(value.value)))
const readonly = computed(() => attrs['readonly'] !== undefined && attrs['readonly'] !== false)
const clears = computed(() => (left.value !== null || (value.value !== null && !native.value['required'])) && !props.disabled && !readonly.value)
const listed = computed(() => open.value && !sheet.value && (list.rows.value.length > 0 || list.offered.value !== null))
/** What stands in the field: what is being typed, what was typed and left, or the label of the value. */
const shown = computed(() => (sheet.value ? null : text.value) ?? left.value?.text ?? chosen.value?.label ?? '')
/** What tells two of one name apart, or what it costs, is still there once it is chosen. */
const hint = computed(() => (chosen.value && shown.value === chosen.value.label ? chosen.value.hint : undefined))

/** This press brings the focus. */
let coming = false
function show(): void {
  const element = input.value
  // Asked of the element: a disabled fieldset around it counts too.
  if (!element || element.matches(':disabled') || element.readOnly) return
  // A page may have opened the list without the focus: whoever comes to it starts anew all the same.
  if (open.value && !coming) return
  coming = false
  // A click by a script or on the chevron does not focus, and only leaving the field closes the list.
  element.focus()
  list.show()
  // The next key replaces what stands there, as after Tab; a dragged selection stays.
  if (element.selectionStart === element.selectionEnd) element.select()
}
/** The label is marked, by Tab or by a choice: the press leaves it so. The browser would drop the mark after the click, and typing add to the name. */
function press(event: MouseEvent): void {
  const element = input.value!
  coming = document.activeElement !== element && text.value === null
  if (event.button === 0 && !open.value && document.activeElement === element && element.value !== '' && element.selectionStart === 0 && element.selectionEnd === element.value.length) event.preventDefault()
}
/** Takes back what was typed, else the value. */
function clear(): void {
  const typed = left.value !== null
  list.close()
  if (!typed) set(null)
  input.value?.focus()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Tab') {
    if (!open.value || !text.value?.trim()) return
    if (list.state.value === 'loading') list.leave('first')
    else if (list.state.value === 'ready' && list.active.value >= 0) list.take(list.active.value)
  } else if (!open.value && (input.value!.readOnly || props.disabled)) return
  else list.keydown(event)
}

/** An emptied field has no value any more; the rest is the list's. */
function leave(): void {
  const emptied = open.value && text.value !== null && text.value.trim() === ''
  list.leave()
  if (emptied && value.value !== null) set(null)
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  // On into the foot of the list, or back from it: the field is not left.
  if (next && root.value?.contains(next)) return event.stopPropagation()
  // The window lost the focus, not the field; or the sheet took it.
  if (document.activeElement !== input.value && !(open.value && sheet.value)) leave()
  hush(event)
}
watch(() => props.disabled || readonly.value, (off) => off && list.close())
/** In the sheet of a phone Tab takes what is typed, as in the field. */
function inSheet(event: KeyboardEvent): void {
  if (!sheet.value || event.shiftKey || event.isComposing || !text.value?.trim()) return
  if (list.state.value === 'loading') list.leave('first')
  else if (list.state.value === 'ready' && list.active.value >= 0) list.take(list.active.value)
  else return
  event.preventDefault()
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="root" class="ui-combobox ui-control" v-bind="box" :data-size="size" :data-open="open || undefined" :data-waiting="onItsWay !== undefined || undefined" @change="hush" @focusout="onFocusOut" @keydown.esc="fromFooter(list, input, $event)">
    <OptionFace v-if="chosen && shown === chosen.label" :option="chosen" class="ui-combobox__face" @mousedown.prevent @click="show" />
    <input
      ref="input"
      autocomplete="off"
      spellcheck="false"
      v-bind="passed"
      class="ui-control__native"
      type="text"
      role="combobox"
      :inputmode="sheet ? 'none' : undefined"
      :name="name"
      :value="shown"
      :placeholder="placeholder"
      :disabled="disabled"
      aria-autocomplete="list"
      :aria-haspopup="sheet ? 'dialog' : undefined"
      :aria-expanded="sheet ? open : listed"
      :aria-controls="listed ? `${list.id}-list` : undefined"
      :aria-activedescendant="listed ? activeId : undefined"
      @input="typeInto(list, $event)"
      @mousedown="press"
      @click="show"
      @keydown="onKeydown"
    >
    <span v-if="hint" :id="`${id}-hint`" class="ui-combobox__hint" @mousedown.prevent @click="show">{{ hint }}</span>
    <Transition name="ui-combobox-part">
      <button v-if="clears" type="button" class="ui-combobox__button" tabindex="-1" :aria-label="called ? t('ui.clearOf', { field: called }) : t('ui.clear')" @mousedown.prevent @click="clear">
        <Icon name="x" size="sm" />
      </button>
    </Transition>
    <!-- For the pointer only: the field itself opens with the arrow keys. -->
    <button v-if="!readonly" type="button" class="ui-combobox__button ui-combobox__chevron" tabindex="-1" aria-hidden="true" :disabled="disabled" @mousedown.prevent @click="open ? list.close() : show()">
      <Icon name="chevron-down" />
      <span v-if="!sheet && (onItsWay !== undefined || (open && list.state.value === 'loading'))" class="ui-combobox__wait"><Icon name="loader-circle" busy /></span>
    </button>
    <OptionPanel :open="open" :anchor="() => root" :title="title" :sheet="sheet" match-width @opened="sheet && view?.focus()" @close="(reason) => reason === 'sheet' ? list.close() : leave()" @gone="list.gone">
      <OptionList ref="view" :list="list" :label="title" :keys="sheet ? 'search' : 'outside'" :placeholder="placeholder" @keydown.tab="inSheet">
        <template v-if="$slots.option" #option="scope"><slot name="option" v-bind="scope" /></template>
        <template v-if="$slots.footer" #footer><slot name="footer" /></template>
      </OptionList>
    </OptionPanel>
    <span class="ui-visually-hidden" role="status">{{ open && !sheet ? view?.status : '' }}</span>
  </div>
</template>

<style scoped>
.ui-combobox { display: flex; align-items: center; }
.ui-combobox[data-size="sm"] { --ui-icon-md: var(--ui-icon-sm); }
.ui-combobox[data-size="xl"] { --ui-icon-md: var(--ui-icon-lg); min-height: max(4rem, var(--ui-control-h-lg) * 4 / 3); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.ui-combobox[data-size="xl"] .ui-combobox__hint { font-weight: var(--ui-weight-normal); }
/* On its way is not wrong, nor is half a word. */
.ui-combobox:is([data-waiting], [data-open]):not([data-invalid]):has(> :user-invalid) { --_line: var(--ui-border-strong); }
.ui-combobox__face { margin-inline: var(--ui-control-px) calc(-1 * var(--ui-space-1)); cursor: text; }
/* The name has the room first. The hint stands in what is left, whole or not at all: where it does not fit it
   wraps onto a second line, and the box is one line high. */
.ui-control__native:has(~ .ui-combobox__hint) { flex: 0 1 60%; }
@supports (field-sizing: content) { .ui-control__native:has(~ .ui-combobox__hint) { flex-basis: auto; width: auto; field-sizing: content; } }
.ui-combobox__hint { display: flex; flex: 1 1 0; flex-wrap: wrap; justify-content: flex-end; min-width: 0; height: 1lh; margin-inline-end: var(--ui-control-px); overflow: hidden; color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; cursor: text; }
.ui-combobox__hint::before { content: "\200b"; width: 1px; }
.ui-combobox__hint:has(~ .ui-combobox__button) { margin-inline-end: var(--ui-space-1); }
.ui-control__native:has(~ .ui-combobox__button) { padding-inline-end: var(--ui-space-1); }

/* As high as the box with its border, and at least as wide: a full target on touch screens. */
.ui-combobox__button {
  display: inline-grid;
  flex: none;
  align-self: stretch;
  place-items: center;
  min-width: var(--ui-control-h);
  margin: calc(-1 * var(--ui-border-width));
  margin-inline-start: 0;
  padding: 0;
  background: none;
  border: 0;
  color: var(--ui-muted);
}
.ui-combobox__button > * { grid-area: 1 / 1; }
.ui-combobox[data-size="sm"] .ui-combobox__button { min-width: var(--ui-control-h-sm); }
/* Two marks side by side need less than two full squares between their signs. */
.ui-combobox__button + .ui-combobox__chevron { margin-inline-start: calc(-1 * var(--ui-space-2)); }
/* A finger needs all of both. */
@media (pointer: coarse) { .ui-combobox__button + .ui-combobox__chevron { margin-inline-start: 0; } }
.ui-combobox__button:disabled { color: var(--ui-disabled-ink); cursor: not-allowed; }
@media (hover: hover) {
  .ui-combobox__button:hover:not(:disabled) { color: var(--ui-ink); }
}
/* The arrow of a list stands where a Select has it, whatever the look leaves beside the words. */
.ui-combobox__chevron { min-width: max(var(--ui-control-h), calc(var(--ui-icon-md) + 2 * (var(--ui-control-px) + var(--ui-border-width)))); }
.ui-combobox__chevron > svg { transition: rotate var(--ui-duration-fast) var(--ui-ease), opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-combobox[data-open] .ui-combobox__chevron > svg { rotate: calc(var(--ui-moves) * 180deg); }
/* A fast answer shows no spinner. */
.ui-combobox__chevron:has(> .ui-combobox__wait) > svg { opacity: 0; transition-delay: var(--ui-loading-delay); }
.ui-combobox__wait { display: inline-flex; animation: ui-combobox-wait 0s var(--ui-loading-delay) backwards; }
@keyframes ui-combobox-wait { from { visibility: hidden; } }

.ui-combobox-part-enter-active, .ui-combobox-part-leave-active { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-combobox-part-enter-from, .ui-combobox-part-leave-to { opacity: 0; }
</style>
