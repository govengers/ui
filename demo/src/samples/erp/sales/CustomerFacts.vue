<script setup lang="ts">
// Whom to call about an order, and where it goes.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import { live } from '../world'

const props = defineProps<{ customer: string; /** Their number for this order: what they name on the phone. */ reference: string | null; /** Who took the order. */ by: string }>()
const { t } = useI18n()
const customer = useLive(live['customers.item'], () => ({ id: props.customer }))
const facts = computed((): Description[] => {
  const known = customer.data.value
  return [
    { key: 'reference', label: t('erp.order.reference'), value: props.reference, empty: t('erp.order.noReference'), copy: true },
    ...(known === undefined && customer.error.value ? [] : [
      { key: 'contact', label: t('erp.order.contact'), value: known?.contact },
      { key: 'phone', label: t('erp.why.phone'), value: known?.phone, href: known && `tel:${known.phone.replaceAll(' ', '')}` },
      { key: 'deliverTo', label: t('erp.order.deliverTo'), value: known && `${known.deliverTo}, ${known.city}` },
      { key: 'terms', label: t('erp.order.terms'), value: known && t('erp.order.net30', { n: known.terms }) },
    ]),
    { key: 'by', label: t('erp.order.takenBy'), value: props.by },
  ]
})
</script>

<template>
  <DescriptionList :items="facts" :columns="1" beside :loading="customer.loading.value" />
  <p v-if="customer.error.value && !customer.data.value" class="failed">{{ t('erp.why.customerFailed') }} <Button size="sm" @click="customer.retry">{{ t('ui.retry') }}</Button></p>
</template>

<style scoped>
.failed { margin: var(--ui-space-3) 0 0; color: var(--ui-muted); }
</style>
