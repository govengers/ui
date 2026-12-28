<script setup lang="ts">
// OrderPreview: an order beside its list: whose it is, its days in one line, and what was ordered. The rows
// of the list come without their lines; those follow with the read of the order.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { Order } from '@/fake/api'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import { formatDate } from '../../../../ui/format'
import OrderLines from './OrderLines.vue'

const props = defineProps<{ order: Order }>()
const { t, locale } = useI18n()
/** Until when it has to be paid matters until it is. */
const days = computed(() => {
  const { createdAt, dueAt, paidAt, shippedAt, cancelledAt } = props.order
  return Object.entries({ createdAt, dueAt: paidAt === null && cancelledAt === null ? dueAt : null, paidAt, shippedAt, cancelledAt }).filter((entry): entry is [string, string] => entry[1] !== null)
})
</script>

<template>
  <div class="preview">
    <p><RouterLink class="customer" :to="{ name: 'customers.detail', params: { id: order.customerId } }">{{ order.customerName }}</RouterLink></p>
    <dl class="days"><div v-for="[key, at] in days" :key="key"><dt>{{ t(`starter.orders.${key}`) }}</dt><dd>{{ formatDate(at, locale) }}</dd></div></dl>
    <p v-if="order.reason">{{ order.reason }}</p>
    <OrderLines v-if="order.lines" :order="order" />
    <Skeleton v-else :lines="8" />
  </div>
</template>

<style scoped>
/* The lines stand as those of a Table in a Card do: their text on the edge of the title, whatever the look sets a table in. */
.preview { --ui-table-inset: var(--ui-table-bleed); --ui-table-out: var(--ui-table-bleed); display: grid; gap: var(--ui-space-4); font-size: var(--ui-text-sm); }
.preview > p { margin: 0; }
.days { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-8); margin: 0; }
.days dt { color: var(--ui-muted); }
.days dd { margin: 0; font-family: var(--ui-font-figures); font-size: var(--ui-table-figure-size); }
/* A finger gets a whole target; the line stays as high as it is. */
@media (pointer: coarse) {
  .customer { position: relative; display: inline-block; }
  .customer::after { content: ""; position: absolute; inset: calc((1lh - var(--ui-touch-min)) / 2) 0; }
}
</style>
