<script setup lang="ts">
// When a purchase order comes, said the same way in every list and on its page: at the dock, overdue,
// moved by the supplier, announced for an hour, or the confirmed day.
import { useI18n } from 'vue-i18n'
import { useWords } from './words'
import type { PurchaseRow } from './world/rows'

defineProps<{ order: PurchaseRow }>()
const { t } = useI18n()
const words = useWords()
</script>

<template>
  <span class="due">
    <span v-if="order.status === 'arrived'" class="here">{{ t('erp.receive.dockSince', { dock: order.dock ?? '', time: words.time(order.arrivedAt ?? '') }) }}</span>
    <span v-else-if="order.announced">{{ t('erp.receive.window', { from: order.announced[0], to: order.announced[1] }) }}</span>
    <template v-else-if="order.due">
      <s v-if="order.was">{{ words.day(order.was) }}</s>
      <span>{{ words.day(order.due) }}</span>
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
