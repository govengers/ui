<script setup lang="ts" generic="Value extends string | number | null | undefined">
// Combobox: one value out of many, found by typing, from a given list or the page's search (D114).
// The APG combobox with a list popup: the focus stays in the field, which points at the active row.
// What happens in the list is OptionList's options.ts; this file is the field and what leaving it means.
import { computed, ref, useAttrs, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useControl } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import { fold, type ListOption } from '../listbox'
import { fewOptions, useOptions, type OptionCreate, type OptionSearch } from '../OptionList/options'
import OptionFace from '../OptionList/OptionFace.vue'
import OptionList from '../OptionList/OptionList.vue'
import OptionPanel from '../OptionList/OptionPanel.vue'
import { usePhone } from '../OptionList/phone'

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
  size?: 'sm' | 'md' | 'lg' | undefined
}>(), { size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: Value | null]; select: [option: ListOption] }>()
defineSlots<{ option?: (scope: { option: ListOption; active: boolean; chosen: boolean }) => unknown; footer?: () => unknown }>()

const { t } = useI18n()
const attrs = useAttrs()
const { native, box, name: called } = useControl()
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
const phone = usePhone()

const value = computed(() => (props.modelValue === '' ? null : props.modelValue ?? null))
const list = useOptions(props, {
  values: () => (value.value === null ? [] : [value.value]),
  take: (option) => {
    list.close()
    if (option.value !== value.value) set(option)
  },
})
const { open, text, activeId } = list
function set(option: ListOption | null): void {
  emit('update:modelValue', (option?.value ?? null) as Value | null)
  if (option) emit('select', option)
}

const title = computed(() => called.value || props.placeholder || t('ui.results'))
const chosen = computed(() => (value.value === null ? null : list.find(value.value)))
const readonly = computed(() => attrs['readonly'] !== undefined && attrs['readonly'] !== false)
const clears = computed(() => value.value !== null && !native.value['required'] && !props.disabled && !readonly.value)
const listed = computed(() => open.value && !sheet.value && (list.rows.value.length > 0 || list.offered.value !== null))
/** On a phone a long list would cover the field it belongs to. */
const sheet = computed(() => phone.value && (props.search !== undefined || (props.options?.length ?? 0) > fewOptions))

function show(): void {
  const element = input.value
  // Asked of the element: a disabled fieldset around it counts too.
  if (open.value || !element || element.matches(':disabled') || element.readOnly) return
  // A click by a script or on the chevron does not focus, and only leaving the field closes the list.
  element.focus()
  // The next key replaces the label, as after Tab; a dragged selection stays.
  if (element.selectionStart === element.selectionEnd) element.select()
  list.show()
}
function clear(): void {
  list.close()
  set(null)
  input.value?.focus()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Tab' && open.value && list.state.value === 'ready' && list.active.value >= 0 && text.value?.trim()) list.take(list.active.value)
  else if (!open.value && (input.value!.readOnly || props.disabled)) return
  else list.keydown(event)
}

/** Leaving takes a text that names one option, drops the value for an emptied field and restores the label for the rest. */
function leave(): void {
  if (list.creating.value) return
  const typed = text.value === null ? null : fold(text.value.trim())
  const named = typed ? list.complete.value.filter((option) => fold(option.label) === typed && !option.disabled) : []
  list.close()
  if (typed === '' && value.value !== null) set(null)
  else if (named.length === 1 && named[0]!.value !== value.value) {
    list.remember(named[0]!)
    set(named[0]!)
  }
}
function onBlur(): void {
  // The window lost the focus, not the field; or the sheet took it.
  if (document.activeElement !== input.value && !(open.value && sheet.value)) leave()
}
watch(() => props.disabled, (off) => off && list.close())

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="root" class="ui-combobox ui-control" v-bind="box" :data-size="size" :data-open="open || undefined">
    <OptionFace v-if="chosen && (text === null || sheet)" :option="chosen" class="ui-combobox__face" @mousedown.prevent @click="show" />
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
      :value="(sheet ? null : text) ?? chosen?.label ?? ''"
      :placeholder="placeholder"
      :disabled="disabled"
      aria-autocomplete="list"
      :aria-haspopup="sheet ? 'dialog' : undefined"
      :aria-expanded="sheet ? open : listed"
      :aria-controls="listed ? `${list.id}-list` : undefined"
      :aria-activedescendant="listed ? activeId : undefined"
      @input="list.type(($event.target as HTMLInputElement).value)"
      @click="show"
      @keydown="onKeydown"
      @blur="onBlur"
    >
    <Transition name="ui-combobox-part">
      <button v-if="clears" type="button" class="ui-combobox__button" tabindex="-1" :aria-label="called ? t('ui.clearOf', { field: called }) : t('ui.clear')" @mousedown.prevent @click="clear">
        <Icon name="x" size="sm" />
      </button>
    </Transition>
    <!-- For the pointer only: the field itself opens with the arrow keys. -->
    <button v-if="!readonly" type="button" class="ui-combobox__button ui-combobox__chevron" tabindex="-1" aria-hidden="true" :disabled="disabled" @mousedown.prevent @click="open ? list.close() : show()">
      <Icon name="chevron-down" />
      <span v-if="open && !sheet && list.state.value === 'loading'" class="ui-combobox__wait"><Icon name="loader-circle" busy /></span>
    </button>
    <OptionPanel :open="open" :anchor="() => root" :title="title" :sheet="sheet" match-width @opened="sheet && view?.focus()" @close="(reason) => reason === 'sheet' ? list.close() : leave()" @gone="list.gone">
      <OptionList ref="view" :list="list" :label="title" :keys="sheet ? 'search' : 'outside'" :placeholder="placeholder">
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
.ui-combobox__face { margin-inline: var(--ui-control-px) calc(-1 * var(--ui-space-1)); cursor: text; }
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
.ui-combobox__button:disabled { color: var(--ui-disabled-ink); cursor: not-allowed; }
@media (hover: hover) {
  .ui-combobox__button:hover:not(:disabled) { color: var(--ui-ink); }
}
.ui-combobox__chevron > svg { transition: rotate var(--ui-duration-fast) var(--ui-ease), opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-combobox[data-open] .ui-combobox__chevron > svg { rotate: calc(var(--ui-moves) * 180deg); }
/* A fast answer shows no spinner. */
.ui-combobox__chevron:has(> .ui-combobox__wait) > svg { opacity: 0; transition-delay: var(--ui-loading-delay); }
.ui-combobox__wait { display: inline-flex; animation: ui-combobox-wait 0s var(--ui-loading-delay) backwards; }
@keyframes ui-combobox-wait { from { visibility: hidden; } }

.ui-combobox-part-enter-active, .ui-combobox-part-leave-active { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-combobox-part-enter-from, .ui-combobox-part-leave-to { opacity: 0; }
</style>
