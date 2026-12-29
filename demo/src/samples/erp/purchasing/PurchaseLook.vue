<script setup lang="ts">
// An order that is on its way, beside the list: when it comes and who waits, whom to call, and all that is known of it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import RecordHistory from '../RecordHistory.vue'
import { useWords } from '../words'
import { live } from '../world'
import type { PurchaseRow } from '../world/rows'
import PurchaseFacts from './PurchaseFacts.vue'
import { standing } from './standing'

const props = defineProps<{ order: PurchaseRow }>()
const { t } = useI18n()
const words = useWords()
const read = useLive(live.purchase, () => ({ id: props.order.id }))
/** The row beside the list is there: what is missing is the rest of it. */
const failed = computed(() => read.error.value !== undefined && read.data.value === undefined)
const purchase = computed(() => (read.data.value?.order.id === props.order.id ? read.data.value : undefined))
</script>

<template>
  <EmptyState v-if="failed" kind="failed" :title="t('erp.buy.failed')" :description="t('erp.shortages.failedText')"><template #action><Button @click="read.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
  <div v-else class="look">
    <p v-if="purchase" class="lead">{{ standing(purchase, words) }}</p>
    <Skeleton v-else :lines="2" />
    <DescriptionList :columns="1" :loading="!purchase" :items="[{ key: 'contact', label: t('erp.receive.contact'), value: purchase && `${purchase.contact}, ${purchase.city.replaceAll(' ', '\u00a0')}` }, { key: 'by', label: t('erp.buy.orderedBy'), value: order.by }]" />
    <PurchaseFacts v-if="purchase" :purchase="purchase" />
    <Skeleton v-else :lines="6" />
    <section><h3>{{ t('erp.history.title') }}</h3><RecordHistory :id="order.id" /></section>
  </div>
</template>

<style scoped>
.look { display: grid; gap: var(--ui-space-6); }
.lead { margin: 0; font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); text-wrap: balance; }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
</style>
