<script setup lang="ts">
// An order somebody was led to that waits for no yes: it has been decided, or there is none of that number.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { errorText } from '../../../../../ui/submit'
import { live } from '../world'

const props = defineProps<{ id: string }>()
const { t } = useI18n()
const read = useLive(live.purchase, () => ({ id: props.id }))
const missing = computed(() => read.error.value !== undefined && 'code' in read.error.value && read.error.value.code === 'not_found')
</script>

<template>
  <EmptyState v-if="missing" kind="not-found" :title="t('erp.buy.gone', { order: id })" :description="t('erp.shortages.goneText')"><template #action><slot /></template></EmptyState>
  <EmptyState v-else-if="read.error.value" kind="failed" :description="errorText(read.error.value, t)"><template #action><Button @click="read.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
  <Skeleton v-else-if="read.data.value?.order.id !== id" :lines="3" />
  <EmptyState v-else kind="not-found" :title="t('erp.buy.decided', { order: id })"><template #action><slot /><Button variant="ghost" :to="`/purchasing/${id}`">{{ t('erp.receive.openOrder', { order: id }) }}</Button></template></EmptyState>
</template>
