<script setup lang="ts">
// Who an order goes to, read from the customer's own record: the person to call, and the address to copy.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import { live } from '@/fake/api'
import Avatar from '../../../../ui/Avatar/Avatar.vue'
import DescriptionList, { type Description } from '../../../../ui/DescriptionList/DescriptionList.vue'
import { formatCountry } from '../../../../ui/format'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const { data: customer } = useLive(live['customers.item'], () => ({ id: props.id }))

const facts = computed((): Description[] => {
  const { name, contact, phone, email, street, postalCode, city, country, note } = customer.value ?? {}
  const address = customer.value && [street, `${postalCode} ${city}`, formatCountry(country!, locale.value)].filter(Boolean).join('\n')
  return [
    { key: 'contact', label: t('starter.order.contact'), value: contact },
    { key: 'phone', label: t('starter.order.phone'), value: phone, empty: t('starter.order.noPhone'), href: phone && `tel:${phone.replace(/[^+\d]/g, '')}`, copy: Boolean(phone) },
    { key: 'email', label: t('starter.order.email'), value: email, href: `mailto:${email}`, copy: true },
    { key: 'address', label: t('starter.order.address'), value: address, copy: `${name}\n${address}` },
    ...(note ? [{ key: 'note', label: t('starter.order.note'), value: note }] : []),
  ]
})
</script>

<template>
  <DescriptionList :items="facts" :columns="1" :loading="!customer">
    <template #value-contact><span class="contact"><Avatar :name="customer!.contact" :src="customer!.contactPicture ?? undefined" size="sm" aria-hidden="true" />{{ customer!.contact }}</span></template>
  </DescriptionList>
</template>

<style scoped>
.contact { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
</style>
