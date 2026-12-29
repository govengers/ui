<script setup lang="ts">
// Other quantities on an order that is confirmed: what that does to its date, and to the dates of
// others, stands there before it is done. What the saw has begun is the least there can be.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import { useSubmit } from '../../../../../ui/submit'
import { refusal, useCommands } from '../commands'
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

/** One field for each thing that was ordered, however many production orders it has. */
const things = computed(() => props.order.lines.map(({ item, name, quantity, price, made, promised, gone }) => {
  const begun = props.lines.filter((line) => line.begun && line.made !== null && made.includes(line.made))
  const least = begun.reduce((total, line) => total + line.quantity, 0)
  return {
    item, quantity, price, /** It has left: nothing to change. */ gone, least: Math.max(1, least), label: promised === null ? name : `${name}, ${words.value.day(promised)}`,
    hint: least === 0 ? undefined : t('erp.change.begun', { quantity: words.value.quantity(least, 'pcs'), order: words.value.list(begun.map((line) => line.made!)) }),
  }
}))
const quantities = ref<(number | null)[]>([])
const changed = computed(() => things.value.some((thing, index) => quantities.value[index] !== thing.quantity))
const wished = computed(() => things.value.map(({ item, quantity, price }, index) => ({ item, price, quantity: quantities.value[index] || quantity })))
const would = useLive(live.wouldShip, () => ({ id: props.order.id, lines: wished.value.map((line) => `${line.item}:${line.quantity}`).join(',') }))
const answer = computed(() => {
  const { ships, late, onTime, lateNow, refused } = would.data.value!
  const { say, list } = words.value
  if (refused) return say(`erp.refused.${refused.reason}`, refused.data)
  return [
    late > 0 ? say('erp.change.late', { day: ships }, late) : say('erp.change.ship', { day: ships }),
    ...(lateNow.length > 0 ? [say('erp.change.lateToo', { orders: list(lateNow) }, lateNow.length)] : []), ...(onTime.length > 0 ? [say('erp.change.onTime', { orders: list(onTime) }, onTime.length)] : []),
  ].join(' ')
})
const bad = computed(() => would.data.value !== undefined && (would.data.value.refused !== null || would.data.value.lateNow.length > 0 || would.data.value.late > props.order.daysLate))

/** What stands there is still about other quantities, or nothing could be said: nobody changes an order unseen. */
const unseen = computed(() => would.stale.value || would.error.value !== undefined)
const { form, busy, error, clear } = useSubmit(async () => {
  if (changed.value && unseen.value) throw refusal(t(would.error.value ? 'erp.change.failed' : 'erp.draft.working'))
  if (changed.value) await send('saveSalesOrder', { body: { id: props.order.id, customer: props.order.customer, wanted: props.order.wanted, lines: wished.value }, facts: { order: props.order.id }, says: 'changeQuantities', onFailure: 'throw' })
  open.value = false
})
watch(open, (is) => {
  if (!is) return
  clear()
  quantities.value = things.value.map((thing) => thing.quantity)
}, { immediate: true })
/** It is about the quantities that stood here. */
watch(quantities, () => { if (!busy.value) clear() }, { deep: true })
</script>

<template>
  <Dialog v-model="open" :title="t('erp.change.title', { id: order.id })" :busy="busy" :dirty="changed">
    <form id="change-quantities" class="rows" v-bind="form">
      <template v-for="(thing, index) in things" :key="index">
        <Field v-if="!thing.gone" :label="thing.label" :hint="thing.hint" row>
          <NumberField v-model="quantities[index]!" :name="`quantity.${index}`" :min="thing.least" :max="most" :unit="words.unit('pcs')" required />
        </Field>
      </template>
      <p v-if="would.error.value" class="answer" data-bad>{{ t('erp.change.failed') }} <Button size="sm" @click="would.retry">{{ t('ui.retry') }}</Button></p>
      <p v-else-if="would.data.value" class="answer" :data-bad="bad || undefined" :data-behind="would.stale.value || undefined" :aria-busy="would.stale.value || undefined" aria-live="polite">{{ answer }}</p>
      <p v-if="error && !would.error.value" class="answer" data-bad role="alert">{{ error }}</p>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('erp.change.keep') }}</Button>
      <Button type="submit" form="change-quantities" variant="primary" data-action="saveSalesOrder" :loading="busy" :disabled="!changed">{{ t('erp.change.send') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.rows { display: grid; gap: var(--ui-space-4); }
.answer { margin: 0; padding-block-start: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-weight: var(--ui-weight-medium); }
.answer[data-bad] { color: var(--ui-danger); }
.answer[data-behind] { opacity: 0.6; }
</style>
