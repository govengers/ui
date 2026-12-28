<script setup lang="ts">
// One order at a glance, for a customer on the phone: when it ships, why not earlier, what is in it
// and whom to call back.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import RecordHistory from '../RecordHistory.vue'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import { live } from '../world'
import type { SalesRow } from '../world/rows'

const props = defineProps<{ order: SalesRow }>()
const { t } = useI18n()
const words = useWords()
const customer = useLive(live['customers.item'], () => ({ id: props.order.customer }))

const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.order.${key}`, facts, count)
/** The answer first, then what was agreed. */
const answer = computed(() => {
  const { state, ships, promised, wanted, daysLate } = props.order
  if (state === 'draft') return [say('isDraft'), wanted === null ? '' : say('wasWanted', { day: wanted })]
  if (state === 'shipped' || state === 'cancelled') return [say(state === 'shipped' ? 'isShipped' : 'isCancelled'), say('wasPromised', { day: promised ?? '' })]
  if (state === 'ready') return [say('isReady'), say('wasPromised', { day: promised ?? '' })]
  return daysLate > 0 ? [say('shipsLate', { day: ships ?? '' }, daysLate), say('wasPromised', { day: promised ?? '' })] : [say('shipsOnTime', { day: ships ?? '' }), '']
})
</script>

<template>
  <div class="look">
    <section>
      <p class="answer" :data-late="order.daysLate > 0 || undefined"><strong>{{ answer[0] }}</strong> {{ answer[1] }}</p>
      <p v-if="order.because.length > 0">{{ t('erp.order.waitsFor') }} <template v-for="(part, index) in order.because" :key="part.item"><template v-if="index > 0">, </template><RecordLink :id="part.item">{{ part.name }}</RecordLink></template></p>
    </section>

    <ul class="lines">
      <li v-for="line in order.lines" :key="`${line.item} ${line.made}`">
        <span class="quantity">{{ line.quantity }}</span>
        <span class="what">{{ line.name }}<span class="made"><template v-if="line.made">{{ t('erp.order.madeIn') }} <RecordLink :id="line.made" /></template><template v-else>{{ t('erp.order.fromStock') }}</template><template v-if="line.promised">, {{ words.day(line.promised) }}</template></span></span>
        <span class="sum">{{ words.money(line.sum) }}</span>
      </li>
      <li class="total"><span class="what">{{ t('erp.order.net') }}</span><span class="sum">{{ words.money(order.total) }}</span></li>
    </ul>

    <dl v-if="customer.data.value">
      <div><dt>{{ t('erp.order.contact') }}</dt><dd>{{ customer.data.value.contact }}</dd></div>
      <div><dt>{{ t('erp.order.deliverTo') }}</dt><dd>{{ customer.data.value.deliverTo }}, {{ customer.data.value.city }}</dd></div>
      <div><dt>{{ t('erp.order.terms') }}</dt><dd>{{ t('erp.order.net30', { n: customer.data.value.terms }) }}</dd></div>
      <div><dt>{{ t('erp.order.takenBy') }}</dt><dd>{{ order.by }}</dd></div>
    </dl>
    <Skeleton v-else :lines="4" />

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
.answer strong { display: block; font-size: var(--ui-text-lg); }
.answer[data-late] strong { color: var(--ui-danger); }
.lines { display: grid; margin: 0; padding: 0; list-style: none; }
.lines > li { display: flex; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.quantity { min-width: 2ch; text-align: end; }
.quantity, .sum { font-variant-numeric: tabular-nums lining-nums; white-space: nowrap; }
.what { flex: 1; min-width: 0; }
.made { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.total { font-weight: var(--ui-weight-semibold); }
dl { display: grid; gap: var(--ui-space-2); margin: 0; }
dl > div { display: grid; grid-template-columns: 7rem minmax(0, 1fr); gap: var(--ui-space-3); }
dt { color: var(--ui-muted); }
dd { margin: 0; }
</style>
