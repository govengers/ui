<script setup lang="ts">
// One production order beside the board: does it leave in time, what is it for, and its five steps with
// their days, each of which can go to another one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { formatNumber } from '../../../../../ui/format'
import Icon from '../../../../../ui/Icon/Icon.vue'
import RecordHistory from '../RecordHistory.vue'
import RecordLink from '../RecordLink.vue'
import { itemOf } from '../data/catalogue'
import { useWords } from '../words'
import type { ProductionRow } from '../world/rows'
import { canMove, type Hall } from './useHall'
import type { Making } from './useMaking'

const props = defineProps<{ order: ProductionRow; hall: Hall; making: Making }>()
const { t, locale } = useI18n()
const words = useWords()
const n = (value: number): string => formatNumber(value, locale.value)
const late = computed(() => props.order.daysLate > 0)
</script>

<template>
  <div class="look">
    <section>
      <p class="answer" :data-late="late || undefined"><strong>{{ order.state === 'finished' ? t('erp.making.finished') : hall.ships.value(order) }}</strong></p>
      <p v-if="order.order"><RecordLink :id="order.order" />, {{ order.customerName }}<template v-if="order.promised">, {{ words.say('erp.production.look.promised', { day: order.promised }) }}</template></p>
      <p v-else>{{ t('erp.production.look.stock') }}</p>
    </section>

    <section>
      <h3>{{ t('erp.production.look.operations') }}</h3>
      <ol>
        <li v-for="step in order.steps" :key="step.op" :data-state="step.state">
          <Icon :name="step.state === 'done' ? 'circle-check' : step.state === 'running' ? 'circle-dot' : step.state === 'paused' ? 'pause' : 'circle'" size="sm" />
          <span class="what">
            <span>{{ t(`erp.op.${step.op}`) }}</span>
            <span v-if="step.state === 'running' || step.state === 'paused'" class="more">{{ t('erp.production.at.of', { made: step.made, quantity: order.quantity }) }}</span>
            <span v-if="hall.held.value(step)" class="more">{{ hall.held.value(step) }}</span>
            <span v-for="wait in step.waitsFor" :key="wait.item" class="more" :data-late="late || undefined"><RecordLink :id="wait.item" missing>{{ itemOf(wait.item).name }}</RecordLink>, {{ words.day(wait.until) }}</span>
          </span>
          <span class="hours">{{ t('erp.production.hours', { n: n(step.hours) }) }}</span>
          <Button v-if="canMove(step)" size="sm" variant="ghost" class="day" :label="words.say('erp.production.moveStep', { op: step.op, day: step.planned })" @click="making.asked.value = { order, op: step.op }">{{ words.day(step.planned) }}</Button>
          <span v-else class="day">{{ step.state === 'done' ? t('erp.production.day.done') : words.day(step.planned) }}</span>
        </li>
      </ol>
    </section>

    <section>
      <h3>{{ t('erp.history.title') }}</h3>
      <RecordHistory :id="order.id" />
    </section>
  </div>
</template>

<style scoped>
.look { display: grid; gap: var(--ui-space-6); }
p { margin: 0; }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
.answer strong { font-size: var(--ui-text-lg); }
.answer[data-late] strong, .more[data-late] { color: var(--ui-danger); }
ol { display: grid; margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto 4.5rem; gap: var(--ui-space-3); align-items: center; min-height: var(--ui-control-h); padding-block: var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
/* Its word ends where the days without a button end: the button's own room hangs out. */
button.day { margin-inline-end: calc(-1 * (var(--ui-space-3) + var(--ui-border-width))); }
li > svg { color: var(--ui-muted); }
li[data-state="running"] > svg { color: var(--ui-info); }
.what { display: grid; min-width: 0; }
.more { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.hours { color: var(--ui-muted); }
.hours, .day { font-variant-numeric: tabular-nums lining-nums; text-align: end; white-space: nowrap; }
</style>
