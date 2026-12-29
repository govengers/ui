<script setup lang="ts">
// From one place to another: from a place that is open, or into a free one. Only places with room are
// offered, those that hold the same item first. Between the buildings the truck takes it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import { useSubmit } from '../../../../../ui/submit'
import { roomFor } from '../rules/stock'
import { useWords } from '../words'
import type { Held } from './racks'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{
  places: readonly Held[]
  from?: string | undefined
  to?: string | undefined
  /** Moves it; a rejection is said at the button. */
  move: (from: string, to: string, quantity: number) => Promise<void>
}>()
const { t } = useI18n()
const words = useWords()

const source = ref<string | null>(null)
const target = ref<string | null>(null)
const quantity = ref<number | null>(null)
const bins = computed(() => props.places.flatMap(({ bin }) => bin ?? []))
const bin = computed(() => bins.value.find((each) => each.id === source.value))
const amount = (value: number): string => words.value.quantity(value, bin.value?.unit ?? 'pcs')
const room = (place: string): number => (bin.value === undefined || place === bin.value.id ? 0 : roomFor(bins.value, place, bin.value.item, bin.value.state))
const most = computed(() => (bin.value === undefined ? undefined : Math.min(bin.value.quantity, target.value === null ? Infinity : room(target.value))))
watch(open, (is) => {
  if (!is) return
  source.value = props.from ?? null
  target.value = props.to ?? null
  quantity.value = most.value ?? null
}, { immediate: true })
/** As much as goes, for another source and as long as nobody has said how much; a number somebody wrote only gives way to a place with less room. */
watch([source, most], ([from, now], [before, last]) => {
  if (!open.value) return
  if (from !== before || quantity.value === (last ?? null) || (quantity.value ?? 0) > (now ?? 0)) quantity.value = now ?? null
})

const sources = computed(() => bins.value.filter((each) => props.to === undefined || (each.id !== props.to && roomFor(bins.value, props.to, each.item, each.state) > 0)).map((each) => ({ value: each.id, label: each.name, hint: `${each.id}, ${words.value.quantity(each.quantity, each.unit)}` })))
const targets = computed(() => props.places.filter((place) => room(place.id) > 0).sort((left, right) => Number(right.bin !== undefined) - Number(left.bin !== undefined))
  .map((place) => ({ value: place.id, label: place.id, hint: t('erp.stock.roomFor', { quantity: amount(room(place.id)) }), group: t(place.bin ? 'erp.stock.sameItem' : 'erp.stock.emptyPlaces') })))
const warehouse = (id: string | null): string | undefined => props.places.find((place) => place.id === id)?.warehouse
const byTruck = computed(() => source.value !== null && target.value !== null && warehouse(source.value) !== warehouse(target.value))

const { form, busy, error } = useSubmit(async () => {
  await props.move(source.value!, target.value!, quantity.value!)
  open.value = false
})
</script>

<template>
  <Dialog v-model="open" :title="from ? t('erp.stock.moveTitle', { place: from }) : t('erp.stock.putTitle', { place: to })" :description="from && bin ? `${bin.name}, ${amount(bin.quantity)}` : undefined" :busy="busy">
    <form id="move-stock" class="fields" v-bind="form">
      <Field v-if="!from" :label="t('erp.stock.source')" required><Combobox v-model="source" name="from" :options="sources" :placeholder="t('erp.stock.sourceHint')" /></Field>
      <Field v-if="!to || from" :label="t('erp.stock.target')" :hint="byTruck ? t('erp.stock.byTruck') : undefined" required><Combobox v-model="target" name="to" :options="targets" :placeholder="t('erp.stock.targetHint')" /></Field>
      <Field v-if="bin" :label="t('erp.stock.quantity')" :hint="t('erp.stock.most', { quantity: amount(most ?? 0) })" required><NumberField v-model="quantity" name="quantity" :min="bin.unit === 'pcs' ? 1 : 0.1" :max="most" :max-digits="bin.unit === 'pcs' ? 0 : 1" :unit="words.unit(bin.unit)" /></Field>
      <p v-if="!from && byTruck" class="note">{{ t('erp.stock.byTruck') }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('erp.stock.keep') }}</Button>
      <Button type="submit" form="move-stock" variant="primary" data-action="moveStock" :loading="busy">{{ bin && quantity ? t('erp.stock.send', { quantity: amount(quantity) }) : t('erp.stock.move') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.note, .error { margin: 0; color: var(--ui-muted); }
.error { color: var(--ui-danger); }
</style>
