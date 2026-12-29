<script setup lang="ts">
// Whom to call about an order, and where it goes.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import { live } from '../world'

const props = defineProps<{ customer: string; /** Their number for this order: what they name on the phone. */ reference: string | null; /** Who took the order. */ by: string }>()
const { t } = useI18n()
const customer = useLive(live['customers.item'], () => ({ id: props.customer }))
const facts = computed((): Description[] => {
  const known = customer.data.value
  return [
    { key: 'reference', label: t('erp.order.reference'), value: props.reference, empty: t('erp.order.noReference'), copy: true },
    { key: 'contact', label: t('erp.order.contact'), value: known?.contact },
    { key: 'phone', label: t('erp.why.phone'), value: known?.phone, href: known && `tel:${known.phone.replaceAll(' ', '')}` },
    { key: 'deliverTo', label: t('erp.order.deliverTo'), value: known && `${known.deliverTo}, ${known.city}` },
    { key: 'terms', label: t('erp.order.terms'), value: known && t('erp.order.net30', { n: known.terms }) },
    { key: 'by', label: t('erp.order.takenBy'), value: props.by },
  ]
})
</script>

<template>
  <DescriptionList :items="facts" :columns="1" beside :loading="customer.loading.value" />
</template>
