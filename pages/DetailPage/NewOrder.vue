<script setup lang="ts">
// NewOrder: the whole price list with a number at each article, beginning with what this customer ordered last
// time. Opened from a list of orders, it asks whose order it is first. It makes a draft; the page of the order
// takes it from there.
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { prepareCall } from '@/api/runtime'
import { useLive, useLiveConnection } from '@/api/vue'
// In a project: import { calls, live, type Customer, type Order, type OrdersFilter } from '@/api/api'
import { calls, live, type Customer, type Order, type OrdersFilter } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Combobox from '../../ui/Combobox/Combobox.vue'
import Field from '../../ui/Field/Field.vue'
import NumberField from '../../ui/NumberField/NumberField.vue'
import type { OptionSearch } from '../../ui/OptionList/options'
import Sheet from '../../ui/Sheet/Sheet.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { toast } from '../../ui/Toast/toast'
import { formatCurrency, formatDate } from '../../ui/format'
import { errorText, useSubmit } from '../../ui/submit'

/** Without a `customer` it asks for one. */
const props = defineProps<{ customer?: Pick<Customer, 'id' | 'name'> | undefined }>()
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ /** Once the Sheet is gone. */ created: [order: Order] }>()
const { t, locale } = useI18n({ useScope: 'global' })
const connection = useLiveConnection()
const articles = useLive(live.articles)
const money = (value: number) => formatCurrency(value, locale.value, 'EUR')

const picked = ref<string | null>(null)
const customerId = computed(() => props.customer?.id ?? picked.value ?? '')
/** Whoever gets nothing at the moment is found all the same, with the reason: not to find them would be a riddle. */
const customers: OptionSearch = async (text, signal) => {
  const { items, total } = await connection.value.query(live.customers, { filter: text === '' ? {} : { search: text }, sort: ['name'], limit: 20 }, { signal })
  return { options: items.map(({ id, name, city, status }) => ({ value: id, label: name, hint: city, ...(status !== 'active' && { disabled: true, note: t(`customers.detail.status.${status}`) }) })), total }
}

// What they ordered last is read before it is asked for: the Sheet opens with it. A cancelled one is no model.
interface Last { of: string; state: 'reading' | 'read' | 'failed'; order?: Order | undefined }
const last = shallowRef<Last>({ of: '', state: 'read' })
async function read(): Promise<void> {
  const of = customerId.value
  const mine: Last = last.value = { of, state: of ? 'reading' : 'read', ...(last.value.of === of && { order: last.value.order }) }
  if (!of) return
  const filter: OrdersFilter = { where: { and: [{ field: 'customerId', op: 'eq', value: of }, { field: 'status', op: 'ne', value: 'cancelled' }] } }
  let now: Last
  try {
    const [newest] = (await connection.value.query(live.orders, { filter, sort: ['-createdAt'], limit: 1 })).items
    // A list leaves out the lines of an order.
    now = { of, state: 'read', order: newest && await connection.value.query(live['orders.item'], { id: newest.id }) }
  } catch {
    // The one that was there already is as good a beginning as before, only perhaps not the last one any more.
    now = { of, state: 'failed', order: mine.order }
  }
  // Whoever writes already goes on with what stands there.
  if (last.value === mine) last.value = mine.order && typed.size > 0 ? { ...mine, state: now.state } : now
}
watch(customerId, read, { immediate: true })

const quantities = reactive<Record<string, number | null>>({})
/** The articles somebody gave a number here, and who was picked then: it stays, whoever is picked after it. The others say what this customer had. */
const typed = reactive(new Map<string, string>())
function fill(): void {
  // Taken out for another customer says nothing about this one.
  for (const [article, of] of typed) if (of !== customerId.value && !quantities[article]) typed.delete(article)
  for (const article of Object.keys(quantities)) if (!typed.has(article)) delete quantities[article]
  for (const { article, quantity } of last.value.order?.lines ?? []) if (!typed.has(article)) quantities[article] = quantity
}
watch(last, fill)
/** Those that were given while another customer was picked: they stay, but not without a word. */
const kept = computed(() => (customerId.value === '' ? [] : [...typed].filter(([article, of]) => of !== '' && of !== customerId.value && (quantities[article] ?? 0) > 0).map(([article]) => article)))
function takeOut(): void {
  for (const article of kept.value) typed.delete(article)
  fill()
}
let made: Order | undefined
watch(open, (now) => {
  if (!now) return
  made = undefined
  picked.value = null
  typed.clear()
  clear()
  fill()
  void read()
})
function set(article: string, quantity: number | null): void {
  typed.set(article, customerId.value)
  quantities[article] = quantity
}
/** Nothing is filled in, or moved, under the hand of somebody who writes already. */
const ready = computed(() => articles.data.value !== undefined && (last.value.state !== 'reading' || last.value.order !== undefined))
/** What they had last time stands first: most of the time there is nothing to look for under it. */
const priced = computed(() => {
  const before = new Set((last.value.order?.lines ?? []).map(({ article }) => article))
  const all = articles.data.value ?? []
  return [...all.filter(({ article }) => before.has(article)), ...all.filter(({ article }) => !before.has(article))]
})
const description = computed(() => {
  const { order } = last.value
  if (order) return t('customers.detail.order.text', { number: order.number, date: formatDate(order.createdAt, locale.value) })
  return customerId.value === '' ? t('customers.detail.order.whose') : ready.value && last.value.state === 'read' ? t('customers.detail.order.first') : undefined
})

const lines = computed(() => Object.entries(quantities).filter(([, quantity]) => (quantity ?? 0) > 0).map(([article, quantity]) => ({ article, quantity: quantity! })))
const total = computed(() => lines.value.reduce((sum, { article, quantity }) => sum + quantity * Math.round((articles.data.value?.find(each => each.article === article)?.price ?? 0) * 100), 0) / 100)
const pieces = computed(() => lines.value.reduce((sum, { quantity }) => sum + quantity, 0))
const { form, busy, error, errors, clear } = useSubmit(async (signal, once) => {
  if (lines.value.length === 0) throw Object.assign(new Error(t('customers.detail.order.nothing')), { status: 422 })
  // Pressed again after no answer it is the same order, not a second one.
  const { body, idempotencyKey } = once({ customerId: customerId.value, lines: lines.value }, order => prepareCall(calls.createOrder, order))
  try {
    made = await connection.value.call(calls.createOrder, {}, body, { idempotencyKey })
  } catch (failure) {
    // Whoever has left the page meanwhile does not see the Sheet that says it.
    if (signal.aborted) toast({ message: t('customers.detail.order.lost'), detail: errorText(failure, t), variant: 'danger' })
    throw failure
  }
  if (signal.aborted) toast({ message: t('customers.detail.order.created', { number: made.number }), variant: 'success' })
  open.value = false
})
</script>

<template>
  <Sheet v-model="open" :title="customer ? t('customers.detail.order.title', { name: customer.name }) : t('customers.detail.order.new')" :description="description" :form="form" :busy="busy" :error="error" @close="made && emit('created', made)">
    <Field v-if="!customer" :label="t('customers.detail.title')" :error="errors['customerId']" required class="whose"><Combobox v-model="picked" name="customerId" :search="customers" :placeholder="t('customers.detail.order.find')" /></Field>
    <p v-if="kept.length > 0" class="failed" role="status">{{ t('customers.detail.order.kept', { n: kept.length }, kept.length) }} <Button size="sm" @click="takeOut">{{ t('customers.detail.order.takeOut') }}</Button></p>
    <p v-if="last.state === 'failed'" class="failed" role="status">{{ t(last.order ? 'customers.detail.order.newerFailed' : 'customers.detail.order.lastFailed') }} <Button size="sm" @click="read">{{ t('ui.retry') }}</Button></p>
    <!-- Without the prices there is no order: neither its articles nor what it comes to. -->
    <p v-if="articles.error.value && !articles.data.value" class="failed" role="alert">{{ errorText(articles.error.value, t) }} <Button size="sm" @click="articles.retry">{{ t('ui.retry') }}</Button></p>
    <Skeleton v-else :loading="!ready" shape="row" lead="none" :lines="1" :count="8">
      <ul class="articles">
        <li v-for="{ article, name, price } in priced" :key="article" :data-chosen="(quantities[article] ?? 0) > 0 || undefined">
          <p>{{ name }}<small>{{ (quantities[article] ?? 0) > 1 ? `${quantities[article]} × ${money(price)} = ${money((quantities[article]! * Math.round(price * 100)) / 100)}` : money(price) }}</small></p>
          <Field :label="name" hide-label><NumberField :model-value="quantities[article] ?? null" :name="article" :min="0" :max="999" placeholder="0" size="sm" @update:model-value="value => set(article, value)" /></Field>
        </li>
      </ul>
    </Skeleton>
    <template #actions="{ close }">
      <p v-if="ready" class="total">{{ t('customers.detail.order.total', { n: lines.length, pieces }, lines.length) }}<output>{{ money(total) }}</output></p>
      <Button :disabled="busy" @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="createOrder" :disabled="!ready" :loading="busy">{{ t('customers.detail.order.create') }}</Button>
    </template>
  </Sheet>
</template>

<style scoped>
.whose { margin-block-end: var(--ui-space-4); }
.articles { margin: 0; padding: 0; list-style: none; }
.articles > li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-2); }
.articles > li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.articles p { min-width: 0; }
/* All of them in one column, also beside a name of two lines. */
.articles > li > :last-child { flex: none; }
.articles small { display: block; color: var(--ui-muted); font-family: var(--ui-font-figures); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.articles > li[data-chosen] > p { font-weight: var(--ui-weight-medium); }
.total { display: grid; margin-inline-end: auto; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.total > output { color: var(--ui-ink); font-family: var(--ui-font-figures); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; }
.failed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); margin-block-end: var(--ui-space-4); }
</style>
