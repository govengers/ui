<script setup lang="ts">
// DetailPage recipe (D33): one customer, to read up on before a call and to go on from. The name, what they
// owe and what they are worth come first, then their orders and what happened; who they are stands beside
// it. The one next step is a Button, everything rarer is in the menu.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/runtime'
import { useLive, useLiveConnection, useLiveList } from '@/api/vue'
// In a project: import { calls, live, type CustomerStatus, type Order, type UpdateCustomer } from '@/api/api'
import { calls, live, type CustomerStatus, type Order, type UpdateCustomer } from '@/fake/api'
import Avatar from '../../ui/Avatar/Avatar.vue'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import { useConfirm } from '../../ui/Dialog/confirm'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { toast } from '../../ui/Toast/toast'
import { useAgentAction } from '../../ui/agent/registry'
import RecordNav from '../../ui/blocks/RecordNav/RecordNav.vue'
import { formatDate } from '../../ui/format'
import { useShortcuts } from '../../ui/shortcuts'
import { useSteady } from '../../ui/steady'
import { errorText } from '../../ui/submit'
import { useUndo } from '../../ui/undo'
import { backTo } from '../../ui/way'
import { addCustomerNote, deleteCustomer, updateCustomer } from './actions'
import CustomerDetails from './CustomerDetails.vue'
import CustomerFigures from './CustomerFigures.vue'
import CustomerHistory from './CustomerHistory.vue'
import CustomerOrders from './CustomerOrders.vue'
import { messages } from './messages'
import NewOrder from './NewOrder.vue'
import { useOwn, usePassing } from './own'
import StatusDialog from './StatusDialog.vue'

/** The route passes its params as props (`props: true`). `pictures`: their place over the details, for a product whose people know it by sight. */
const props = defineProps<{ id: string; pictures?: boolean }>()
// Global scope merges the folder's messages into the app's, so one t resolves page and ui.* keys.
const { t, locale } = useI18n({ useScope: 'global', messages })
const route = useRoute()
const router = useRouter()
const connection = useLiveConnection()

// On the way to the next customer the one before stays until the other is there: nothing flashes.
const record = useLive(live['customers.item'], () => ({ id: props.id }))
const customer = useOwn(record, () => props.id)
const { error, retry } = record
const users = useLiveList(live.users)
const { data: orders, stale: counting, error: uncounted } = useLive(live.ordersSum, () => ({ filter: { where: { field: 'customerId', op: 'eq' as const, value: props.id } } }))
const missing = computed(() => (error.value === undefined ? undefined : error.value instanceof ApiError && error.value.code === 'not_found' ? 'not-found' : error.value instanceof ApiError && error.value.code === 'forbidden' ? 'no-access' : customer.value === undefined ? 'failed' : undefined))
const back = computed(() => backTo('customers', router.resolve({ name: 'customers.list' }).path, props.id))

/** The picture that did not come: a hole says less than nothing. */
const broken = ref<string>()

// The list's menu says Edit, too: it leads here with `edit`, which is no part of the address of a customer.
const editing = ref(route.query['edit'] !== undefined)
/** It stands there. */
const form = ref(false)
if (editing.value) void router.replace({ query: { ...route.query, edit: undefined } })

// ---- What can be done: it can be taken back, except to delete ----
const { change } = useUndo()
const send = (id: string, body: UpdateCustomer) => connection.value.call(calls.updateCustomer, { id }, body)
/** Why they are on hold or gone is no reason any more once they are active again. */
function become(status: CustomerStatus, reason = '', onFailure: 'toast' | 'throw' = 'toast'): Promise<boolean> {
  const { id, name } = customer.value!
  return change({ text: t(`customers.detail.did.${status}`, { name }), do: () => send(id, { status, reason }), undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }), onFailure })
}
const asking = ref(false)
const asked = ref<'onHold' | 'churned'>('onHold')
function ask(status: 'onHold' | 'churned'): void {
  asked.value = status
  asking.value = true
}

const ordering = ref(false)
function ordered({ id, number }: Order): void {
  toast({ message: t('customers.detail.order.created', { number }), variant: 'success', action: { label: t('customers.detail.order.open'), run: () => void router.push({ name: 'orders.detail', params: { id } }) } })
}

const confirm = useConfirm()
async function remove(): Promise<void> {
  const { id, name } = customer.value!
  // Nobody is told "no orders" because the count did not come, or is that of the customer before or after.
  const n = counting.value || uncounted.value || id !== props.id ? undefined : orders.value?.orders
  // What was begun goes with them: nobody is asked about it.
  const run = async () => { await connection.value.call(calls.deleteCustomer, { id }, undefined); editing.value = false }
  if (!await confirm({ title: t('customers.detail.deleteTitle', { name }), text: n === undefined ? t('customers.detail.deleteAll') : t('customers.detail.deleteText', { n }, n), action: t('customers.detail.delete'), danger: true, call: 'deleteCustomer', run })) return
  toast({ message: t('customers.detail.deleted', { name }), variant: 'success' })
  await router.push(back.value)
}

const { passing, late } = usePassing(() => customer.value?.id, () => props.id)
const actions = computed((): PageAction[] => {
  if (missing.value) return []
  // Until somebody is there the header keeps the place of what can be done with most of them: on a phone that is a row of its own.
  const status = customer.value?.status ?? 'active'
  const disabled = customer.value === undefined || late.value
  // While the details are open, their Save is the one main Button. Not before it is there: on a phone the row of this one goes with it.
  const primary = !form.value
  const next: PageAction = status === 'active'
    ? { label: t('customers.detail.order.new'), icon: 'plus', primary, action: 'createOrder', run: () => { ordering.value = true } }
    : { label: t(`customers.detail.to.${status === 'onHold' ? 'active' : 'again'}`), icon: 'play', primary, action: 'updateCustomer', run: () => void become('active') }
  const all: PageAction[] = [
    next,
    ...(status === 'active' ? [{ label: t('customers.detail.to.onHold'), icon: 'pause' as const, folded: true, run: () => ask('onHold') }] : []),
    ...(status === 'churned' ? [] : [{ label: t('customers.detail.to.churned'), icon: 'archive' as const, folded: true, run: () => ask('churned') }]),
    { label: t('customers.detail.delete'), icon: 'trash', danger: true, action: 'deleteCustomer', run: () => void remove() },
  ]
  return all.map(action => ({ ...action, disabled, run: () => { if (!passing.value) action.run?.() } }))
})
// "New order" stands where "Take off hold" stood: a second press is not meant for it.
const steady = useSteady(() => actions.value[0]?.label)
useShortcuts(() => t('customers.detail.title'), () => (customer.value && !editing.value ? [{ keys: 'e', label: t('customers.detail.details.edit'), run: () => { editing.value = true } }] : []))

// Whoever stands on the screen is meant, also while the next one is on the way.
const seen = computed(() => customer.value?.id ?? props.id)
useAgentAction(updateCustomer, params => send(seen.value, params as UpdateCustomer))
useAgentAction(addCustomerNote, params => connection.value.call(calls.addCustomerNote, { id: seen.value }, { text: String(params['text']) }))
useAgentAction(deleteCustomer, () => remove())
</script>

<template>
  <Page data-page="customers.detail">
    <PageHeader :title="!missing && customer ? customer.name : t('customers.detail.title')" :loading="!customer && !missing" :back="back" :back-label="t('customers.detail.back')" :actions="actions" v-bind="steady">
      <template #nav><RecordNav of="customers" :id="id" :target="live.customers" :to="other => ({ name: 'customers.detail', params: { id: other } })" /></template>
      <template v-if="customer && !missing && customer.status !== 'active'" #status><Badge :variant="customer.status === 'onHold' ? 'warning' : undefined">{{ t(`customers.detail.status.${customer.status}`) }}</Badge></template>
      <template v-if="customer && !missing" #subtitle><span class="since"><Avatar v-if="pictures" class="since__place" kind="company" photo size="lg" :name="customer.name" :src="customer.picture ?? undefined" aria-hidden="true" />{{ t(customer.status === 'active' ? 'customers.detail.sinceActive' : 'customers.detail.since', { date: formatDate(customer.createdAt, locale) }) }}</span></template>
    </PageHeader>

    <EmptyState v-if="missing" :kind="missing" :title="missing === 'not-found' ? t('customers.detail.notFound') : undefined" :description="missing === 'not-found' ? t('customers.detail.notFoundHint') : missing === 'failed' ? errorText(error, t) : undefined">
      <template #action><Button v-if="missing === 'failed'" @click="retry">{{ t('ui.retry') }}</Button><Button v-else :to="back">{{ t('customers.detail.toList') }}</Button></template>
    </EmptyState>
    <template v-else>
      <Banner v-if="customer && customer.status !== 'active' && customer.reason" :variant="customer.status === 'onHold' ? 'warning' : 'info'" live="off">{{ customer.reason }}</Banner>
      <div class="record" data-panes>
        <!-- Before the first order there are none: two zeros would lead the page. -->
        <CustomerFigures v-if="!customer || customer.lastOrderAt" :id="id" :seen="seen" />
        <div class="details">
          <Skeleton v-if="pictures && !customer" shape="rect" class="details__picture" height="auto" />
          <img v-else-if="pictures && customer?.picture && customer.picture !== broken" :key="customer.picture" class="details__picture" :src="customer.picture" alt="" @error="broken = customer.picture">
          <CustomerDetails :id="id" v-model:editing="editing" :customer="customer" @form="stands => { form = stands }" :users="users.items.value" :pictures="pictures" />
        </div>
        <CustomerOrders :id="id" :seen="seen" />
        <CustomerHistory :id="id" :seen="seen" :users="users.items.value" />
      </div>
    </template>

    <template v-if="customer">
      <NewOrder v-model="ordering" :customer="customer" @created="ordered" />
      <StatusDialog v-model="asking" :name="customer.name" :to="asked" :held="customer.status === 'onHold'" :act="reason => become(asked, reason, 'throw')" />
    </template>
  </Page>
</template>

<style scoped>
.record, .details { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-grid-gap); align-items: start; }
/* The large picture stands below the fold there: a small one says at once that it is the right place. */
.since { display: inline-flex; align-items: center; gap: var(--ui-space-3); }
@media (min-width: 64rem) { .since__place { display: none; } }
.details__picture { width: 100%; max-width: 24rem; aspect-ratio: 16 / 10; border-radius: var(--ui-radius-card); object-fit: cover; }
/* On a phone the number to call comes before the picture; from there to two columns the picture stands beside the words, not over half of them. */
@media (max-width: 63.99rem) { .details__picture { order: 1; } }
@media (min-width: 40rem) and (max-width: 63.99rem) { .details:has(> .details__picture) { grid-template-columns: minmax(0, 1fr) 17rem; } }
/* Who they are stands beside the rest, as high as it is: the last row takes what is left. */
@media (min-width: 64rem) {
  .record { grid-template-columns: minmax(0, 1fr) minmax(17rem, 21rem); grid-template-rows: auto auto 1fr; }
  .details { grid-column: 2; grid-row: 1 / 4; }
}
/* A grid that goes on on the next sheet lays its rows over each other there. */
@media print { .record { display: block; } .record > * + * { margin-block-start: var(--ui-grid-gap); } .details { break-inside: avoid; } }
/* With the title of the page in the margin there is less room: the orders keep enough for their columns. */
@container style(--ui-page-head: beside) { @media (min-width: 64rem) { .record { grid-template-columns: minmax(0, 1fr) 19rem; } } }
/* Where a Card carries its title in a margin, all of them stand in one. */
@container style(--ui-card-title: beside) { .record { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; gap: inherit; } .details { grid-area: auto; } }
</style>
