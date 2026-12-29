<script setup lang="ts" generic="Value extends string | number | null | undefined | readonly (string | number)[]">
// ValuePicker: a value that is changed where it stands, in a table cell, a row of facts or a bar. At
// rest it is text; a press or its key opens a list of what else it can be, with a search field when the
// list is long. An array takes several. The change is made at once: there is no Save here.
import { computed, nextTick, ref, useAttrs, useSlots, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCut } from '../fit'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import type { ListOption } from '../listbox'
import { unmade, useComing } from '../OptionList/coming'
import { useOtherValue } from '../OptionList/left'
import { fewOptions, useOptions, type OptionCreate, type OptionSearch, type OptionSource, type OptionValue } from '../OptionList/options'
import OptionFace from '../OptionList/OptionFace.vue'
import OptionList from '../OptionList/OptionList.vue'
import OptionPanel from '../OptionList/OptionPanel.vue'
import { useSheet, whileClosed } from '../OptionList/phone'
import { ariaKeys, useShortcuts, type Keys } from '../shortcuts'
import Tooltip from '../Tooltip/Tooltip.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  /** One value, or an array for several. */
  modelValue: Value
  /** What the value is: "Status". It names the button, the list and the key. */
  label: string
  options?: readonly ListOption[] | undefined
  /** Asks the server; wins over `options`. */
  search?: OptionSearch | undefined
  /** The options of chosen values that `options` does not hold: with `search`, always pass them. */
  selected?: ListOption | readonly ListOption[] | null | undefined
  /** Offers what was typed and is not in the list as a new one, and answers it. */
  create?: OptionCreate | undefined
  /** A first row that takes the one value away, emitted as `null`: "Nobody". */
  none?: string | undefined
  /** Stands there while nothing is chosen; else `none`. */
  placeholder?: string | undefined
  /** One value for several records that differ in it: `modelValue` is null, no row is chosen, and `none` is a change as every other. */
  mixed?: boolean | undefined
  /** Several, for more than one record: the values that only some of them have. */
  partly?: readonly OptionValue[] | undefined
  /** Opens it from anywhere on the page; listed behind the question mark. */
  shortcut?: Keys | undefined
  name?: string | undefined
  /** With a line around it, for a row of pickers in a form or a bar. */
  outline?: boolean | undefined
  disabled?: boolean | undefined
  /** The value as text, without a button. */
  readonly?: boolean | undefined
  align?: 'start' | 'end' | undefined
}>()

const emit = defineEmits<{ 'update:modelValue': [value: Value]; 'update:partly': [values: OptionValue[]]; close: [] }>()
defineSlots<{
  /** Instead of the closed value: the chosen options. */
  value?: (scope: { options: ListOption[] }) => unknown
  option?: (scope: { option: ListOption; active: boolean; chosen: boolean }) => unknown
  footer?: () => unknown
}>()

const { t } = useI18n()
const attrs = useAttrs()
const slots = useSlots()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const text = ref<HTMLElement | null>(null)
const view = ref<InstanceType<typeof OptionList> | null>(null)

const several = computed(() => Array.isArray(props.modelValue))
const values = computed<OptionValue[]>(() => {
  const value = props.modelValue as OptionValue | null | undefined | readonly OptionValue[]
  if (Array.isArray(value)) return [...value]
  return value === null || value === undefined || value === '' ? [] : [value as OptionValue]
})
// Of several a new one turns among the chosen ones while it is made, and the next word can be typed.
const source: OptionSource = {
  get options() { return props.options },
  get search() { return props.search },
  get selected() { return props.selected },
  get none() { return props.none },
  get create() { return several.value && props.create ? (word: string) => make(word, props.create!) : props.create },
}
const list = useOptions(source, {
  get several() { return several.value },
  // Nothing chosen is the row `none`, unless it is only not known.
  values: () => (values.value.length === 0 && props.none !== undefined && !props.mixed ? [''] : values.value),
  close: () => close(),
  coming: () => coming.value.map(({ label }) => label),
  take: ({ value }) => {
    if (!several.value) {
      // First the value: who listens to `close` saves it.
      if (props.mixed || value !== (values.value[0] ?? '')) change(value === '' ? [] : [value])
      return close()
    }
    if (value !== unmade) {
      if (props.partly?.includes(value)) emit('update:partly', props.partly.filter((other) => other !== value))
      change(latest().includes(value) ? latest().filter((other) => other !== value) : [...latest(), value])
    }
    // With the next render, so that what was taken is known.
    void nextTick(() => (value === unmade && open.value ? list.type('') : view.value?.select()))
  },
})
const { open } = list
const { coming, make, forget } = useComing((made) => {
  list.arrived(made)
  change([...new Set([...latest(), ...made.map(({ value }) => value)])])
}, (words, why) => {
  // Back into the text to be put right, unless the next word stands there already.
  if (list.text.value?.trim()) return void (list.missed.value = { text: [list.missed.value?.text, ...words].filter(Boolean).join(', '), why })
  list.type(words.join(', '))
  list.refused.value = why
})
// Another record: what is still being made was meant for the one before.
const { mine, latest } = useOtherValue(() => values.value, () => {
  forget()
  list.hold()
})
function change(now: readonly OptionValue[]): void {
  mine(now)
  emit('update:modelValue', (several.value ? now : now[0] ?? null) as Value)
}

const chosen = computed(() => values.value.map(list.find))
const people = computed(() => chosen.value.length > 1 && chosen.value.every(({ avatar }) => avatar))
const shown = computed(() => chosen.value.slice(0, people.value ? 3 : 2))
const empty = computed(() => props.placeholder ?? (props.mixed ? undefined : props.none) ?? t('ui.notSet'))
const words = computed(() => chosen.value.map(({ label }) => label).join(', ') || empty.value)
const cut = useCut(text)
/** What the closed value does not show: all of it, or the key that opens it. */
const tip = computed(() => (cut.value || chosen.value.length > shown.value.length ? words.value : props.shortcut && !props.readonly ? props.label : ''))
/** A list that grows while it is open keeps the keys where they are. */
const long = whileClosed(open, () => props.search !== undefined || props.create !== undefined || (props.options?.length ?? 0) > fewOptions)
const sheet = useSheet(open, () => long.value)
/** Nothing in it but the rows; else it is a panel with a field in it. */
const bare = computed(() => !long.value && !slots['footer'])

let giveBack = (): void => undefined
function show(): void {
  if (open.value || props.readonly || !trigger.value || trigger.value.matches(':disabled')) return
  giveBack = rememberFocus(trigger.value)
  list.show()
}
/** What it waits for before it closes: a new one that is being made, and the row that Enter took before it was there, belong to this value. What came to nothing is said in the list. */
let after: { keep: boolean; missed: unknown } | undefined
const making = computed(() => list.creating.value || list.deciding.value || coming.value.length > 0)
watch(making, (now) => {
  if (now || !after) return
  const { keep, missed } = after
  after = undefined
  const nothing = list.state.value === 'failed' || list.missed.value !== missed || (list.text.value?.trim() && list.active.value < 0)
  if (list.refused.value === undefined && !nothing) close(keep)
}, { flush: 'post' })
/** `keep`: the focus went somewhere else by itself. `cancel`: nothing is waited for. */
function close(keep = false, cancel = false): void {
  if (!open.value) return
  if (making.value && !cancel) {
    after = { keep, missed: list.missed.value }
    return
  }
  after = undefined
  forget()
  const inside = root.value?.contains(document.activeElement) || document.activeElement === document.body
  list.close()
  if (!keep && inside) {
    // It is still in the panel, which goes with the next render.
    ;(document.activeElement as HTMLElement | null)?.blur()
    giveBack()
  }
  emit('close')
}

const footerOf = (event: Event): Element | null => (event.target as Element).closest('.ui-option-list__footer')
function escape(event: KeyboardEvent): void {
  event.preventDefault()
  event.stopPropagation()
  close(false, true)
}
// Somebody else has locked it: what stands open must not change it any more.
watch(() => props.disabled || props.readonly, (off) => off && close(false, true))
/** A field in the footer takes back what was typed, and its calendar closes, before the panel does. */
function onEscape(event: KeyboardEvent): void {
  const footer = footerOf(event)
  if (open.value && footer && !event.defaultPrevented && !footer.contains((event.target as Element).closest('[popover]'))) escape(event)
}
function onKeydown(event: KeyboardEvent): void {
  // An input method uses Escape itself.
  if (event.isComposing || event.keyCode === 229) return
  if (!open.value) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      show()
    }
  } else if (event.key === 'Escape') {
    if (!footerOf(event)) escape(event)
  } else if (event.key === 'Tab' && !sheet.value && !footerOf(event) && !(slots['footer'] && !event.shiftKey)) {
    // On from where the value stands. In a sheet Tab goes round in it, and what leaves the foot of the list leaves the picker by itself.
    close()
    if (open.value) event.preventDefault()
  }
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if (open.value && next && !root.value?.contains(next)) close(true)
}

useShortcuts(() => t('ui.changeGroup'), () => (props.shortcut && !props.readonly ? [{ label: props.label, keys: props.shortcut, run: show, when: !props.disabled }] : []))

defineExpose({ open: show, close: () => close(), focus: () => trigger.value?.focus() })
</script>

<template>
  <span ref="root" class="ui-value-picker" @keydown.capture="onKeydown" @keydown.esc="onEscape" @focusout="onFocusOut">
    <component
      :is="readonly ? 'span' : 'button'"
      ref="trigger"
      v-bind="attrs"
      class="ui-value-picker__value"
      :type="readonly ? undefined : 'button'"
      :name="readonly ? undefined : name"
      :disabled="disabled || undefined"
      :data-outline="outline || undefined"
      :data-align="align === 'end' || undefined"
      :data-empty="chosen.length === 0 || undefined"
      :data-open="open || undefined"
      :aria-label="(attrs['aria-label'] as string | undefined) ?? (readonly || $slots.value ? undefined : `${label}: ${words}`)"
      :aria-haspopup="readonly ? undefined : bare ? 'listbox' : 'dialog'"
      :aria-expanded="readonly ? undefined : open"
      :aria-keyshortcuts="shortcut && !readonly ? ariaKeys(shortcut) : undefined"
      @click="open ? close() : readonly || show()"
    >
      <!-- What a slot shows is in the name, or who says what they see is not understood. -->
      <span v-if="$slots.value && !readonly && !attrs['aria-label']" class="ui-visually-hidden">{{ label }}: </span>
      <slot name="value" :options="chosen">
        <span v-if="people && readonly" class="ui-visually-hidden">{{ words }}</span>
        <span v-if="people" class="ui-value-picker__people"><OptionFace v-for="option in shown" :key="option.value" :option="option" /></span>
        <OptionFace v-else-if="chosen.length === 1" :option="chosen[0]!" />
        <span v-show="!people" ref="text" class="ui-value-picker__words">{{ shown.map((option) => option.label).join(', ') || empty }}</span>
        <span v-if="chosen.length > shown.length" class="ui-value-picker__more">+{{ chosen.length - shown.length }}</span>
      </slot>
      <Icon v-if="!readonly" name="chevron-down" size="sm" class="ui-value-picker__chevron" />
      <Tooltip v-if="tip" :text="tip" kind="label" :keys="readonly ? undefined : shortcut" />
    </component>
    <OptionPanel class="ui-value-picker__panel" :open="open" :anchor="() => trigger" :title="label" :sheet="sheet" :align="align" :role="bare ? undefined : 'dialog'" :done="several" @opened="view?.focus()" @close="(reason) => close(reason === 'outside', reason === 'lost' || reason === 'sheet')" @gone="list.gone">
      <OptionList ref="view" :list="list" :label="label" :several="several" :partly="partly" :keys="long ? 'search' : 'list'" :shortcut="shortcut">
        <template v-if="$slots.option" #option="scope"><slot name="option" v-bind="scope" /></template>
        <template v-if="$slots.footer" #footer><slot name="footer" /></template>
      </OptionList>
    </OptionPanel>
  </span>
</template>

<style scoped>
.ui-value-picker { display: contents; }

/* At rest it is text that stands on the same edge as the text around it; its ground reaches out past it. */
.ui-value-picker__value {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-width: 0;
  max-width: calc(100% + 2 * (var(--ui-space-2) + var(--ui-border-width)));
  min-height: var(--ui-control-h-sm);
  margin-inline: calc(-1 * (var(--ui-space-2) + var(--ui-border-width)));
  padding: 0 var(--ui-space-1) 0 var(--ui-space-2);
  background: none;
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-control);
  color: inherit;
  font: inherit;
  line-height: inherit;
  text-align: start;
  vertical-align: middle;
}
/* In a column of figures the words stand on the edge, and the sign that it opens before them. */
.ui-value-picker__value[data-align]:not([data-outline]) { flex-direction: row-reverse; padding-inline: var(--ui-space-1) var(--ui-space-2); }
.ui-value-picker__value { --ui-icon-md: var(--ui-icon-sm); --ui-option-face: 1.375rem; }
/* A cell has room above and below its text: the row stays as high as one with text alone, and its words
   stand on the line of the others. */
@media (pointer: fine) {
  td > .ui-value-picker > .ui-value-picker__value { margin-block: calc((1lh - var(--ui-control-h-sm)) / 2); vertical-align: top; }
}
/* A finger needs its 44 px, the ring and the ground only as much as the words: higher they would lie over
   the line above. */
@media (pointer: coarse) {
  .ui-value-picker__value:not([data-outline]) { --_h: 2rem; position: relative; min-height: var(--_h); margin-block: calc((var(--ui-touch-min) - var(--_h)) / 2); }
  .ui-value-picker__value:not([data-outline])::before { content: ""; position: absolute; inset: calc((var(--_h) - var(--ui-touch-min)) / 2 - var(--ui-border-width)) 0; }
}
/* The size of a menu; the sheet on a phone keeps the size of the page. */
.ui-value-picker__panel[popover] { --ui-icon-md: var(--ui-icon-sm); font-size: var(--ui-text-sm); }
span.ui-value-picker__value { padding-inline-end: var(--ui-space-2); }
.ui-value-picker__value[data-outline] { max-width: 100%; margin-inline: 0; padding-inline: var(--ui-space-3) var(--ui-space-2); background-color: var(--ui-surface); border-color: var(--ui-border-strong); color: var(--ui-field-ink); font-size: var(--ui-text-sm); }
.ui-value-picker__value[data-empty] { color: var(--ui-muted); }
.ui-value-picker__value:disabled { color: var(--ui-muted); cursor: not-allowed; }
/* Mixed from the ink: it shows on a page, a hovered row and a chosen one. */
@media (hover: hover) {
  button.ui-value-picker__value:hover:not(:disabled) { background: color-mix(in srgb, var(--ui-ink) 8%, transparent); }
  button.ui-value-picker__value[data-outline]:hover:not(:disabled) { background: var(--ui-surface-2); }
}
.ui-value-picker__value[data-open], .ui-value-picker__value[data-outline][data-open] { background: color-mix(in srgb, var(--ui-ink) 8%, transparent); }
.ui-value-picker__value:focus-visible { outline-offset: 0; }

.ui-value-picker__words { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-value-picker__more { flex: none; color: var(--ui-muted); }
.ui-value-picker__people { display: inline-flex; flex: none; gap: 2px; }

/* A quiet value shows that it opens when somebody comes near; a finger does not come near, so there it always does. */
.ui-value-picker__chevron { flex: none; color: var(--ui-muted); opacity: 0; transition: opacity var(--ui-duration-fast) var(--ui-ease), rotate var(--ui-duration-fast) var(--ui-ease); }
.ui-value-picker__value:is([data-outline], [data-open], :focus-visible) > .ui-value-picker__chevron { opacity: 1; }
.ui-value-picker__value[data-open] > .ui-value-picker__chevron { rotate: calc(var(--ui-moves) * 180deg); }
.ui-value-picker__value:disabled > .ui-value-picker__chevron { visibility: hidden; }
@media (hover: hover) { .ui-value-picker__value:hover > .ui-value-picker__chevron { opacity: 1; } }
@media (hover: none) { .ui-value-picker__chevron { opacity: 1; } }
</style>
