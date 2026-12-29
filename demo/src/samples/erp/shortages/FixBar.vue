<script setup lang="ts">
// The sentence beside the button: what the ticked fixes come to, in customer orders and in euros,
// and what they ask too much of.
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { FixKind } from '../rules/fixes'
import { useWords } from '../words'
import type { ShortageDetail } from '../world/reads'

const props = defineProps<{ detail: ShortageDetail; /** What is ticked now. */ picks: readonly FixKind[] }>()
const { t } = useI18n()
const words = useWords()

/** The figures are those of other ticks: said when the answer takes long, or does not come at all. */
const behind = computed(() => [...props.picks].sort().join() !== [...(props.detail.draft?.fixes ?? [])].sort().join())
const unanswered = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
watch(behind, (is) => {
  clearTimeout(timer)
  unanswered.value = false
  if (is) timer = setTimeout(() => { unanswered.value = true }, 1000)
}, { immediate: true })
onScopeDispose(() => clearTimeout(timer))

const sentence = computed(() => {
  if (unanswered.value) return t('erp.shortages.unanswered')
  const { shortage, orders, fixes, draft, unit } = props.detail
  const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.shortages.${key}`, facts, count)
  if (shortage === null) return ''
  if (draft === null) {
    const total = orders.reduce((sum, order) => sum + order.total, 0)
    if (orders.length > 0) return say(fixes.length > 0 ? 'noPick' : 'someLate', { total }, orders.length)
    return shortage.waits.length > 0 ? say('noPickHall', { orders: words.value.list(shortage.waits) }, shortage.waits.length) : say('noPickSoon')
  }
  return orders.length === 0 ? draft.short === 0 ? say('covers') : say('stillShort', { quantity: draft.short, unit }) : draft.late === 0 ? say('allBack', {}, orders.length) : say('someLate', { total: draft.lateTotal }, draft.late)
})
const cost = computed(() => {
  const { draft, fixes } = props.detail
  if (draft === null || unanswered.value) return ''
  if (draft.cost === 0) return t('erp.shortages.nothingMore')
  return words.value.say(fixes.some((fix) => fix.key === 'order') ? 'erp.shortages.spends' : 'erp.shortages.extra', { cost: draft.cost })
})
/** The first of them says it: the operations after it follow from the same move. */
const over = computed(() => (unanswered.value ? undefined : props.detail.draft?.overload[0]))
</script>

<template>
  <p class="sum" role="status" :aria-busy="behind || undefined">
    <strong>{{ sentence }}</strong> {{ cost }}
    <span v-if="over" class="over"><Icon name="triangle-exclamation-point" size="sm" />{{ words.say('erp.shortages.over', { ...over }) }}</span>
  </p>
</template>

<style scoped>
.sum { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-2); margin: 0; color: var(--ui-ink-2); }
strong { color: var(--ui-ink); }
.over { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-warning-ink); }
</style>
