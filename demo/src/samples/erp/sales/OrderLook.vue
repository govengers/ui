<script setup lang="ts">
// One order at a glance, for a customer on the phone: when it ships, why not earlier, what is in it
// and whom to call back. The whole of it is on its page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import RecordHistory from '../RecordHistory.vue'
import RecordLinks from '../RecordLinks.vue'
import RecordText from '../RecordText.vue'
import { shortageRoute } from '../records'
import { useWords } from '../words'
import { live } from '../world'
import type { SalesRow } from '../world/rows'
import { decisive } from './chain'
import CustomerFacts from './CustomerFacts.vue'
import { useAnswer } from './useAnswer'

const props = defineProps<{ order: SalesRow }>()
const { t } = useI18n()
const words = useWords()
const chain = useLive(live.chain, () => ({ id: props.order.id }))
const answer = useAnswer(() => props.order, chain.data)
const part = computed(() => decisive(chain.data.value ?? [], props.order.because)?.part)
</script>

<template>
  <div class="look">
    <p class="answer" :data-tone="answer.tone"><strong>{{ answer.lead }}</strong> <RecordText :text="[answer.agreed, ...answer.cause].filter(Boolean).join(' ')" /></p>
    <Button v-if="part" class="help" size="sm" :to="shortageRoute(part.item)">{{ t('erp.why.help') }}</Button>

    <ul class="lines">
      <li v-for="line in order.lines" :key="`${line.item} ${line.promised}`">
        <span class="quantity">{{ line.quantity }}</span>
        <span class="what">{{ line.name }}<span class="made"><template v-if="line.made.length > 0">{{ t('erp.order.madeIn') }} <RecordLinks :ids="line.made" /></template><template v-else>{{ t('erp.order.fromStock') }}</template><template v-if="line.promised">, {{ words.day(line.promised) }}</template></span></span>
        <span class="sum">{{ words.money(line.sum) }}</span>
      </li>
      <li class="total"><span class="what">{{ t('erp.order.net') }}</span><span class="sum">{{ words.money(order.total) }}</span></li>
    </ul>

    <CustomerFacts :customer="order.customer" :reference="order.reference" :by="order.by" />

    <section>
      <h3>{{ t('erp.history.title') }}</h3>
      <RecordHistory :id="order.id" />
    </section>
  </div>
</template>

<style scoped>
.look { display: grid; gap: var(--ui-space-6); }
p { margin: 0; }
.help { justify-self: start; margin-block-start: calc(-1 * var(--ui-space-3)); }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
.answer strong { display: block; font-size: var(--ui-text-lg); }
.answer[data-tone="danger"] strong { color: var(--ui-danger); }
.lines { display: grid; margin: 0; padding: 0; list-style: none; }
.lines > li { display: flex; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.quantity { min-width: 2ch; text-align: end; }
.quantity, .sum { font-variant-numeric: tabular-nums lining-nums; white-space: nowrap; }
.what { flex: 1; min-width: 0; }
.made { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.total { font-weight: var(--ui-weight-semibold); }
</style>
