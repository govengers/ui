<script setup lang="ts">
// What booking it in did for the plan, the reason anybody counts at seven in the morning, and where it
// lies now. When that was stands in the head of the pane.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useWords } from '../words'
import type { Delivery, ShownHang } from '../world/incoming'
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
/** Who had to wait for the day it was due and goes on now; who needs it later never waited. More than two say nothing new. */
const goes = computed(() => props.delivery.hangs.filter((hang) => hang.until === null && hang.makes !== null && hang.day < (props.delivery.due ?? '')).slice(0, 2))
const starts = ({ op, order, day }: ShownHang): string => words.value.say('erp.receive.canStart', { op, order, day })
const ships = ({ sale }: ShownHang): string => (sale === null || sale.daysLate > 0 ? '' : words.value.say('erp.receive.shipsOnTime', { order: sale.id, customer: sale.customer, day: sale.ships }))
</script>

<template>
  <div class="goes" :data-frees="goes.map((hang) => hang.order).join(' ') || undefined">
    <p class="done" role="status" tabindex="-1"><Icon name="circle-check" size="lg" /><span><RecordText :text="goes[0] ? starts(goes[0]) : t('erp.receive.inRacks')" /></span></p>
    <p v-if="goes[0] && ships(goes[0])"><RecordText :text="ships(goes[0])" /></p>
    <p v-for="hang in goes.slice(1)" :key="hang.order"><RecordText :text="[starts(hang), ships(hang)].join(' ')" /></p>
  </div>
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
.done { display: flex; text-wrap: balance; gap: var(--ui-space-2); color: var(--ui-success-ink); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.done:focus { outline: 0; }
/* In the middle of the first line, however many there are. */
.done :deep(.ui-icon) { flex: none; height: 1lh; color: var(--ui-success); }
.booked { display: grid; margin: 0; padding: 0; list-style: none; }
.goes { display: grid; gap: var(--ui-space-2); margin-block-end: var(--ui-space-6); }
.goes > p + p { animation: ui-arrive var(--ui-duration) var(--ui-ease-out) var(--ui-duration) backwards; }
.booked li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); padding-block: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.booked li:last-child { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.booked strong { min-width: 5rem; font-variant-numeric: tabular-nums lining-nums; }
.booked span:not(.bin) > :deep(.record) { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.bin { margin-inline-start: auto; font-weight: var(--ui-weight-medium); }
.bin[data-damaged] { color: var(--ui-warning-ink); }
.rest { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); margin-block-start: var(--ui-space-4); }
</style>
