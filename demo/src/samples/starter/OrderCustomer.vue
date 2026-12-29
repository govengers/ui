<script setup lang="ts">
// Who an order goes to, read from the customer's own record: the person to call, and the address to copy.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import { live } from '@/fake/api'
import Avatar from '../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../ui/DescriptionList/DescriptionList.vue'
import { formatCountry } from '../../../../ui/format'
import { errorText } from '../../../../ui/submit'

/** One component per customer (`:key`): the address of the one before never stands beside the order of the next. */
const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const { data: customer, error, retry } = useLive(live['customers.item'], () => ({ id: props.id }))

const facts = computed((): Description[] => {
  const { name, contact, phone, email, street, postalCode, city, country, note, status, reason } = customer.value ?? {}
  const address = customer.value && [street, `${postalCode} ${city}`, formatCountry(country!, locale.value)].filter(Boolean).join('\n')
  return [
    { key: 'contact', label: t('starter.order.contact'), value: contact },
    { key: 'phone', label: t('starter.order.phone'), value: phone, empty: t('starter.order.noPhone'), href: phone && `tel:${phone.replace(/[^+\d]/g, '')}`, copy: Boolean(phone) },
    { key: 'email', label: t('starter.order.email'), value: email, href: `mailto:${email}`, copy: true },
    { key: 'address', label: t('starter.order.address'), value: address, copy: `${name}\n${address}` },
    ...(status !== 'active' && reason ? [{ key: 'reason', label: t(`starter.order.why.${status}`), value: reason }] : []),
    ...(note ? [{ key: 'note', label: t('starter.order.note'), value: note }] : []),
  ]
})
</script>

<template>
  <p v-if="error && !customer" class="failed" role="alert">{{ errorText(error, t) }} <Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></p>
  <DescriptionList v-else :items="facts" :columns="1" :loading="!customer">
    <template #value-contact><span class="contact"><Avatar :name="customer!.contact" :src="customer!.contactPicture ?? undefined" size="sm" aria-hidden="true" />{{ customer!.contact }}</span></template>
  </DescriptionList>
</template>

<style scoped>
.contact { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.failed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); }
</style>
