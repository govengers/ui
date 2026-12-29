<script setup lang="ts">
// One order: where it stands, what was ordered and what it comes to, who it goes to, and the one step
// that comes next. Built like the DetailPage recipe: cancelling is rare, so it is in the menu. What the start
// page of the look goes by goes on here: the picture of the place, or letters one reads from a step away.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { ApiError } from '@/api/runtime'
import { useLive } from '@/api/vue'
import { live } from '@/fake/api'
import Avatar from '../../../../ui/Avatar/Avatar.vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Card from '../../../../ui/Card/Card.vue'
import DescriptionList from '../../../../ui/DescriptionList/DescriptionList.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import RecordNav from '../../../../ui/blocks/RecordNav/RecordNav.vue'
import { useSteady } from '../../../../ui/steady'
import { formatCountry, formatCurrency } from '../../../../ui/format'
import { errorText } from '../../../../ui/submit'
import { backTo } from '../../../../ui/way'
import { useSample } from '../sample'
import { useOwn } from '../../../../pages/DetailPage/own'
import CancelOrder from './CancelOrder.vue'
import OrderCustomer from './OrderCustomer.vue'
import OrderLines from './OrderLines.vue'
import OrderSteps from './OrderSteps.vue'
import { useOrderActions } from './orders'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const { look } = useSample()
/** For somebody who packs it: who gets it and how many of what. */
const bench = computed(() => look.value.arrange === 'next')
const { next, remind, cancel } = useOrderActions()

// On the way to the next order the one before stays until the other is there: nothing flashes.
const record = useLive(live['orders.item'], () => ({ id: props.id }))
const order = useOwn(record, () => props.id)
const { error, retry } = record
const missing = computed(() => (error.value instanceof ApiError && error.value.code === 'not_found' ? 'not-found' : error.value !== undefined && order.value === undefined ? 'failed' : undefined))
const back = computed(() => backTo('orders', router.resolve({ name: 'orders.list' }).path, props.id))

/** The next order was asked for and the one before still stands there: it can be read, but nothing is done with it any more. */
const passing = computed(() => order.value !== undefined && order.value.id !== props.id)
const step = computed(() => (order.value && !missing.value ? next(order.value) : undefined))
const cancelling = ref(false)
/** Until it is shipped it can go on, or end. */
const under = computed(() => !missing.value && ['draft', 'open', 'paid'].includes(order.value?.status ?? ''))
const actions = computed((): PageAction[] => (!under.value ? [] : [
  ...(step.value === undefined ? [] : [{ label: step.value.label, icon: step.value.icon, action: step.value.action, primary: true, loading: step.value.busy, disabled: passing.value, run: () => void step.value?.run() }]),
  ...(order.value?.late ? [{ label: t('starter.orders.remind'), icon: 'mail' as const, disabled: passing.value, run: () => void remind(order.value!) }] : []),
  { label: t('starter.order.cancel'), icon: 'x', danger: true, disabled: passing.value || step.value?.busy, action: 'cancelOrder', run: () => { cancelling.value = true } },
]))
/** The town; for whoever packs the parcel all of the address, which stands at the end of the page on a phone. */
const place = computed(() => {
  const { street, postalCode, city, country } = order.value!.goesTo
  return [...(bench.value && order.value!.status === 'paid' ? [street, `${postalCode} ${city}`.trim()] : [city]), formatCountry(country, locale.value)].filter(Boolean).join(', ')
})
// "Mark as shipped" stands where "Mark as paid" stood: a second press is not meant for it.
const steady = useSteady(() => step.value?.label)
</script>

<template>
  <Page data-page="orders.detail" :data-bench="bench || undefined">
    <PageHeader :title="!missing && order ? t('starter.order.title', { number: order.number }) : t('starter.orders.number')" :loading="!order && !missing" :back="back" :back-label="t('starter.orders.title')" :actions="actions" v-bind="steady">
      <template #nav><RecordNav of="orders" :id="id" :target="live.orders" :to="other => ({ name: 'orders.detail', params: { id: other } })" /></template>
      <template v-if="order && !missing" #subtitle><span class="who"><Avatar v-if="look.pictures" kind="company" photo size="lg" :name="order.customerName" :src="order.customerPicture ?? undefined" aria-hidden="true" /><span class="whom"><span><i18n-t keypath="starter.order.of" scope="global"><template #amount>{{ formatCurrency(order.total + order.vat, locale, order.currency) }}</template><template #name><RouterLink class="customer" :to="{ name: 'customers.detail', params: { id: order.customerId } }">{{ order.customerName }}</RouterLink></template></i18n-t></span><span v-if="bench || look.pictures" class="town">{{ place }}</span></span></span></template>
    </PageHeader>

    <EmptyState v-if="missing" :kind="missing" :title="missing === 'not-found' ? t('starter.order.notFound') : undefined" :description="missing === 'not-found' ? t('starter.order.notFoundHint') : errorText(error, t)">
      <template #action><Button v-if="missing === 'failed'" @click="retry">{{ t('ui.retry') }}</Button><Button v-else :to="back">{{ t('starter.order.back') }}</Button></template>
    </EmptyState>
    <template v-else>
      <Banner v-if="order?.held && under" variant="warning" live="off"><i18n-t keypath="starter.order.held" scope="global"><template #name><RouterLink :to="{ name: 'customers.detail', params: { id: order.customerId } }">{{ order.customerName }}</RouterLink></template></i18n-t></Banner>
      <Card :aria-label="t('starter.order.progress')" as="section" class="progress">
        <OrderSteps v-if="order" :order="order" />
        <Skeleton v-else :lines="2" />
      </Card>
      <div class="columns" data-panes>
        <Card :title="t('starter.order.lines')" as="section" :flush="order !== undefined">
          <OrderLines v-if="order" class="lines" :order="order" :bench="bench" />
          <Skeleton v-else shape="row" lead="none" :lines="1" :count="4" />
        </Card>
        <Card :title="t('starter.order.customer')" as="section">
          <OrderCustomer v-if="order" :key="order.customerId" :order="order" />
          <DescriptionList v-else :items="['contact', 'phone', 'email', 'address'].map(key => ({ key, label: t(`starter.order.${key}`) }))" :columns="1" loading />
        </Card>
      </div>
    </template>

    <CancelOrder v-if="order" v-model="cancelling" :order="order" :act="reason => cancel(order!, reason)" />
  </Page>
</template>

<style scoped>
.who { display: inline-flex; align-items: center; gap: var(--ui-space-3); }
.whom { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); }
[data-bench] { --ui-subtitle-text: var(--ui-text-xl); --ui-subtitle-weight: var(--ui-weight-semibold); --ui-subtitle-leading: var(--ui-leading-tight); }
[data-bench] .customer { color: var(--ui-ink); }
[data-bench] .town { font-size: var(--ui-text-md); font-weight: var(--ui-weight-normal); }
/* The bars of the steps are a line already: in a look where a Card is a section under a rule, that one would stand right above them. */
.progress { --ui-card-rule: transparent; --ui-card-lead: 0px; }
.columns { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-grid-gap); align-items: start; }
@media (min-width: 64rem) { .columns { grid-template-columns: minmax(0, 1fr) minmax(17rem, 21rem); } }
/* A flush Card leaves the room under the sum to what is in it. */
.lines { padding-block-end: calc(var(--ui-card-p) - var(--ui-space-2)); }
/* Where a Card carries its title in a margin, all of them stand in one. */
@container style(--ui-card-title: beside) { .columns { grid-template-columns: minmax(0, 1fr); gap: inherit; } }
</style>
