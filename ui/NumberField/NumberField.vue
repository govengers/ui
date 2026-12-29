<script setup lang="ts">
// NumberField: a quantity, hours, a percentage. Typed, or changed with minus and plus, which stand far
// enough apart for a glove, repeat while they are held and go by whole packs. The wheel never changes it.
// Reads "1.234,5" and "1234.5" (ui/amount.ts). Takes id, describedby, invalid and required from a
// surrounding Field. Attributes land on the <input>, class and style on the root.
import { computed, onScopeDispose, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { currenciesIn, formatAmount, useTypedAmount } from '../amount'
import { fieldId, useControl, useRefusal } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import { gridOf, packed, stepped, useHold, type Grid } from './steps'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: number | null | undefined
  min?: number | undefined
  max?: number | undefined
  /** What minus, plus and the arrow keys add; default 1. With `pack` it is a pack, whatever stands here. */
  step?: number | undefined
  /** It comes in packs of so many: steps go by packs, a typed value becomes whole packs and says so. */
  pack?: number | undefined
  /** Decimals, always shown. Without it as many as the number needs, at most those of `step`. */
  digits?: number | undefined
  /** Decimals somebody may type where `step` has fewer: whole pieces by button, 2.5 by hand. */
  maxDigits?: number | undefined
  /** `pcs`, `h`, `%`: stands behind the number and is read out with it. */
  unit?: string | undefined
  /** `false`: only the number, for a column of hours or a percentage. */
  buttons?: boolean | undefined
  /** Where the number stands without buttons: at the end, or at the start among fields of words. */
  align?: 'start' | 'end' | undefined
  /** As wide as its place; without it as wide as a quantity needs. */
  block?: boolean | undefined
  name?: string | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  /** `xl`: for gloves, and for reading from a step away. */
  size?: 'sm' | 'md' | 'lg' | 'xl' | undefined
}>(), { modelValue: null, buttons: true, align: 'end', size: 'md' })

const emit = defineEmits<{
  /** With every step and every keystroke that makes sense. */
  'update:modelValue': [value: number | null]
  /** When somebody is done: they let go of the button or the key, left, or pressed Enter. For what is saved at once, so never for what the field refuses. */
  change: [value: number | null]
}>()

const { t, locale } = useI18n()
const input = ref<HTMLInputElement | null>(null)
const id = fieldId()
const { field, native, box, name: called } = useControl(() => [props.unit && `${id}-unit`])

const digits = computed(() => props.digits ?? props.maxDigits ?? (String(props.step ?? props.pack ?? 1).split('.')[1]?.length ?? 0))
/** Counted in whole numbers of the last decimal: 0.1 + 0.2 is 0.3. */
const whole = (value: number): number => Math.round(value * 10 ** digits.value)
const real = (units: number | null): number | null => (units === null ? null : units / 10 ** digits.value)
const units = computed(() => (typeof props.modelValue === 'number' ? whole(props.modelValue) : null))
const grid = computed<Grid>(() => gridOf(whole(props.pack ?? props.step ?? 1), props.pack !== undefined, props.min === undefined ? undefined : whole(props.min), props.max === undefined ? undefined : whole(props.max)))
const least = computed(() => (props.digits === undefined ? 0 : digits.value))
const written = (value: number): string => formatAmount(value, locale.value, digits.value, false, least.value) + (props.unit ? ` ${props.unit}` : '')

/** What the field did to the value on its own: the Field says it, without one it stands under the box. */
const alone = ref('')
function note(sentence: string): void {
  if (field) field.note.value = sentence
  else alone.value = sentence
}
onScopeDispose(() => note(''))

const { text, read, value: now, type, finish, put, on } = useTypedAmount({
  units: () => units.value,
  digits: () => digits.value,
  least: () => least.value,
  locale: () => locale.value,
  unit: () => props.unit,
  // Its own unit is taken off before: what is left has none. 15 MIN are not 15 hours.
  refuse: (typed) => currenciesIn(typed).length > 0,
  take: (value) => emit('update:modelValue', real(value)),
  settle: (typed) => (props.pack === undefined ? typed : packed(typed, grid.value)),
  up: () => props.pack !== undefined,
  done: (value) => emit('change', real(value)),
  say: (made, other) => note(made === undefined ? '' : props.pack ? t('ui.packsRounded', { value: written(made), n: props.pack }) : other === undefined ? t('ui.numberRounded', { value: written(made) }) : t('ui.numberRead', { value: written(made), other: written(other) })),
  element: () => input.value,
})
useRefusal(() => input.value, () => {
  const value = read.value
  const { min, max } = grid.value
  if (value === undefined) return t('ui.fieldNumber')
  if (value !== null && min !== undefined && value < min) return t('ui.fieldMin', { n: written(min) })
  if (value !== null && max !== undefined && value > max) return max < whole(props.max!) ? t('ui.packsMost', { value: written(max), n: props.pack! }) : t('ui.fieldMax', { n: written(max) })
  return undefined
})

function stepBy(steps: number): void {
  if (props.disabled || props.readonly) return
  // What nobody can read has no next one, and stays for whoever wrote it.
  if (read.value === undefined) return field?.judge(input.value!)
  // From what stands there: 25 in packs of 12 goes up to 36 and down to 24.
  const from = read.value
  const next = stepped(from ?? 0, steps, grid.value)
  // Beyond a limit already: plus never makes it less.
  if (from === null || (next - from) * steps > 0) put(next)
}
const lowest = computed(() => units.value !== null && stepped(units.value, -1, grid.value) >= units.value)
const highest = computed(() => units.value !== null && stepped(units.value, 1, grid.value) <= units.value)

/** A button changes a value that has no focus: that is only heard when somebody says it. */
const heard = ref('')
const hold = useHold(stepBy, () => {
  finish()
  heard.value = now.value === null ? '' : written(now.value)
})
onScopeDispose(hold.stop)

const keys: Readonly<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }
function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.altKey) return
  // Also with Ctrl or Cmd, which sends a form at many a place: what is sent is what stands here.
  if (event.key === 'Enter') return finish()
  if (event.ctrlKey || event.metaKey) return
  let steps = keys[event.key] ?? 0
  if (event.shiftKey) steps = Math.sign(steps) * 10
  if (steps === 0) return
  event.preventDefault()
  stepBy(steps)
}
function onKeyup(event: KeyboardEvent): void {
  if (event.key in keys) finish()
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="ui-number" v-bind="box" :data-size="size" :data-block="block || undefined" :data-plain="buttons ? undefined : align">
    <div class="ui-number__box ui-control" :data-size="size" :data-invalid="box['data-invalid']">
      <button v-if="buttons && !readonly" type="button" class="ui-number__button" tabindex="-1" :disabled="disabled" :aria-disabled="lowest || undefined" :aria-label="t('ui.decrease', { field: called }).trim()" v-on="hold.on(-1)"><Icon name="minus" /></button>
      <input
        ref="input"
        v-bind="native"
        class="ui-control__native"
        type="text"
        role="spinbutton"
        :inputmode="min !== undefined && min < 0 ? 'text' : digits === 0 ? 'numeric' : 'decimal'"
        autocomplete="off"
        :name="name"
        :value="text"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :aria-valuenow="real(read ?? null) ?? undefined"
        :aria-valuetext="typeof read === 'number' ? written(read) : undefined"
        :aria-valuemin="real(grid.min ?? null) ?? undefined"
        :aria-valuemax="real(grid.max ?? null) ?? undefined"
        @input="type(($event.target as HTMLInputElement).value)"
        @focus="on.focus"
        @blur="on.blur"
        @mousedown="on.mousedown"
        @paste="on.paste"
        @keydown="onKeydown"
        @keyup="onKeyup"
      >
      <span v-if="unit" :id="`${id}-unit`" class="ui-number__unit" @mousedown.prevent="input?.focus()">{{ unit }}</span>
      <button v-if="buttons && !readonly" type="button" class="ui-number__button" tabindex="-1" :disabled="disabled" :aria-disabled="highest || undefined" :aria-label="t('ui.increase', { field: called }).trim()" v-on="hold.on(1)"><Icon name="plus" /></button>
    </div>
    <p v-if="alone" :key="alone" class="ui-number__note" role="status">{{ alone }}</p>
    <span class="ui-visually-hidden" role="status">{{ heard }}</span>
  </div>
</template>

<style scoped>
/* Fields under each other are equally wide, whatever they hold: as wide as this empty line. Only a long
   number makes one wider, and a place that is narrower (large letters on a phone) makes it narrower. */
.ui-number { width: fit-content; max-width: 100%; }
.ui-number::before { content: ''; display: block; width: 10rem; max-width: 100%; }
.ui-number[data-size="sm"]::before { width: 7rem; }
.ui-number[data-size="lg"]::before { width: 11rem; }
.ui-number[data-size="xl"]::before { width: 16rem; }
/* As wide as its place. */
.ui-number:is([data-block], [data-plain]) { width: 100%; min-width: 0; }
.ui-number:is([data-block], [data-plain])::before { display: none; }

.ui-number__box { display: flex; align-items: center; cursor: text; }
/* Number and unit stand in the middle together: both are as wide as their text and share what is left. */
.ui-number__box .ui-control__native {
  flex: 1 0 auto;
  /* Where a browser cannot measure the text, room for four digits. */
  width: 4rem;
  field-sizing: content;
  padding-inline: var(--ui-space-1);
  text-align: center;
  font-variant-numeric: tabular-nums lining-nums;
}
/* A number is never cut. Words that stand for one give way: they end in dots, and plus stays in the box. */
.ui-number__box .ui-control__native:placeholder-shown { flex-shrink: 1; }
.ui-number__box .ui-control__native:has(+ .ui-number__unit) { padding-inline-start: var(--ui-space-2); text-align: end; }
@supports (field-sizing: content) {
  .ui-number__box .ui-control__native { width: auto; }
}
@media (pointer: coarse) {
  .ui-number__box .ui-control__native { min-width: var(--ui-touch-min); }
  /* Beside a unit a short number is no wider than it is, or the two stand off the middle. The rest of a
     finger's width lies under the unit, where a press means the number, too. */
  .ui-number:not([data-plain="end"]) .ui-control__native:has(+ .ui-number__unit) { min-width: 0; margin-inline-end: -2rem; padding-inline-end: calc(var(--ui-space-1) + 2rem); }
}
.ui-number__unit { flex: 1 0 auto; padding-inline-end: var(--ui-space-2); color: var(--ui-muted); white-space: nowrap; }
.ui-number[data-plain] .ui-control__native { padding-inline-start: var(--ui-control-px); text-align: end; }
.ui-number[data-plain] .ui-control__native:last-child { padding-inline-end: var(--ui-control-px); }
.ui-number[data-plain] .ui-number__unit { flex-grow: 0; padding-inline-end: var(--ui-control-px); }
.ui-number[data-plain="start"] .ui-control__native { text-align: start; }
/* The unit follows the number, not the end of the box. */
.ui-number[data-plain="start"] .ui-control__native:has(+ .ui-number__unit) { flex-grow: 0; }
.ui-number[data-plain="start"] .ui-number__unit { flex-grow: 1; }

/* A number reads from left to right on every page: else a minus stands behind it and "3+1.5*2" is drawn from its end. It keeps its side. */
[dir="rtl"] .ui-number .ui-control__native { unicode-bidi: plaintext; }
[dir="rtl"] .ui-number .ui-control__native:has(+ .ui-number__unit), [dir="rtl"] .ui-number[data-plain="end"] .ui-control__native { text-align: left; }
[dir="rtl"] .ui-number[data-plain="start"] .ui-control__native { text-align: right; }

/* A square as high as the box with its border: 44px for a finger, 64 for a glove. */
.ui-number__button {
  --_h: var(--ui-control-h);
  position: relative;
  display: inline-flex;
  /* With large letters in a narrow place the buttons give way first, down to a finger's width. */
  flex: 0 1 var(--_h);
  min-width: min(var(--_h), var(--ui-touch-min));
  align-items: center;
  justify-content: center;
  align-self: stretch;
  margin-block: calc(-1 * var(--ui-border-width));
  padding: 0;
  background: none;
  border: 0 solid transparent;
  border-block-width: var(--ui-border-width);
  /* Its ground ends at the border of the box it lies over. */
  background-clip: padding-box;
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink);
  touch-action: manipulation;
  user-select: none;
  -webkit-touch-callout: none;
}
.ui-number__button:first-child { border-start-end-radius: 0; border-end-end-radius: 0; }
.ui-number__button:last-child { border-start-start-radius: 0; border-end-start-radius: 0; }
/* The line to the number, from border to border and not over them. */
.ui-number__button::after { content: ''; position: absolute; inset-block: 0; border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-number__button:first-child::after { inset-inline-end: 0; }
.ui-number__button:last-child::after { inset-inline-start: 0; }
.ui-number__button[aria-disabled], .ui-number__button:disabled { color: var(--ui-disabled-ink); cursor: not-allowed; }
@media (hover: hover) {
  .ui-number__button:hover:not([aria-disabled], :disabled) { background-color: var(--ui-surface-2); }
}
.ui-number__button:active:not([aria-disabled], :disabled) { background-color: var(--ui-surface-3); }

.ui-number[data-size="sm"] { --ui-icon-md: var(--ui-icon-sm); }
.ui-number[data-size="sm"] .ui-number__button { --_h: var(--ui-control-h-sm); }
.ui-number[data-size="lg"] .ui-number__button { --_h: var(--ui-control-h-lg); }
.ui-number[data-size="xl"] { --ui-icon-md: var(--ui-icon-lg); }
/* A glove is as thick in a tight table: this one stays as large in every density. */
.ui-number[data-size="xl"] .ui-number__box { min-height: max(4rem, var(--ui-control-h-lg) * 4 / 3); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-semibold); }
.ui-number[data-size="xl"] .ui-number__button { --_h: max(4.5rem, var(--ui-control-h-lg) * 1.5); }
.ui-number[data-size="xl"] .ui-number__unit { font-size: var(--ui-text-lg); font-weight: var(--ui-weight-normal); padding-inline-start: var(--ui-space-1); }

.ui-number__note { margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); animation: ui-number-say var(--ui-duration-fast) var(--ui-ease-out) backwards; }
@keyframes ui-number-say { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
</style>
