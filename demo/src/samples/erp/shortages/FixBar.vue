<script setup lang="ts">
// The sentence beside the button: what the ticked fixes come to, in customer orders and in euros,
// and what they ask too much of.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useWords } from '../words'
import type { ShortageDetail } from '../world/reads'

const props = defineProps<{
  detail: ShortageDetail
  /** The figures are those of other ticks. */
  behind: boolean
  /** The ones for these ticks take long, or do not come at all. */
  unanswered: boolean
}>()
const { t } = useI18n()
const words = useWords()

const sentence = computed(() => {
  if (props.unanswered) return t('erp.shortages.unanswered')
  const { shortage, orders, fixes, draft, unit } = props.detail
  const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.shortages.${key}`, facts, count)
  if (shortage === null) return ''
  if (draft === null) {
    const total = orders.reduce((sum, order) => sum + order.total, 0)
    if (orders.length > 0) return say(fixes.length > 0 ? 'noPick' : 'someLate', { total }, orders.length)
    return shortage.waits.length > 0 ? say('noPickHall', { orders: words.value.list(shortage.waits) }, shortage.waits.length) : say('noPickSoon')
  }
  return orders.length === 0 ? draft.short === 0 ? say('wouldCover') : say('stillShort', { quantity: draft.short, unit }) : draft.late === 0 ? say('allBack', {}, orders.length) : say('wouldStay', { total: draft.lateTotal }, draft.late)
})
const cost = computed(() => {
  const { draft, fixes } = props.detail
  if (draft === null || props.unanswered) return ''
  if (draft.cost === 0) return t('erp.shortages.nothingMore')
  return words.value.say(fixes.some((fix) => fix.key === 'order') ? 'erp.shortages.spends' : 'erp.shortages.extra', { cost: draft.cost })
})
/** One is said as it is, of several how many there are: which ones stands at the fix that causes them. */
const over = computed(() => {
  const [first, ...more] = props.unanswered ? [] : props.detail.draft?.overload ?? []
  if (first === undefined) return undefined
  return t('erp.shortages.toSettle', { what: more.length === 0 ? words.value.say('erp.shortages.over', { ...first }) : t('erp.shortages.overMany', { n: more.length + 1 }) })
})
</script>

<template>
  <p class="sum" role="status" :aria-busy="behind || undefined">
    <strong>{{ sentence }}</strong> {{ cost }}
    <span v-if="over" class="over"><Icon name="triangle-exclamation-point" size="sm" />{{ over }}</span>
  </p>
</template>

<style scoped>
.sum { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-2); margin: 0; color: var(--ui-ink-2); }
strong { color: var(--ui-ink); }
.over { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-warning-ink); }
</style>
