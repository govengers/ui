<script setup lang="ts">
// Other quantities on an order that is confirmed: what that does to its date, and to the dates of
// others, stands there before it is done. What the saw has begun keeps its quantity.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { useWords } from '../words'
import { live } from '../world'
import type { ShownChainLine } from '../world/orderReads'
import type { SalesRow } from '../world/rows'
import { most } from './draft'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{ order: SalesRow; lines: readonly ShownChainLine[] }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

const quantities = ref<(number | null)[]>([])
watch(open, (is) => { if (is) quantities.value = props.lines.map((line) => line.quantity) }, { immediate: true })
/** Made in several goes, the same item has several lines: then each says which production order it is. */
const nameOf = ({ item, name, made }: ShownChainLine): string => (made !== null && props.lines.filter((line) => line.item === item).length > 1 ? `${name}, ${made}` : name)
const changed = computed(() => props.lines.some((line, index) => quantities.value[index] !== line.quantity))
const wished = computed(() => props.lines.map(({ item, quantity }, index) => ({ item, quantity: quantities.value[index] || quantity })))
const would = useLive(live.wouldShip, () => ({ id: props.order.id, lines: wished.value.map((line) => `${line.item}:${line.quantity}`).join(',') }))
const answer = computed(() => {
  const { ships, late, onTime, lateNow } = would.data.value!
  const { say, list } = words.value
  return [
    late > 0 ? say('erp.change.late', { day: ships }, late) : say('erp.change.ship', { day: ships }),
    ...(lateNow.length > 0 ? [say('erp.change.lateToo', { orders: list(lateNow) }, lateNow.length)] : []), ...(onTime.length > 0 ? [say('erp.change.onTime', { orders: list(onTime) }, onTime.length)] : []),
  ].join(' ')
})
const bad = computed(() => would.data.value !== undefined && (would.data.value.lateNow.length > 0 || would.data.value.late > props.order.daysLate))

const { form, busy, error } = useSubmit(async () => {
  const lines = wished.value.map((line, index) => ({ ...line, price: props.lines[index]!.price }))
  if (changed.value) await send('saveSalesOrder', { body: { id: props.order.id, customer: props.order.customer, wanted: props.order.wanted, lines }, facts: { order: props.order.id }, says: 'changeQuantities', onFailure: 'throw' })
  open.value = false
})
</script>

<template>
  <Dialog v-model="open" :title="t('erp.change.title', { id: order.id })" :busy="busy">
    <form id="change-quantities" class="rows" v-bind="form">
      <template v-for="(line, index) in lines" :key="index">
        <p v-if="line.begun" class="begun"><span>{{ line.name }}</span><span>{{ t('erp.change.begun', { quantity: words.quantity(line.quantity, 'pcs'), order: line.made }) }}</span></p>
        <Field v-else :label="nameOf(line)" row><NumberField v-model="quantities[index]!" :name="`quantity.${index}`" :min="1" :max="most" :unit="words.unit('pcs')" required /></Field>
      </template>
      <p v-if="would.error.value" class="answer" data-bad>{{ t('erp.change.failed') }}</p>
      <p v-else-if="would.data.value" class="answer" :data-bad="bad || undefined" aria-live="polite">{{ answer }}</p>
      <p v-if="error" class="answer" data-bad role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('erp.change.keep') }}</Button>
      <Button type="submit" form="change-quantities" variant="primary" data-action="saveSalesOrder" :loading="busy" :disabled="!changed">{{ t('erp.change.send') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.rows { display: grid; gap: var(--ui-space-4); }
.begun { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--ui-space-1) var(--ui-space-4); margin: 0; }
.begun span:last-child { color: var(--ui-muted); }
.answer { margin: 0; padding-block-start: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-weight: var(--ui-weight-medium); }
.answer[data-bad] { color: var(--ui-danger); }
</style>
