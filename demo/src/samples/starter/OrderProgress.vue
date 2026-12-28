<script setup lang="ts">
// The way of an order, step by step with the day of each; a late payment stands at its step.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Order } from '@/fake/api'
import Icon from '../../../../ui/Icon/Icon.vue'
import { formatDate } from '../../../../ui/format'
import { daysLate } from './orders'

const props = defineProps<{ order: Order }>()
const { t, locale } = useI18n()
const day = (at: string | null): string | undefined => (at === null ? undefined : formatDate(at, locale.value))

interface Step { key: string; label: string; date?: string | undefined; state: 'done' | 'current' | 'ahead' | 'stopped'; late?: string | undefined }
const list = computed<Step[]>(() => {
  const { status, createdAt, dueAt, paidAt, shippedAt, cancelledAt } = props.order
  const late = daysLate(props.order)
  const stopped = status === 'cancelled'
  const all: Step[] = [
    { key: 'placed', label: t('starter.order.steps.placed'), date: day(createdAt), state: 'done' },
    { key: 'confirmed', label: t(dueAt === null ? 'starter.order.steps.toConfirm' : 'starter.order.steps.confirmed'), state: dueAt === null ? 'current' : 'done' },
    paidAt === null
      ? { key: 'paid', label: t('starter.order.steps.due'), date: day(dueAt), state: status === 'open' ? 'current' : 'ahead', late: late > 0 ? t('starter.orders.daysLate', { n: late }, late) : undefined }
      : { key: 'paid', label: t('starter.order.steps.paid'), date: day(paidAt), state: 'done' },
    { key: 'shipped', label: t(shippedAt === null ? 'starter.order.steps.toShip' : 'starter.order.steps.shipped'), date: day(shippedAt), state: shippedAt !== null ? 'done' : status === 'paid' ? 'current' : 'ahead' },
  ]
  return stopped ? [...all.filter((step) => step.state === 'done'), { key: 'cancelled', label: t('starter.order.steps.cancelled'), date: day(cancelledAt), state: 'stopped' }] : all
})
</script>

<template>
  <ol>
    <li v-for="step in list" :key="step.key" :data-state="step.state" :data-late="step.late ? '' : undefined" :aria-current="step.state === 'current' ? 'step' : undefined">
      <span class="mark"><Icon v-if="step.state === 'done'" name="check" size="sm" /><Icon v-else-if="step.state === 'stopped'" name="x" size="sm" /></span>
      <span class="label">{{ step.label }}<span v-if="step.late" class="late">{{ step.late }}</span></span>
      <span class="date">{{ step.date }}</span>
    </li>
  </ol>
  <p v-if="order.reason" class="reason">{{ order.reason }}</p>
</template>

<style scoped>
ol { display: grid; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
li { position: relative; display: grid; grid-template-columns: var(--ui-space-5) minmax(0, 1fr) auto; gap: var(--ui-space-3); padding-block-end: var(--ui-space-4); }
li:last-child { padding-block-end: 0; }
/* The way from one mark to the next. */
li:not(:last-child)::after { content: ""; position: absolute; inset-block: calc(1lh + var(--ui-space-1)) var(--ui-space-1); inset-inline-start: calc(var(--ui-space-5) / 2); border-inline-start: var(--ui-border-width) solid var(--ui-border); }
.mark { display: grid; place-items: center; width: var(--ui-space-5); height: 1lh; color: var(--ui-muted); }
:is([data-state="current"], [data-state="ahead"]) > .mark::before { content: ""; width: var(--ui-space-2); height: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-pill); }
[data-state="current"] > .mark::before { border-color: var(--ui-accent); background: var(--ui-accent); }
[data-state="current"] > .label { font-weight: var(--ui-weight-semibold); }
[data-state="ahead"], .date { color: var(--ui-muted); }
[data-state="stopped"] > :is(.mark, .label) { color: var(--ui-danger); }
.late { display: block; color: var(--ui-danger); font-weight: var(--ui-weight-normal); }
[data-late] > .mark::before { border-color: var(--ui-danger); background: var(--ui-danger); }
.reason { margin-block-start: var(--ui-space-3); padding-inline-start: calc(var(--ui-space-5) + var(--ui-space-3)); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
