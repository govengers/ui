<script setup lang="ts">
// One order: what was ordered and what it comes to, who it goes to, where it stands, and the one
// step that comes next.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { ApiError } from '@/api/runtime'
import { useLive } from '@/api/vue'
import { live } from '@/fake/api'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Card from '../../../../ui/Card/Card.vue'
import Dialog from '../../../../ui/Dialog/Dialog.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Field from '../../../../ui/Field/Field.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import Textarea from '../../../../ui/Textarea/Textarea.vue'
import { formatDate } from '../../../../ui/format'
import { errorText, useSubmit } from '../../../../ui/submit'
import OrderCustomer from './OrderCustomer.vue'
import OrderLines from './OrderLines.vue'
import OrderProgress from './OrderProgress.vue'
import { listAddress, useOrderActions } from './orders'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const { confirm, pay, ship, cancel } = useOrderActions('throw')

const order = useLive(live['orders.item'], () => ({ id: props.id }))
const notFound = computed(() => order.error.value instanceof ApiError && order.error.value.code === 'not_found')

// The one step that comes next.
const next = computed(() => {
  const record = order.data.value
  if (record?.status === 'draft') return { action: 'confirmOrder', label: t('starter.order.confirm'), run: () => confirm(record) }
  if (record?.status === 'open') return { action: 'payOrders', label: t('starter.orders.pay'), run: () => pay([record.id]) }
  if (record?.status === 'paid') return { action: 'shipOrders', label: t('starter.orders.ship'), run: () => ship([record.id]) }
  return undefined
})
const { submit: goOn, busy, error: refusal, clear: forgetRefusal } = useSubmit(() => next.value!.run())

const cancelling = ref(false)
const reason = ref('')
const { form, busy: cancelRuns, error: cancelError, errors, clear } = useSubmit(async () => {
  await cancel(order.data.value!, reason.value.trim())
  cancelling.value = false
})
function askCancel(): void {
  reason.value = ''
  clear()
  forgetRefusal()
  cancelling.value = true
}
</script>

<template>
  <Page data-page="orders.detail">
    <PageHeader :title="order.data.value ? t('starter.order.title', { number: order.data.value.number }) : t('starter.orders.number')" :loading="!order.data.value && !order.error.value"
      :back="listAddress" :back-label="t('starter.order.back')">
      <template v-if="order.data.value" #subtitle>
        <span class="who"><RouterLink :to="{ name: 'customers.detail', params: { id: order.data.value.customerId } }">{{ order.data.value.customerName }}</RouterLink><span>{{ t('starter.order.placed', { date: formatDate(order.data.value.createdAt, locale) }) }}</span></span>
      </template>
      <template v-if="order.data.value" #actions>
        <Button v-if="order.data.value.status !== 'shipped' && order.data.value.status !== 'cancelled'" variant="ghost" @click="askCancel">{{ t('starter.order.cancel') }}</Button>
        <Button v-if="next" variant="primary" :data-action="next.action" :loading="busy" @click="goOn">{{ next.label }}</Button>
      </template>
    </PageHeader>

    <EmptyState v-if="notFound" icon="package" :title="t('starter.order.notFound')" :description="t('starter.order.notFoundHint')">
      <template #action><Button :to="listAddress">{{ t('starter.order.back') }}</Button></template>
    </EmptyState>
    <Banner v-else-if="order.error.value" variant="danger">{{ errorText(order.error.value, t) }}<template #action><Button size="sm" @click="order.retry()">{{ t('ui.retry') }}</Button></template></Banner>
    <Banner v-if="refusal" variant="danger">{{ refusal }}</Banner>
    <div v-if="!order.error.value" class="columns">
      <section class="lines">
        <h2>{{ t('starter.order.lines') }}</h2>
        <OrderLines v-if="order.data.value" :order="order.data.value" />
        <Skeleton v-else :lines="6" />
      </section>

      <div class="side">
        <Card :title="t('starter.order.progress')" as="section">
          <OrderProgress v-if="order.data.value" :order="order.data.value" />
          <Skeleton v-else :lines="4" />
        </Card>
        <Card :title="t('starter.order.customer')" as="section">
          <OrderCustomer v-if="order.data.value" :id="order.data.value.customerId" />
          <Skeleton v-else :lines="4" />
        </Card>
      </div>
    </div>

    <Dialog v-if="order.data.value" v-model="cancelling" size="sm" variant="danger" :title="t('starter.order.cancelTitle', { number: order.data.value.number })" :description="t('starter.order.cancelText', { name: order.data.value.customerName })" :busy="cancelRuns">
      <form id="order-cancel" class="form" v-bind="form">
        <Banner v-if="cancelError" variant="danger">{{ cancelError }}</Banner>
        <Field :label="t('starter.order.reason')" :error="errors['reason'] && t('starter.order.reasonRequired')" required><Textarea v-model="reason" name="reason" :rows="3" /></Field>
      </form>
      <template #actions>
        <Button :disabled="cancelRuns" @click="cancelling = false">{{ t('starter.order.keep') }}</Button>
        <Button type="submit" form="order-cancel" variant="danger" data-action="cancelOrder" :loading="cancelRuns">{{ t('starter.order.cancel') }}</Button>
      </template>
    </Dialog>
  </Page>
</template>

<style scoped>
.columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(16rem, 22rem); gap: var(--ui-space-8); align-items: start; }
.form { display: grid; gap: var(--ui-space-4); }
.side { display: grid; gap: var(--ui-space-4); }
.who { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-3); }
h2 { margin-bottom: var(--ui-space-3); font-size: var(--ui-text-lg); }
@media (max-width: 64rem) { .columns { grid-template-columns: minmax(0, 1fr); } }
</style>
