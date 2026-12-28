<script setup lang="ts">
// Combobox: one value out of many, found by typing, from a static list or the page's search (D114).
// The APG combobox with a list popup: focus stays in the input, which points at the active option.
// The panel is a manual popover placed by Popover's place.ts; the rows are combobox.ts.
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { useField } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import { fold, moveActive } from '../listbox'
import { place } from '../Popover/place'
import { searchDelay, useRows, type ComboboxOption, type ComboboxSearch } from './combobox'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: string | number | null | undefined
  /** The whole list; filtered here. Or `search`. */
  options?: ComboboxOption[] | undefined
  /** Asks the server; wins over `options`. */
  search?: ComboboxSearch | undefined
  /** The option of `modelValue` while `options` does not hold it: with `search`, always pass it. */
  selected?: ComboboxOption | null | undefined
  placeholder?: string | undefined
  name?: string | undefined
  disabled?: boolean | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
}>(), { modelValue: null, size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: string | number | null]; select: [option: ComboboxOption] }>()

const { t } = useI18n()
const attrs = useAttrs()
const field = useField()
const uid = useId()
const input = ref<HTMLInputElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const open = ref(false)
/** What the user typed; null while nothing is, then the input shows the value's label. */
const text = ref<string | null>(null)
/** The active option by value, so rows that arrive above it do not move it. */
const activeValue = ref<string | number | null>(null)
const chosen = ref<ComboboxOption | null>(null)
const { rows, total, state, complete, look, stop } = useRows(props)

const passed = computed(() => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')))
/** A boolean attribute, which arrives as '' when it is written bare. */
const flag = (key: string): boolean => attrs[key] !== undefined && attrs[key] !== false
const required = computed(() => Boolean(field?.required.value) || flag('required'))
const clearable = computed(() => props.modelValue !== null && !required.value && !props.disabled && !flag('readonly'))
const label = computed(() => {
  const value = props.modelValue
  if (value === null) return ''
  const known = [...(props.options ?? []), props.selected, chosen.value].find((option) => option?.value === value)
  return known?.label ?? String(value)
})
const active = computed(() => rows.value.findIndex((option) => option.value === activeValue.value))
const listed = computed(() => open.value && rows.value.length > 0)
/** By value, not by place: `aria-activedescendant` must change when another option becomes the first one. */
const optionId = (index: number): string => `${uid}-option-${encodeURIComponent(rows.value[index]?.value ?? '')}`
const enabled = (index: number): boolean => rows.value[index]?.disabled !== true
const more = computed(() => (total.value > rows.value.length ? t('ui.moreResults', { n: rows.value.length, total: total.value }) : ''))
/** For assistive technology, outside the listbox (D113). */
const status = computed(() => {
  if (!open.value || state.value === 'loading') return ''
  if (state.value === 'failed') return t('ui.searchFailed')
  return more.value || t('ui.resultCount', { n: rows.value.length }, rows.value.length)
})

function activate(index: number): void {
  activeValue.value = rows.value[index]?.value ?? null
  void nextTick(() => document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' }))
}

/** `edge`: the arrow that opened the list, which starts at that end when no value is chosen. */
function start(delay: number, edge?: string): void {
  activeValue.value = null
  look(text.value ?? '', delay, () => {
    if (text.value?.trim()) edge = 'ArrowDown'
    else {
      const current = rows.value.findIndex((option) => option.value === props.modelValue)
      if (text.value === null && current >= 0 && enabled(current)) return activate(current)
    }
    if (edge) activate(moveActive(-1, rows.value.length, edge, enabled) ?? -1)
  })
}

function show(edge?: string): void {
  const element = input.value
  // Asked of the element: a disabled fieldset around it counts too.
  if (open.value || !element || element.matches(':disabled') || element.readOnly) return
  open.value = true
  if (!edge) {
    // A click by a script or on the chevron does not focus, and only leaving the field closes the list.
    element.focus()
    // The next key replaces the label, as after Tab; a dragged selection stays.
    if (element.selectionStart === element.selectionEnd) element.select()
  }
  start(0, edge)
}

function close(): void {
  open.value = false
  text.value = null
  stop()
}

function toggle(): void {
  if (open.value) close()
  else show()
}

function choose(option: ComboboxOption | null): void {
  if (option?.disabled) return
  chosen.value = option
  close()
  const value = option?.value ?? null
  if (value === props.modelValue) return
  emit('update:modelValue', value)
  if (option) emit('select', option)
}

function clear(): void {
  choose(null)
  input.value?.focus()
}

function onInput(event: Event): void {
  text.value = (event.target as HTMLInputElement).value
  open.value = true
  start(searchDelay)
}

function onKeydown(event: KeyboardEvent): void {
  // 229: Safari ends a composition before it sends the Enter that confirmed it.
  if (event.isComposing || event.keyCode === 229) return
  const ready = open.value && state.value === 'ready'
  const option = ready ? rows.value[active.value] : undefined
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (event.shiftKey || event.ctrlKey || event.metaKey) return // the caret's
    event.preventDefault()
    if (!open.value) show(event.key)
    else if (ready) activate(moveActive(active.value, rows.value.length, event.key, enabled) ?? -1)
  } else if (event.key === 'Enter' && open.value) {
    event.preventDefault()
    if (state.value === 'failed') start(0)
    else if (option) choose(option)
  } else if (event.key === 'Tab' && option && text.value?.trim()) {
    choose(option)
  } else if (event.key === 'Escape' && open.value) {
    // Cancelled, so a dialog around it stays for the next Escape.
    event.preventDefault()
    event.stopPropagation()
    close()
  }
}

/** Leaving takes a text that names one option, drops the value for an emptied field and restores the label for the rest. */
function onBlur(): void {
  if (document.activeElement === input.value) return // the window lost the focus, not the field
  const typed = text.value === null ? null : fold(text.value.trim())
  const named = typed ? complete.value.filter((option) => fold(option.label) === typed) : []
  if (typed === '') choose(null)
  else if (named.length === 1) choose(named[0]!)
  close()
}

// Placed every frame while open, like Popover. The side is chosen by the tallest the panel has been:
// filtering to one row must not make it jump over the field.
let frame = 0
let tallest = 0
function follow(): void {
  const anchor = input.value?.parentElement
  if (anchor && panel.value) place(anchor, panel.value, { placement: 'auto', align: 'start', matchWidth: true, gap: 4, height: tallest })
  frame = requestAnimationFrame(follow)
}
watch([open, rows, state], ([now], [before]) => {
  cancelAnimationFrame(frame)
  const element = panel.value
  if (!now || !element) return
  if (!before) {
    tallest = 0
    element.showPopover()
  }
  element.style.maxHeight = ''
  element.style.minWidth = `${element.parentElement!.offsetWidth}px` // the final width first: narrower rows wrap and count too high
  tallest = Math.max(tallest, element.getBoundingClientRect().height)
  follow()
}, { flush: 'post' })
watch(() => props.disabled, (off) => off && close())
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  stop()
})

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="ui-combobox" :class="attrs['class']" :style="attrs['style'] as string | undefined" :data-size="size" :data-invalid="field?.invalid.value || undefined">
    <input
      ref="input"
      autocomplete="off"
      spellcheck="false"
      v-bind="passed"
      :id="field?.id ?? (attrs['id'] as string | undefined)"
      class="ui-combobox__control"
      type="text"
      role="combobox"
      :name="name"
      :value="text ?? label"
      :placeholder="placeholder"
      :disabled="disabled"
      :required="required || undefined"
      :aria-invalid="field?.invalid.value || undefined"
      :aria-describedby="field?.describedBy.value ?? (attrs['aria-describedby'] as string | undefined)"
      aria-autocomplete="list"
      :aria-expanded="listed"
      :aria-controls="listed ? `${uid}-list` : undefined"
      :aria-activedescendant="listed && active >= 0 ? optionId(active) : undefined"
      @input="onInput"
      @click="show()"
      @keydown="onKeydown"
      @blur="onBlur"
    >
    <Button v-if="clearable" variant="ghost" :size="size" :label="t('ui.clear')" tabindex="-1" @mousedown.prevent @click="clear">
      <template #icon><Icon name="x" /></template>
    </Button>
    <span class="ui-combobox__chevron" @mousedown.prevent @click="toggle"><Icon :name="state === 'loading' ? 'loader-circle' : 'chevron-down'" :class="{ 'ui-combobox__spinner': state === 'loading' }" /></span>
    <div v-if="open" ref="panel" popover="manual" class="ui-combobox__panel" @mousedown.prevent>
      <!-- tabindex: browsers make a scrolling list a tab stop, and Tab would leave the focus in the closed panel. -->
      <ul v-if="listed" :id="`${uid}-list`" role="listbox" tabindex="-1" class="ui-combobox__list" :aria-label="t('ui.results')">
        <li
          v-for="(option, index) in rows"
          :id="optionId(index)"
          :key="option.value"
          role="option"
          class="ui-combobox__option"
          :data-value="option.value"
          :data-active="index === active || undefined"
          :aria-selected="option.value === modelValue"
          :aria-disabled="option.disabled || undefined"
          @pointermove="state === 'ready' && !option.disabled && (activeValue = option.value)"
          @click="choose(option)"
        >
          <span class="ui-combobox__text">
            <span>{{ option.label }}</span>
            <span v-if="option.hint" class="ui-combobox__hint">{{ option.hint }}</span>
          </span>
          <Icon v-if="option.value === modelValue" name="check" size="sm" class="ui-combobox__check" />
        </li>
      </ul>
      <div v-if="state === 'failed'" class="ui-combobox__footer ui-combobox__failed">
        {{ t('ui.searchFailed') }}
        <Button size="sm" tabindex="-1" @click="start(0)">{{ t('ui.retry') }}</Button>
      </div>
      <p v-else-if="rows.length === 0" class="ui-combobox__footer">{{ state === 'loading' ? t('ui.loading') : t('ui.noResults') }}</p>
      <p v-else-if="more" class="ui-combobox__footer">{{ more }}</p>
    </div>
    <span class="ui-visually-hidden" role="status">{{ status }}</span>
  </div>
</template>

<style scoped>
/* The field: Input's rules. */
.ui-combobox {
  position: relative;
  display: flex;
  align-items: center;
  min-height: var(--ui-control-h);
  background: var(--ui-surface);
  border: var(--ui-border-width) solid var(--ui-border-strong);
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink);
  transition: border-color var(--ui-duration-fast) var(--ui-ease);
}
.ui-combobox[data-size="sm"] { min-height: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
.ui-combobox[data-size="lg"] { min-height: var(--ui-control-h-lg); font-size: var(--ui-text-lg); }
.ui-combobox:focus-within { border-color: var(--ui-focus); outline: 2px solid var(--ui-focus); outline-offset: 1px; }
.ui-combobox[data-invalid], .ui-combobox:has(.ui-combobox__control:user-invalid) { border-color: var(--ui-danger); }
.ui-combobox:has(.ui-combobox__control:disabled) { background: var(--ui-sunk); color: var(--ui-disabled-ink); cursor: not-allowed; }
.ui-combobox__control {
  flex: 1;
  min-width: 0;
  min-height: inherit;
  padding: 0;
  padding-inline-start: var(--ui-control-px);
  background: none;
  border: 0;
  outline: 0;
  text-overflow: ellipsis;
  /* At least 1rem on touch screens, or the phone zooms the page on focus (D84). */
  font-size: max(var(--ui-field-text-min), 1em);
}
.ui-combobox__control:disabled { cursor: not-allowed; }
.ui-combobox__chevron { display: inline-flex; align-items: center; justify-content: center; align-self: stretch; min-width: var(--ui-control-h); color: var(--ui-muted); }
.ui-combobox__control:disabled ~ .ui-combobox__chevron { color: var(--ui-disabled-ink); }

/* Popover's panel. place.ts sets top, left, max-height and the field's width as the least width;
   the fixed width keeps the panel still while the rows change. */
.ui-combobox__panel {
  inset: auto;
  z-index: var(--ui-z-overlay);
  width: 14rem;
  max-width: calc(100vw - 2 * var(--ui-space-2));
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: var(--ui-surface);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-border);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
}
.ui-combobox__panel:popover-open { display: flex; flex-direction: column; }
.ui-combobox__list {
  flex: 0 1 auto;
  min-height: 0;
  max-height: 18rem;
  margin: 0;
  padding: var(--ui-space-1);
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
}
.ui-combobox__option {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  min-height: var(--ui-control-h);
  padding: var(--ui-space-1) var(--ui-space-2);
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}
/* The outline shows in forced colours only, which drop the ground. */
.ui-combobox__option[data-active] { background: var(--ui-accent-soft); color: var(--ui-on-accent-soft); outline: 2px solid transparent; outline-offset: -2px; }
.ui-combobox__option[aria-disabled] { color: var(--ui-disabled-ink); cursor: not-allowed; }
.ui-combobox__text { display: flex; flex: 1; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 var(--ui-space-3); min-width: 0; overflow-wrap: anywhere; }
.ui-combobox__hint { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-combobox__option:is([data-active], [aria-disabled]) .ui-combobox__hint { color: inherit; }
.ui-combobox__check { flex: none; }
.ui-combobox__footer { flex: none; padding: var(--ui-space-2) var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-combobox__list + .ui-combobox__footer { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-combobox__failed { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); color: var(--ui-danger); }
@media (prefers-reduced-motion: no-preference) {
  .ui-combobox__spinner { animation: ui-combobox-spin 1s linear infinite; }
}
@keyframes ui-combobox-spin { to { transform: rotate(360deg); } }
</style>
