<script setup lang="ts">
// What was booked in, where it lies, and what that did for the plan: the reason anybody counts at seven
// in the morning.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useWords } from '../words'
import type { Delivery } from '../world/incoming'
import RecordLink from '../RecordLink.vue'
import RecordText from '../RecordText.vue'

const props = defineProps<{
  delivery: Delivery
  /** The rest has come: it is counted, too. */
  more: boolean
}>()
const emit = defineEmits<{ count: [] }>()
const { t } = useI18n()
const words = useWords()

const rest = computed(() => props.delivery.lines.filter((line) => line.open > 0 && props.more))
/** The first orders it keeps on their day; more of them say nothing new. */
const goes = computed(() => props.delivery.hangs.filter((hang) => hang.until === null && hang.makes !== null).slice(0, 2))
</script>

<template>
  <p class="done" role="status" tabindex="-1"><Icon name="circle-check" size="lg" />{{ t('erp.receive.doneAt', { time: words.time(delivery.booked.at(-1)!.at) }) }}</p>
  <ul class="goes">
    <li v-for="hang in goes" :key="hang.order">
      <strong><RecordText :text="t('erp.receive.canStart', { op: words.fact('op', hang.op), order: hang.order, day: words.day(hang.day) })" /></strong>
      <template v-if="hang.sale && hang.sale.daysLate === 0">{{ ' ' }}<RecordText :text="t('erp.receive.shipsOnTime', { order: hang.sale.id, customer: hang.sale.customer, day: words.day(hang.sale.ships) })" /></template>
    </li>
  </ul>
  <ul class="booked">
    <li v-for="(put, index) in delivery.booked" :key="index">
      <strong>{{ words.quantity(put.quantity, put.unit) }}</strong> <span>{{ put.name }} <RecordLink :id="put.item" /></span>
      <span class="bin" :data-damaged="put.damaged || undefined"><RecordText :text="put.damaged ? t('erp.receive.damagedIn', { bin: put.bin }) : put.bin" /></span>
    </li>
  </ul>
  <p v-if="rest.length > 0" class="rest"><span>{{ t('erp.receive.restComes', { quantity: words.list(rest.map((line) => `${words.quantity(line.open, line.unit)} ${line.name}`)), day: words.day(delivery.due ?? '') }) }}</span><Button size="sm" @click="emit('count')">{{ t('erp.receive.restHere') }}</Button></p>
</template>

<style scoped>
p { margin: 0; }
.done { display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-success-ink); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.done:focus { outline: 0; }
.done :deep(.ui-icon) { color: var(--ui-success); }
.goes, .booked { display: grid; margin: 0; padding: 0; list-style: none; }
.goes { gap: var(--ui-space-2); margin-block: var(--ui-space-2) var(--ui-space-6); }
.goes > li { animation: ui-arrive var(--ui-duration) var(--ui-ease-out) var(--ui-duration) backwards; }
.booked li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); padding-block: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.booked li:last-child { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.booked strong { min-width: 5rem; font-variant-numeric: tabular-nums lining-nums; }
.booked span:not(.bin) > :deep(.record) { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.bin { margin-inline-start: auto; font-weight: var(--ui-weight-medium); }
.bin[data-damaged] { color: var(--ui-warning-ink); }
.rest { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); margin-block-start: var(--ui-space-4); }
</style>
