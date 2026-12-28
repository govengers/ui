<script setup lang="ts">
// Who an order goes to, read from the customer's own record.
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import { live } from '@/fake/api'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import { formatCountry } from '../../../../ui/format'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const customer = useLive(live['customers.item'], () => ({ id: props.id }))
</script>

<template>
  <Skeleton v-if="customer.loading.value" :lines="4" />
  <dl v-else-if="customer.data.value" class="facts">
    <dt>{{ t('starter.order.contact') }}</dt>
    <dd>{{ customer.data.value.contact }}<br><a :href="`mailto:${customer.data.value.email}`">{{ customer.data.value.email }}</a></dd>
    <dt>{{ t('starter.order.address') }}</dt>
    <dd>{{ customer.data.value.street }}<br>{{ customer.data.value.postalCode }} {{ customer.data.value.city }}<br>{{ formatCountry(customer.data.value.country, locale) }}</dd>
    <template v-if="customer.data.value.note"><dt>{{ t('starter.order.note') }}</dt><dd>{{ customer.data.value.note }}</dd></template>
  </dl>
</template>

<style scoped>
.facts { margin: 0; font-size: var(--ui-text-sm); }
.facts dt { color: var(--ui-muted); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.facts dd + dt { margin-block-start: var(--ui-space-3); }
</style>
