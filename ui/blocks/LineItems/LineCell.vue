<script setup lang="ts">
// LineCell: one field of one line, with its label and what is wrong with it. The same in a row, where the
// head of the column is the label for the eye, and in a card, where the label stands above it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Field from '../../Field/Field.vue'
import MoneyInput from '../../MoneyInput/MoneyInput.vue'
import NumberField from '../../NumberField/NumberField.vue'
import Select from '../../Select/Select.vue'
import { useLinesContext } from './context'
import type { Line, LineField } from './lines'
import LineText from './LineText.vue'

const props = defineProps<{
  line: Line
  field: LineField
  /** Its place in the array. */
  index: number
  /** What people call it by; words between the lines have none. */
  number?: number | undefined
  /** Why it was refused. */
  error?: string | undefined
  /** In a card: with its label above it, and minus and plus at a quantity. */
  labelled?: boolean | undefined
  /** What it is stands in it while it is empty: in a card nothing else says so. */
  placeholder?: boolean | undefined
  /** The row after the last line: nothing has to stand in it. */
  blank?: boolean | undefined
}>()

const { t } = useI18n()
const { settings, title, put } = useLinesContext()

const own = computed(() => (props.line.kind ? t('ui.lineText') : title(props.field)))
const label = computed(() => (props.labelled || props.number === undefined ? own.value : t('ui.lineField', { field: own.value, n: props.number })))
/** `lines.2.price`: what an agent fills in, and how a server says what is wrong. */
const name = computed(() => (props.blank ? undefined : `${settings.name}.${props.index}.${props.field}`))
const placeholder = computed(() => (props.blank ? t(settings.itemsOnly ? 'ui.lineAddItem' : 'ui.lineAdd') : props.line.kind === 'discount' ? t('ui.lineDiscount') : props.placeholder ? own.value : undefined))
/** Under each other the figures stand at the end, alone in a card under their label. */
const align = computed(() => (props.labelled ? 'start' : 'end'))
/** A rate that is none of those to choose from: nothing would be added for it, so it is said, not hidden. */
const wrong = computed(() => {
  const { tax } = props.line
  if (props.error || props.field !== 'tax' || !tax || (settings.taxes ?? []).some(({ value }) => value === tax)) return props.error
  return t('ui.lineNotListed', { text: tax })
})
/** A discount may come without words, a line without a discount; unit and rate are chosen already, or missing. */
const required = computed(() => {
  if (props.blank || props.field === 'discount') return false
  if (props.field === 'unit') return props.line.unit === undefined
  // One that is not in the list is no rate: the form is not sent with a line that bears no tax.
  if (props.field === 'tax') return !(settings.taxes ?? []).some(({ value }) => value === props.line.tax)
  return !(props.line.kind === 'discount' && props.field === 'text')
})
</script>

<template>
  <Field class="ui-line-cell" :label="label" :hide-label="!labelled" :error="wrong" :required="required">
    <LineText v-if="field === 'text'" :line="line" :name="name" :placeholder="placeholder" />
    <NumberField v-else-if="field === 'quantity'" size="sm" :buttons="labelled" :block="labelled" :max-digits="3" :name="name" :model-value="line.quantity" @update:model-value="(quantity) => put(line.id, { quantity })" />
    <Select v-else-if="field === 'unit'" size="sm" :name="name" :options="settings.units ?? []" :model-value="line.unit" @update:model-value="(unit) => put(line.id, { unit })" />
    <MoneyInput v-else-if="field === 'price'" size="sm" hide-currency :align="align" :currency="settings.currency" :digits="settings.digits" :name="name" :model-value="line.price" @update:model-value="(price) => put(line.id, { price })" />
    <NumberField v-else-if="field === 'discount'" size="sm" :buttons="false" :align="align" :max-digits="3" :min="0" :max="100" unit="%" placeholder=" " :name="name" :model-value="line.discount" @update:model-value="(discount) => put(line.id, { discount })" />
    <Select v-else size="sm" :name="name" :options="settings.taxes ?? []" :model-value="line.tax" @update:model-value="(tax) => put(line.id, { tax })" />
  </Field>
</template>
