<script setup lang="ts">
// Everything about a purchase order that helps to judge it: what whoever ordered it wrote, the prices,
// who needs it, and what it does to the stock. The same for an approval, a look beside a list and its page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import HangList from '../HangList.vue'
import { useWords } from '../words'
import type { Purchase } from '../world/incoming'
import PurchaseLines from './PurchaseLines.vue'
import ReachChart from './ReachChart.vue'

const props = defineProps<{ purchase: Purchase }>()
const { t } = useI18n()
const words = useWords()
/** What is in it and no order waits for, where some wait for the rest. */
const spare = computed(() => props.purchase.reach.filter(({ item }) => !props.purchase.hangs.some((hang) => hang.parts.some((part) => part.item === item))).map(({ name }) => name))
</script>

<template>
  <div class="facts">
    <blockquote v-if="purchase.order.note"><p>{{ purchase.order.note }}</p><footer>{{ purchase.order.by }}</footer></blockquote>
    <blockquote v-if="purchase.order.returned"><p>{{ t('erp.buy.sentBack', { reason: purchase.order.returned }) }}</p></blockquote>
    <PurchaseLines :purchase="purchase" />
    <section v-if="purchase.hangs.length > 0"><h3>{{ t('erp.hangs.title') }}</h3><HangList :hangs="purchase.hangs" :named="purchase.reach.length > 1" :delays="purchase.order.status === 'approval' ? undefined : purchase.order.delays" /><p v-if="spare.length > 0" class="spare">{{ t('erp.hangs.spare', { names: words.list(spare) }) }}</p></section>
    <!-- Sent back it changes nothing: with it and without it are the same. -->
    <section v-if="purchase.reach.length > 0 && purchase.order.status !== 'returned'">
      <h3>{{ t('erp.buy.stock') }}</h3>
      <div class="charts"><ReachChart v-for="each in purchase.reach" :key="each.item" :reach="each" :days="purchase.days" /></div>
    </section>
  </div>
</template>

<style scoped>
.facts { display: grid; gap: var(--ui-space-6); min-width: 0; container: purchase / inline-size; }
.facts > * { min-width: 0; }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
blockquote { max-width: var(--ui-measure); margin: 0; }
blockquote p { margin: 0; }
blockquote p::before { content: open-quote; }
blockquote p::after { content: close-quote; }
blockquote footer { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.charts { display: grid; gap: var(--ui-space-6); }
.spare { margin: var(--ui-space-2) 0 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
@container purchase (min-width: 44rem) { .charts:has(> :nth-child(2)) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
</style>
