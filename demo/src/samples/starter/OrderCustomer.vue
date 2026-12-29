<script setup lang="ts">
// Who an order goes to, read from the customer's own record: the person to call, and the address to copy. Once it is
// shipped it says where to: they may have moved since.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import { live, type Order } from '@/fake/api'
import Avatar from '../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../ui/DescriptionList/DescriptionList.vue'
import { formatCountry, phoneHref } from '../../../../ui/format'
import { errorText } from '../../../../ui/submit'

/** One component per customer (`:key`): the address of the one before never stands beside the order of the next. */
const props = defineProps<{ order: Pick<Order, 'customerId' | 'shippedTo'> }>()
const { t, locale } = useI18n()
const { data: customer, error, retry } = useLive(live['customers.item'], () => ({ id: props.order.customerId }))

const facts = computed((): Description[] => {
  const { name, contact, phone, email, note, status, reason } = customer.value ?? {}
  const at = props.order.shippedTo ?? customer.value
  const address = at && [at.street, `${at.postalCode} ${at.city}`, formatCountry(at.country, locale.value)].filter(Boolean).join('\n')
  const where: Description = { key: 'address', label: t(props.order.shippedTo ? 'starter.order.shippedTo' : 'starter.order.address'), value: address, copy: [name, address].filter(Boolean).join('\n') }
  // Where it went is known without the customer.
  if (!customer.value && error.value) return [where]
  return [
    { key: 'contact', label: t('starter.order.contact'), value: contact },
    { key: 'phone', label: t('starter.order.phone'), value: phone, empty: t('starter.order.noPhone'), href: phone && phoneHref(phone), copy: Boolean(phone) },
    { key: 'email', label: t('starter.order.email'), value: email, href: `mailto:${email}`, copy: true },
    where,
    ...(status !== 'active' && reason ? [{ key: 'reason', label: t(`starter.order.why.${status}`), value: reason }] : []),
    ...(note ? [{ key: 'note', label: t('starter.order.note'), value: note }] : []),
  ]
})
</script>

<template>
  <p v-if="error && !customer" class="failed" role="alert">{{ errorText(error, t) }} <Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></p>
  <DescriptionList v-if="customer || !error || order.shippedTo" :items="facts" :columns="1" :loading="!customer && !error">
    <template #value-contact><span class="contact"><Avatar :name="customer!.contact" :src="customer!.contactPicture ?? undefined" size="sm" aria-hidden="true" />{{ customer!.contact }}</span></template>
  </DescriptionList>
</template>

<style scoped>
.contact { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.failed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); &:not(:last-child) { margin-block-end: var(--ui-space-4); } }
</style>
