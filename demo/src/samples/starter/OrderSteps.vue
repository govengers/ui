<script setup lang="ts">
// The way of an order with the day of each step; a payment that is late says so at its step, and a cancelled one why.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { differenceInCalendarDays } from 'date-fns'
import type { Order } from '@/fake/api'
import Steps from '../../../../ui/Steps/Steps.vue'
import type { Step } from '../../../../ui/Steps/steps'
import { formatDate } from '../../../../ui/format'
import { useNow } from '../../../../ui/now'
import { daysLate } from './orders'

const props = defineProps<{ order: Order }>()
const { t, locale } = useI18n()
const now = useNow()
/** How long the next step has been waiting for one of us. */
const waits = (since: string): string => t('starter.order.steps.waits', differenceInCalendarDays(now.value, new Date(since)))

const steps = computed<Step[]>(() => {
  const { status, held, createdAt, confirmedAt, dueAt, paidAt, shippedAt, cancelledAt, reason } = props.order
  const day = (at: string | null): string | undefined => (at === null ? undefined : formatDate(at, locale.value))
  const late = daysLate(props.order)
  const all: Step[] = [
    { key: 'placed', label: t('starter.order.steps.placed'), state: 'done', text: day(createdAt) },
    confirmedAt === null
      ? { key: 'confirmed', label: t('starter.order.steps.toConfirm'), state: 'current', text: waits(createdAt) }
      : { key: 'confirmed', label: t('starter.order.steps.confirmed'), state: 'done', text: day(confirmedAt) },
    paidAt === null
      ? { key: 'paid', label: t('starter.order.steps.due'), state: status === 'open' ? 'current' : 'upcoming', text: late > 0 ? `${day(dueAt)}, ${t('starter.orders.daysLate', { n: late }, late)}` : day(dueAt), tone: late > 0 ? 'danger' : undefined }
      : { key: 'paid', label: t('starter.order.steps.paid'), state: 'done', text: day(paidAt) },
    shippedAt === null
      ? { key: 'shipped', label: t('starter.order.steps.toShip'), ...(status !== 'paid' ? { state: 'upcoming' } : held ? { state: 'current', text: t('starter.orders.held'), tone: 'warning' } : { state: 'current', text: waits(paidAt!) }) }
      : { key: 'shipped', label: t('starter.order.steps.shipped'), state: 'done', text: day(shippedAt) },
  ]
  // A way out is no step after the others: it ends the way where it was taken.
  return status === 'cancelled' ? [...all.filter(({ state }) => state === 'done'), { key: 'cancelled', label: t('starter.order.steps.cancelled'), state: 'current', tone: 'neutral', text: [day(cancelledAt), reason].filter(Boolean).join('\n') }] : all
})
</script>

<template>
  <Steps :steps="steps" :label="t('starter.order.progress')" />
</template>
