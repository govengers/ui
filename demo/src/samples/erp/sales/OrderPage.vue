<script setup lang="ts">
// One sales order. A draft is written and gets its date; an order that runs says when it ships and why.
// What stands here follows the state of the record, so confirming and Undo need no other page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError } from '@/api/runtime'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import { backTo } from '../../../../../ui/way'
import { live } from '../world'
import OrderSkeleton from './OrderSkeleton.vue'
import RunningOrder from './RunningOrder.vue'

const props = defineProps<{ id: string }>()
const { t } = useI18n()
const order = useLive(live['sales.item'], () => ({ id: props.id }))
/** While the next one is on its way the one before is not it. */
const shown = computed(() => (order.data.value?.id === props.id ? order.data.value : undefined))
const gone = computed(() => order.error.value instanceof ApiError && order.error.value.code === 'not_found')
</script>

<template>
  <RunningOrder v-if="shown && !gone" :key="id" :order="shown" />
  <Page v-else data-page="sales.detail">
    <PageHeader :title="id" :back="backTo('sales', '/sales', id)" :back-label="t('erp.order.title')" :loading="!order.error.value" />
    <EmptyState v-if="gone" kind="not-found" :title="t('erp.order.gone', { order: id })" :description="t('erp.why.goneText')">
      <template #action><Button :to="{ name: 'sales.list' }">{{ t('erp.why.toList') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="order.error.value" kind="failed" :title="t('erp.why.failed')" :description="t('erp.why.failedText')">
      <template #action><Button @click="order.retry">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <OrderSkeleton v-else />
  </Page>
</template>
