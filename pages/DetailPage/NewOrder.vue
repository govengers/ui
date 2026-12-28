<script setup lang="ts">
// NewOrder: the whole price list with a number at each article, beginning with what was ordered last time. It
// makes a draft; the page of the order takes it from there.
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveConnection, useLiveList } from '@/api/vue'
// In a project: import { calls, live, type Customer, type Order, type OrdersFilter } from '@/api/api'
import { calls, live, type Customer, type Order, type OrdersFilter } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Field from '../../ui/Field/Field.vue'
import NumberField from '../../ui/NumberField/NumberField.vue'
import Sheet from '../../ui/Sheet/Sheet.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { formatCurrency } from '../../ui/format'
import { useSubmit } from '../../ui/submit'

const props = defineProps<{ customer: Pick<Customer, 'id' | 'name'> }>()
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ /** Once the Sheet is gone. */ created: [order: Order] }>()
const { t, locale } = useI18n({ useScope: 'global' })
const connection = useLiveConnection()
const articles = useLive(live.articles)
const money = (value: number) => formatCurrency(value, locale.value, 'EUR')

// What was ordered last is read before it is asked for: the Sheet opens with it.
const filterOf = (id: string): OrdersFilter => ({ where: { field: 'customerId', op: 'eq', value: id } })
const newest = useLiveList(live.orders, { filter: filterOf(props.customer.id), sort: ['-createdAt'], limit: 1, mode: 'cursor' })
watch(() => props.customer.id, id => { newest.filter.value = filterOf(id) })
const last = shallowRef<Order>()
// A list leaves out the lines of an order.
watch(() => newest.items.value[0]?.id, async id => {
  last.value = undefined
  const order = id === undefined ? undefined : await connection.value.query(live['orders.item'], { id }).catch(() => undefined)
  if (id === newest.items.value[0]?.id) last.value = order
}, { immediate: true })

const quantities = reactive<Record<string, number | null>>({})
const again = ref(false)
let made: Order | undefined
watch(open, (now) => {
  if (!now) return
  made = undefined
  clear()
  for (const article of Object.keys(quantities)) delete quantities[article]
  for (const { article, quantity } of last.value?.lines ?? []) quantities[article] = quantity
  again.value = last.value !== undefined
})

const lines = computed(() => Object.entries(quantities).filter(([, quantity]) => (quantity ?? 0) > 0).map(([article, quantity]) => ({ article, quantity: quantity! })))
const total = computed(() => lines.value.reduce((sum, { article, quantity }) => sum + quantity * Math.round((articles.data.value?.find(each => each.article === article)?.price ?? 0) * 100), 0) / 100)
const { form, busy, error, clear } = useSubmit(async () => {
  if (lines.value.length === 0) throw Object.assign(new Error(t('customers.detail.order.nothing')), { status: 422 })
  made = await connection.value.call(calls.createOrder, {}, { customerId: props.customer.id, lines: lines.value })
  open.value = false
})
</script>

<template>
  <Sheet v-model="open" :title="t('customers.detail.order.title', { name: customer.name })" :description="t(again ? 'customers.detail.order.text' : 'customers.detail.order.first')" :form="form" :busy="busy" :error="error" @close="made && emit('created', made)">
    <Skeleton :loading="!articles.data.value" shape="row" lead="none" :lines="1" :count="8">
      <ul class="articles">
        <li v-for="{ article, name, price } in articles.data.value" :key="article" :data-chosen="(quantities[article] ?? 0) > 0 || undefined">
          <p>{{ name }}<small>{{ money(price) }}</small></p>
          <Field :label="name" hide-label><NumberField :model-value="quantities[article] ?? null" :name="article" :min="0" :max="999" placeholder="0" size="sm" @update:model-value="value => { quantities[article] = value }" /></Field>
        </li>
      </ul>
    </Skeleton>
    <template #actions="{ close }">
      <p class="total">{{ t('customers.detail.order.total') }}<strong>{{ money(total) }}</strong></p>
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="createOrder" :loading="busy">{{ t('customers.detail.order.create') }}</Button>
    </template>
  </Sheet>
</template>

<style scoped>
.articles { margin: 0; padding: 0; list-style: none; }
.articles > li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-2); }
.articles > li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.articles p { min-width: 0; }
.articles small { display: block; color: var(--ui-muted); font-family: var(--ui-font-figures); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.articles > li[data-chosen] > p { font-weight: var(--ui-weight-medium); }
.total { display: grid; margin-inline-end: auto; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.total > strong { color: var(--ui-ink); font-family: var(--ui-font-figures); font-size: var(--ui-text-lg); font-variant-numeric: tabular-nums; }
</style>
