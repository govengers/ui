<script setup lang="ts">
// NumberField: a quantity, hours, a percentage. Typed, or changed with minus and plus, which stand far
// enough apart for a glove, repeat while they are held and go by whole packs. The wheel never changes it.
// Reads "1.234,5" and "1234.5" (ui/amount.ts). Takes id, describedby, invalid and required from a
// surrounding Field. Attributes land on the <input>, class and style on the root.
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatAmount, useTypedAmount } from '../amount'
import { fieldId, useControl, useRefusal } from '../Field/field'
import Icon from '../Icon/Icon.vue'
import { packed, stepped, useHold, type Grid } from './steps'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: number | null | undefined
  min?: number | undefined
  max?: number | undefined
  /** What minus, plus and the arrow keys add; default 1, or a pack. */
  step?: number | undefined
  /** It comes in packs of so many: steps go by packs, a typed value becomes whole packs and says so. */
  pack?: number | undefined
  /** Decimals, always shown. Without it as many as the number needs, at most those of `step`. */
  digits?: number | undefined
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
  /** When somebody is done: they let go of the button or the key, left, or pressed Enter. For what is saved at once. */
  change: [value: number | null]
}>()

const { t, locale } = useI18n()
const input = ref<HTMLInputElement | null>(null)
const id = fieldId()
const { field, native, box, name: called } = useControl(() => [props.unit && `${id}-unit`])

const digits = computed(() => props.digits ?? (String(props.step ?? props.pack ?? 1).split('.')[1]?.length ?? 0))
/** Counted in whole numbers of the last decimal: 0.1 + 0.2 is 0.3. */
const whole = (value: number): number => Math.round(value * 10 ** digits.value)
const real = (units: number | null): number | null => (units === null ? null : units / 10 ** digits.value)
const units = computed(() => (typeof props.modelValue === 'number' ? whole(props.modelValue) : null))
const grid = computed<Grid>(() => ({
  by: whole(props.step ?? props.pack ?? 1),
  packs: props.pack !== undefined,
  min: props.min === undefined ? undefined : whole(props.min),
  max: props.max === undefined ? undefined : whole(props.max),
}))
const least = computed(() => (props.digits === undefined ? 0 : digits.value))
const written = (value: number): string => formatAmount(value, locale.value, digits.value, false, least.value) + (props.unit ? ` ${props.unit}` : '')

/** The value for this moment, also before the page has drawn it: a held button is faster than that. */
let current = units.value
let told = units.value
watch(units, (value) => (current = value), { flush: 'sync' })
function take(value: number | null): void {
  current = value
  emit('update:modelValue', real(value))
}
const { text, read, finer, type, commit, put, on } = useTypedAmount({
  units: () => units.value,
  digits: () => digits.value,
  least: () => least.value,
  locale: () => locale.value,
  take,
  settle(value) {
    const settled = props.pack ? packed(value, whole(props.pack), grid.value.max) : value
    if (settled !== value) say(t('ui.packsRounded', { value: written(settled), n: props.pack! }))
    return settled
  },
  element: () => input.value,
})
useRefusal(() => input.value, () => {
  const value = read.value
  const { min, max } = grid.value
  if (value === undefined) return t('ui.fieldNumber')
  if (value !== null && min !== undefined && value < min) return t('ui.fieldMin', { n: written(min) })
  if (value !== null && max !== undefined && value > max) return t('ui.fieldMax', { n: written(max) })
  return undefined
})

/** What the field did to the value on its own: the Field says it, without one it stands under the box. */
const alone = ref('')
function say(sentence: string): void {
  if (field) field.note.value = sentence
  else alone.value = sentence
}
onScopeDispose(() => say(''))

function stepBy(steps: number): void {
  if (props.disabled || props.readonly) return
  say('')
  put(stepped(current ?? 0, steps, grid.value))
}
const lowest = computed(() => units.value !== null && stepped(units.value, -1, grid.value) >= units.value)
const highest = computed(() => units.value !== null && stepped(units.value, 1, grid.value) <= units.value)

function done(): void {
  if (finer.value) say(t('ui.numberRounded', { value: written(read.value!) }))
  commit()
  if (current === told) return
  told = current
  emit('change', real(current))
}
function enter(): void {
  current = told = units.value
  on.focus()
}
function leave(): void {
  done()
  on.blur()
}
function write(event: Event): void {
  say('')
  type((event.target as HTMLInputElement).value)
}

/** A button changes a value that has no focus: that is only heard when somebody says it. */
const heard = ref('')
const hold = useHold(stepBy, () => {
  done()
  heard.value = current === null ? '' : written(current)
})
onScopeDispose(hold.stop)

const keys: Readonly<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }
function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'Enter') return done()
  let steps = keys[event.key] ?? 0
  if (event.shiftKey) steps = Math.sign(steps) * 10
  // The signs are the buttons, unless a minus can belong to the number.
  if (props.buttons && event.key === '+') steps = 1
  if (props.buttons && event.key === '-' && props.min !== undefined && props.min >= 0) steps = -1
  if (steps === 0) return
  event.preventDefault()
  stepBy(steps)
}
function onKeyup(event: KeyboardEvent): void {
  if (event.key in keys || event.key === '+' || event.key === '-') done()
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
        :style="{ '--ui-number-length': Math.max(text.length, 2) }"
        :name="name"
        :value="text"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :aria-valuenow="real(read ?? null) ?? undefined"
        :aria-valuetext="typeof read === 'number' ? written(read) : undefined"
        :aria-valuemin="min"
        :aria-valuemax="max"
        @input="write"
        @focus="enter"
        @blur="leave"
        @click="on.click"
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
/* Fields under each other are equally wide, whatever they hold; only a long number makes one wider. */
.ui-number { width: fit-content; min-width: 10rem; max-width: 100%; }
.ui-number[data-size="sm"] { min-width: 7rem; }
.ui-number[data-size="lg"] { min-width: 11rem; }
.ui-number[data-size="xl"] { min-width: 16rem; }
.ui-number[data-plain] { min-width: 0; }
.ui-number:is([data-block], [data-plain]) { width: 100%; }

.ui-number__box { display: flex; align-items: center; cursor: text; }
/* The number ends in the middle and the unit begins there, so the digits of fields under each other
   stand under each other; what is too long takes the room of the unit's side. */
.ui-number__box .ui-control__native {
  flex: 1 1 0;
  /* Not the 20 characters a browser gives an input. Figures of one width can be a ninth wider than `ch`. */
  width: 0;
  min-width: calc(var(--ui-number-length) * 1.15ch + 2 * var(--ui-space-1));
  padding-inline: var(--ui-space-1);
  text-align: center;
  font-variant-numeric: tabular-nums lining-nums;
}
.ui-number__box .ui-control__native:has(+ .ui-number__unit) { text-align: end; }
@media (pointer: coarse) {
  .ui-number__box .ui-control__native { min-width: max(var(--ui-touch-min), calc(var(--ui-number-length) * 1.15ch + 2 * var(--ui-space-1))); }
}
.ui-number__unit { flex: 1 1 0; min-width: max-content; padding-inline-end: var(--ui-space-2); color: var(--ui-muted); white-space: nowrap; }
.ui-number[data-plain] .ui-control__native { padding-inline-start: var(--ui-control-px); text-align: end; }
.ui-number[data-plain] .ui-control__native:last-child { padding-inline-end: var(--ui-control-px); }
.ui-number[data-plain] .ui-number__unit { flex-grow: 0; padding-inline-end: var(--ui-control-px); }
.ui-number[data-plain="start"] .ui-control__native { text-align: start; }
/* The unit follows the number, not the end of the box. */
.ui-number[data-plain="start"] .ui-control__native:has(+ .ui-number__unit) { flex: none; width: calc(var(--ui-number-length) * 1.15ch + var(--ui-control-px) + var(--ui-space-1)); }
.ui-number[data-plain="start"] .ui-number__unit { flex-grow: 1; }

/* A square as high as the box with its border: 44px for a finger, 64 for a glove. */
.ui-number__button {
  --_h: var(--ui-control-h);
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  width: var(--_h);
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
.ui-number[data-size="xl"] .ui-number__box { min-height: calc(var(--ui-control-h-lg) * 4 / 3); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-semibold); }
.ui-number[data-size="xl"] .ui-number__button { --_h: calc(var(--ui-control-h-lg) * 1.5); }
.ui-number[data-size="xl"] .ui-number__unit { font-size: var(--ui-text-lg); font-weight: var(--ui-weight-normal); padding-inline-start: var(--ui-space-1); }

.ui-number__note { margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); animation: ui-number-say var(--ui-duration-fast) var(--ui-ease-out) backwards; }
@keyframes ui-number-say { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
</style>
