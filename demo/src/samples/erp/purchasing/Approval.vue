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
import { verdict } from './standing'
import { useWritten } from './written'

const props = defineProps<{ purchase: Purchase; decide: (decision: Decision) => Promise<unknown> }>()
const { t, tm, rt } = useI18n()
const words = useWords()

const order = computed(() => props.purchase.order)
/** What would come. How much it costs stands on the Button and under the lines, and more than two are named by these. */
const question = computed((): string => {
  const { lines } = order.value
  if (lines.length === 0) return t('erp.buy.askService')
  if (lines.length > 2) return t('erp.buy.askItems', { n: lines.length })
  return t('erp.buy.ask', { what: words.value.list(lines.map((line) => `${words.value.quantity(line.quantity, props.purchase.reach.find((each) => each.item === line.item)?.unit ?? 'pcs')} ${line.name}`)) })
})
const reasons = computed(() => (tm('erp.buy.reasons') as unknown[]).map((each) => rt(each as string)))

/** A reason that was begun is there again after a look at another order. */
const begun = useWritten()
/** An order that was taken back leaves its number to the next one: the moment of asking tells the two apart. */
const asked = computed(() => `${order.value.id} ${order.value.sentAt ?? ''}`)
const written = computed({ get: () => begun[asked.value] ?? '', set: (text) => { begun[asked.value] = text } })

const card = useTemplateRef('card')
defineExpose({ approve: () => card.value?.approve(), decline: () => card.value?.decline() })
</script>

<template>
  <DecisionCard
    ref="card" bare stays :title="question"
    :by="{ name: order.by }" :asked-at="order.sentAt ?? undefined" :due="order.decideWhy === 'contract' ? order.decideBy?.slice(0, 10) : undefined"
    :approve-label="t('erp.buy.approve', { amount: words.money(order.total) })" :decline-label="t('erp.buy.return')"
    reason="required" :reason-label="t('erp.buy.why', { by: order.by })" v-model:why="written" :reasons="reasons" :decide="decide" action="approvePurchase" decline-action="returnPurchase"
  ><p class="verdict"><RecordText :text="verdict(purchase, words)" /></p><PurchaseFacts :purchase="purchase" /></DecisionCard>
</template>

<style scoped>
.verdict { max-width: var(--ui-measure); }
</style>
