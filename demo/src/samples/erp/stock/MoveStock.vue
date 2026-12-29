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
import { useWords } from '../words'
import { roomIn, type Held } from './racks'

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
const room = (place: string): number => roomIn(props.places, source.value, place)
const most = computed(() => (bin.value === undefined ? undefined : Math.min(bin.value.quantity, target.value === null ? Infinity : room(target.value))))
/** What this form wrote into the field, as long as nobody has written another number. */
let offered: number | null = null
/** Another place is chosen: as much as goes, unless somebody has said how much and it fits. What others do to the stock meanwhile changes no number here; one that is too high by then is refused at the field. */
watch([source, target], ([from], [before]) => {
  if (!open.value) return
  if (from !== before || quantity.value === offered || (quantity.value ?? 0) > (most.value ?? 0)) quantity.value = offered = most.value ?? null
})

const sources = computed(() => bins.value.filter((each) => props.to === undefined || roomIn(props.places, each.id, props.to) > 0).map((each) => ({ value: each.id, label: each.name, hint: `${each.id}, ${words.value.quantity(each.quantity, each.unit)}` })))
const targets = computed(() => props.places.filter((place) => room(place.id) > 0).sort((left, right) => Number(right.bin !== undefined) - Number(left.bin !== undefined))
  .map((place) => ({ value: place.id, label: place.id, hint: t('erp.stock.roomFor', { quantity: amount(room(place.id)) }), group: t(place.bin ? 'erp.stock.sameItem' : 'erp.stock.emptyPlaces') })))
const warehouse = (id: string | null): string | undefined => props.places.find((place) => place.id === id)?.warehouse
const byTruck = computed(() => source.value !== null && target.value !== null && warehouse(source.value) !== warehouse(target.value))

const { form, busy, error, errors, clear } = useSubmit(async () => {
  await props.move(source.value!, target.value!, quantity.value!)
  open.value = false
})
watch(open, (is) => {
  if (!is) return
  clear()
  source.value = props.from ?? null
  target.value = props.to ?? null
  quantity.value = offered = most.value ?? null
}, { immediate: true })
/** Something would be lost: closing asks first. */
const dirty = computed(() => (props.from === undefined && source.value !== null) || target.value !== (props.to ?? null) || quantity.value !== offered)
</script>

<template>
  <Dialog v-model="open" :title="from ? t('erp.stock.moveTitle', { place: from }) : t('erp.stock.putTitle', { place: to })" :description="from && bin ? `${bin.name}, ${amount(bin.quantity)}` : undefined" :busy="busy" :dirty="dirty">
    <form id="move-stock" class="fields" v-bind="form">
      <Field v-if="!from" :label="t('erp.stock.source')" :error="errors['from']" required><Combobox v-model="source" name="from" :options="sources" :placeholder="t('erp.stock.sourceHint')" /></Field>
      <Field v-if="!to || from" :label="t('erp.stock.target')" :hint="byTruck ? t('erp.stock.byTruck') : undefined" :error="errors['to']" required><Combobox v-model="target" name="to" :options="targets" :placeholder="t('erp.stock.targetHint')" /></Field>
      <Field v-if="bin" :label="t('erp.stock.quantity')" :hint="t('erp.stock.most', { quantity: amount(most ?? 0) })" :error="errors['quantity']" required><NumberField v-model="quantity" name="quantity" :min="bin.unit === 'pcs' ? 1 : 0.1" :max="most" :max-digits="bin.unit === 'pcs' ? 0 : 1" :unit="words.unit(bin.unit)" /></Field>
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
