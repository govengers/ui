<script setup lang="ts">
// LineOff: how much a discount takes off, in percent or as an amount, and which of the two beside it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRefusal } from '../../Field/field'
import Field from '../../Field/Field.vue'
import MoneyInput from '../../MoneyInput/MoneyInput.vue'
import NumberField from '../../NumberField/NumberField.vue'
import Select from '../../Select/Select.vue'
import { useLinesContext } from './context'
import { isUnplaced, type Line } from './lines'

const props = defineProps<{ line: Line; index: number; /** What it is taken off. */ above?: number | undefined; error?: string | undefined; labelled?: boolean | undefined }>()

const { t } = useI18n()
const { settings, put } = useLinesContext()
/** Chosen, while nothing stands there yet that would tell. */
const wanted = ref<'percent' | 'amount'>('percent')
const kind = computed(() => (typeof props.line.price === 'number' ? 'amount' : typeof props.line.discount === 'number' ? 'percent' : wanted.value))
const kinds = computed(() => [{ value: 'percent', label: '%' }, { value: 'amount', label: settings.currency }])
const align = computed(() => (props.labelled ? 'start' : 'end'))
const unplaced = computed(() => (isUnplaced(props.line, props.above) ? t('ui.lineDiscountFirst') : undefined))
const wrong = computed(() => props.error ?? unplaced.value)
// It is not in the total, so the form is not sent with it either.
const root = ref<HTMLElement | null>(null)
useRefusal(() => root.value?.querySelector('input'), () => unplaced.value)
const name = computed(() => `${settings.name}.${props.index}.${kind.value === 'percent' ? 'discount' : 'price'}`)

function change(next: string): void {
  wanted.value = next as 'percent' | 'amount'
  put(props.line.id, { discount: null, price: null })
}
</script>

<template>
  <div ref="root" class="ui-line-off" :data-labelled="labelled || undefined">
    <Field :label="t('ui.lineDiscount')" :hide-label="!labelled" :error="wrong" required>
      <NumberField v-if="kind === 'percent'" size="sm" :buttons="false" :align="align" :max-digits="3" :min="0" :max="100" :name="name" :model-value="line.discount" @update:model-value="(discount) => put(line.id, { discount })" />
      <MoneyInput v-else size="sm" hide-currency :align="align" :min="0" :currency="settings.currency" :name="name" :model-value="line.price" @update:model-value="(price) => put(line.id, { price })" />
    </Field>
    <Field class="ui-line-off__kind" :label="t('ui.lineUnit')" :hide-label="!labelled">
      <Select size="sm" :options="kinds" :model-value="kind" @update:model-value="change" />
    </Field>
  </div>
</template>

<style scoped>
.ui-line-off { display: flex; align-items: start; gap: var(--_gap); }
.ui-line-off > * { flex: none; }
.ui-line-off > :first-child { width: var(--_quantity); }
.ui-line-off__kind { width: var(--_unit); }
.ui-line-off[data-labelled] { gap: var(--ui-space-3); }
.ui-line-off[data-labelled] > * { flex: 1 1 5rem; width: auto; }
.ui-line-off[data-labelled] > :first-child { flex-basis: 8rem; }
</style>
