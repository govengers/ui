<script setup lang="ts">
// An order that is on its way, beside the list: whom to call, and all that is known of it.
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import DueDate from '../DueDate.vue'
import RecordHistory from '../RecordHistory.vue'
import { live } from '../world'
import type { PurchaseRow } from '../world/rows'
import PurchaseFacts from './PurchaseFacts.vue'

const props = defineProps<{ order: PurchaseRow }>()
const { t } = useI18n()
const read = useLive(live.purchase, () => ({ id: props.order.id }))
</script>

<template>
  <div class="look">
    <DescriptionList :columns="1" :items="[{ key: 'due', label: t('erp.buy.due'), value: order.due ?? order.arrivedAt }, { key: 'contact', label: t('erp.receive.contact'), value: read.data.value ? `${read.data.value.contact}, ${read.data.value.city}` : '' }, { key: 'by', label: t('erp.buy.orderedBy'), value: order.by }]">
      <template #value-due><DueDate :order="order" /></template>
    </DescriptionList>
    <PurchaseFacts v-if="read.data.value?.order.id === order.id" :purchase="read.data.value" />
    <Skeleton v-else :lines="6" />
    <section><h3>{{ t('erp.history.title') }}</h3><RecordHistory :id="order.id" /></section>
  </div>
</template>

<style scoped>
.look { display: grid; gap: var(--ui-space-6); }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
</style>
