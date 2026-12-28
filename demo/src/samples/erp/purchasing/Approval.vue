<script setup lang="ts">
// One purchase order that waits for a yes: is it needed, is the price right, what happens if it waits.
// The first sentence answers all three, the figures under it show why.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DecisionCard from '../../../../../ui/blocks/DecisionCard/DecisionCard.vue'
import type { Decision } from '../../../../../ui/blocks/DecisionCard/decision'
import RecordText from '../RecordText.vue'
import { useWords } from '../words'
import type { Purchase } from '../world/incoming'
import PurchaseFacts from './PurchaseFacts.vue'

const props = defineProps<{ purchase: Purchase; decide: (decision: Decision) => Promise<unknown> }>()
const { t, tm, rt } = useI18n()
const words = useWords()

const order = computed(() => props.purchase.order)
const verdict = computed((): string => {
  const { hangs, reach, days } = props.purchase
  const [first] = hangs
  const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.buy.verdict.${key}`, facts, count)
  if (first !== undefined) {
    const customer = first.sale === null ? '' : ` ${say('customer', { order: first.sale.id, customer: first.sale.customer })}`
    if (first.until !== null) return say('late', { order: first.order, day: first.day, until: first.until }) + customer
    return say(order.value.decideWhy === 'hall' ? 'hall' : 'needed', { order: first.order, op: first.op, day: first.day, by: order.value.decideBy ?? undefined }) + customer
  }
  const [stock] = reach
  if (stock === undefined) return say('service')
  // The end of what the plan knows, not the lowest day: that one no order of today can change any more.
  return [say('nobody'), say('left', { quantity: stock.before.at(-1), unit: stock.unit, day: days.at(-1) }), stock.lasts === null ? '' : say('lasts', {}, stock.lasts)].join(' ').trim()
})
const reasons = computed(() => (tm('erp.buy.reasons') as unknown[]).map((each) => rt(each as string)))

const card = useTemplateRef('card')
defineExpose({ approve: () => card.value?.approve(), decline: () => card.value?.decline() })
</script>

<template>
  <DecisionCard
    ref="card" bare stays :title="t('erp.buy.ask', { amount: words.money(order.total) })"
    :by="{ name: order.by }" :asked-at="order.sentAt ?? undefined" :due="order.decideWhy === 'price' ? undefined : order.decideBy?.slice(0, 10)"
    :approve-label="t('erp.buy.approve', { amount: words.money(order.total) })" :decline-label="t('erp.buy.return')"
    reason="required" :reason-label="t('erp.buy.why', { by: order.by })" :reasons="reasons" :decide="decide" action="decidePurchase"
  ><p class="verdict"><RecordText :text="verdict" /></p><PurchaseFacts :purchase="purchase" /></DecisionCard>
</template>

<style scoped>
.verdict { max-width: var(--ui-measure); }
</style>
