<script setup lang="ts">
// MoneyInput: an amount of money. The value is a whole number of cents, never a fraction. It reads what
// people write ("1.234,5", "1234.5", "(120.00)", "45+44.25", "2380-2%", see ui/amount.ts) and writes it as
// the page does when they leave. No wheel, no arrows: an amount changes only when somebody types.
// Attributes land on the <input>, class and style on the box.
import { computed, onScopeDispose, useAttrs, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { currencyDigits, formatAmount, isForeign, useTypedAmount } from '../amount'
import { useField, useRefusal } from '../Field/field'
import Input from '../Input/Input.vue'

const props = withDefaults(defineProps<{
  /** In the smallest unit of the currency: 123450 is 1,234.50 euros. null: nothing entered. */
  modelValue?: number | null | undefined
  /** ISO 4217: `EUR`. It gives the decimals. */
  currency?: string | undefined
  /** More decimals than the currency has, for the price of a screw: with 4 the value counts 1/100 cents. */
  digits?: number | undefined
  /** In the unit of the value. Below 0 a phone shows its keyboard with a minus. */
  min?: number | undefined
  max?: number | undefined
  /** What is left to settle, in the unit of the value: a button in the field takes it. */
  rest?: number | null | undefined
  /** The word on that button; default "Rest". */
  restLabel?: string | undefined
  /** The currency stands elsewhere: in the head of the column. */
  hideCurrency?: boolean | undefined
  /** Where the amount stands: at the end, or at the start among fields of words. */
  align?: 'start' | 'end' | undefined
  name?: string | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
}>(), { modelValue: null, currency: 'EUR', align: 'end', size: 'md' })

const emit = defineEmits<{
  /** With every keystroke that makes sense, so that totals follow. */
  'update:modelValue': [units: number | null]
  /** When somebody is done with it: they left, pressed Enter or took the rest. For what is saved at once, so never for what the field refuses. */
  change: [units: number | null]
}>()

const { t, locale } = useI18n()
const control = useTemplateRef<InstanceType<typeof Input>>('control')
const element = (): HTMLInputElement | null | undefined => control.value?.input
const digits = computed(() => props.digits ?? currencyDigits(props.currency))
const written = (units: number): string => formatAmount(units, locale.value, digits.value)
/** In a sentence, where no currency stands beside it. */
const named = (units: number): string => `${written(units)} ${props.currency}`

const field = useField()
/** What was too fine for the currency: somebody who wrote 1.234 for a thousand must not find 1.23 later. */
function say(made?: number, other?: number): void {
  if (field) field.note.value = made === undefined ? '' : other === undefined ? t('ui.numberRounded', { value: named(made) }) : t('ui.numberRead', { value: named(made), other: named(other) })
}
const { text, read, result, type, finish, put, on } = useTypedAmount({
  units: () => props.modelValue ?? null,
  digits: () => digits.value,
  locale: () => locale.value,
  refuse: (typed) => isForeign(typed, props.currency),
  take: (units) => emit('update:modelValue', units),
  done: (units) => emit('change', units),
  say,
  element,
})
onScopeDispose(say)
useRefusal(element, () => {
  const units = read.value
  if (isForeign(text.value, props.currency)) return t('ui.fieldCurrency', { currency: props.currency })
  if (units === undefined) return t('ui.fieldAmount', { example: named(12345 * 10 ** (digits.value - 1)) })
  if (units === null) return undefined
  if (props.min !== undefined && units < props.min) return t('ui.fieldMin', { n: named(props.min) })
  if (props.max !== undefined && units > props.max) return t('ui.fieldMax', { n: named(props.max) })
  return undefined
})

/** What is heard of the button: with the currency, and in which field, because several may have one. */
const attrs = useAttrs()
const restLong = computed(() => [`${props.restLabel ?? t('ui.rest')} ${named(props.rest ?? 0)}`, field?.label.value ?? attrs['aria-label']].filter(Boolean).join(', '))
const rests = computed(() => typeof props.rest === 'number' && props.rest !== props.modelValue && result.value === undefined && !props.disabled && !props.readonly)
function takeRest(event: MouseEvent): void {
  put(props.rest!)
  finish()
  // The button goes with the press. A finger wants no keyboard for it, a key goes on from the field.
  if (event.detail === 0) control.value?.focus()
}

defineExpose({ focus: () => control.value?.focus() })
</script>

<template>
  <Input
    ref="control"
    class="ui-money-input"
    :model-value="text"
    :name="name"
    :placeholder="placeholder"
    :disabled="disabled"
    :readonly="readonly"
    :size="size"
    :align="align"
    :inputmode="min !== undefined && min < 0 ? 'text' : 'decimal'"
    autocomplete="off"
    @update:model-value="type"
    @focus="on.focus"
    @blur="on.blur"
    @mousedown="on.mousedown"
    @paste="on.paste"
    @keydown.enter="!$event.isComposing && finish()"
  >
    <template v-if="rests" #prefix>
      <button type="button" class="ui-money-input__rest" :aria-label="restLong" @click="takeRest">
        <span>{{ restLabel ?? t('ui.rest') }}</span> <span>{{ written(rest!) }}</span>
      </button>
    </template>
    <template v-if="!hideCurrency || result !== undefined" #suffix>
      <!-- Read on from what is typed: 45+44.25 = 89.25 EUR. -->
      <span v-if="result !== undefined" class="ui-money-input__result" role="status">= <bdi>{{ written(result) }}</bdi></span>
      <template v-if="!hideCurrency">{{ currency }}</template>
    </template>
  </Input>
</template>

<style scoped>
.ui-money-input { font-variant-numeric: tabular-nums lining-nums; }
.ui-money-input__result { color: var(--ui-ink); animation: ui-money-input-in var(--ui-duration-fast) var(--ui-ease-out); }
.ui-money-input :deep(.ui-input__affix) { column-gap: var(--ui-space-2); }
/* An amount reads from left to right on every page: else "1.2*1.5+3" is drawn as "1.5+3*1.2" and a minus stands behind. It keeps its side. */
[dir="rtl"] .ui-money-input :deep(.ui-control__native) { unicode-bidi: plaintext; text-align: right; }
[dir="rtl"] .ui-money-input[data-align="end"] :deep(.ui-control__native) { text-align: left; }
@keyframes ui-money-input-in { from { opacity: 0; } }
/* Among words the currency follows the amount, not the end of the box. */
@supports (field-sizing: content) {
  .ui-money-input[data-align="start"] :deep(.ui-control__native) { flex: 0 1 auto; min-width: 1.5rem; field-sizing: content; }
  .ui-money-input[data-align="start"] :deep(.ui-control__native ~ .ui-input__affix) { flex: 1; }
}
/* As high as the field with its border: a full target for a finger. Where both amounts have no room,
   the one of the rest wraps under the edge: what somebody enters comes first. */
.ui-money-input__rest {
  --_h: var(--ui-control-h);
  display: flex;
  flex-wrap: wrap;
  column-gap: var(--ui-space-1);
  height: var(--_h);
  overflow: hidden;
  /* Its end is where the amount begins: the focus ring must not lie over the first digit. */
  margin-block: calc(-1 * var(--ui-border-width));
  margin-inline: calc(-1 * var(--ui-control-px)) 0;
  padding-block: 0;
  padding-inline: var(--ui-control-px) var(--ui-space-1);
  background: none;
  border: 0;
  border-radius: var(--ui-radius-control);
  color: var(--ui-link);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-medium);
  line-height: var(--_h);
  /* Like a link: without the line it reads as an amount that stands there already. */
  text-decoration: underline 1px;
  text-underline-offset: 0.15em;
  white-space: nowrap;
}
.ui-money-input[data-size="sm"] .ui-money-input__rest { --_h: var(--ui-control-h-sm); }
.ui-money-input[data-size="lg"] .ui-money-input__rest { --_h: var(--ui-control-h-lg); }
.ui-money-input :deep(.ui-input__affix:has(> .ui-money-input__rest)) { flex: 0 1 auto; min-width: 0; }
.ui-money-input:has(.ui-money-input__rest) :deep(.ui-control__native) { min-width: 6rem; }
@supports (field-sizing: content) {
  .ui-money-input:has(.ui-money-input__rest) :deep(.ui-control__native) { flex: 1 0 auto; min-width: 3rem; field-sizing: content; }
}
.ui-money-input__rest:focus-visible { outline-offset: calc(-3 * var(--ui-border-width)); }
.ui-money-input__rest:active { color: color-mix(in srgb, var(--ui-link-hover) 85%, var(--ui-ink)); }
@media (hover: hover) {
  .ui-money-input__rest:hover { color: var(--ui-link-hover); }
}
</style>
