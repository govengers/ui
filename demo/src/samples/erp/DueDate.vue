<script setup lang="ts">
// When a purchase order comes, said the same way in every list and on its page: at the dock, overdue,
// moved by the supplier, announced for an hour, or the confirmed day.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWords } from './words'
import type { PurchaseRow } from './world/rows'

const props = defineProps<{ order: PurchaseRow }>()
const { t } = useI18n()
const words = useWords()
/** Of an order that comes in parts all days: the first one alone would promise all of it. */
const days = computed(() => [...new Set(props.order.lines.filter((line) => line.received < line.quantity).map((line) => line.due))].sort().map((due) => words.value.day(due)))
</script>

<template>
  <span class="due">
    <span v-if="order.status === 'arrived'" class="here">{{ t('erp.receive.dockSince', { dock: order.dock ?? '', time: words.time(order.arrivedAt ?? '') }) }}</span>
    <span v-else-if="order.announced">{{ t('erp.receive.window', { from: order.announced[0], to: order.announced[1] }) }}</span>
    <template v-else-if="order.due">
      <s v-if="order.was">{{ words.day(order.was) }}</s>
      <span>{{ days.length > 1 && order.status === 'ordered' ? words.list(days) : words.day(order.due) }}</span>
      <span v-if="order.overdue > 0" class="late">{{ t('erp.receive.daysOverdue', { n: order.overdue }, order.overdue) }}</span>
    </template>
    <span v-if="order.delays.length > 0" class="holds">{{ t('erp.buy.holdsUp', { n: order.delays.length }, order.delays.length) }}</span>
    <span v-if="order.askedAt && order.status === 'ordered'" class="quiet">{{ t('erp.buy.askedAt', { time: words.time(order.askedAt) }) }}</span>
  </span>
</template>

<style scoped>
.due { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
s, .quiet { color: var(--ui-muted); }
.late { color: var(--ui-warning-ink); }
.holds { color: var(--ui-danger); }
.here { font-weight: var(--ui-weight-medium); }
</style>
