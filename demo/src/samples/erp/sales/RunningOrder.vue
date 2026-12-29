<script setup lang="ts">
// An order that was confirmed: the date first, the picture that proves it, what was ordered, and beside
// it whom to call and what has happened so far.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import RecordNav from '../../../../../ui/blocks/RecordNav/RecordNav.vue'
import { backTo } from '../../../../../ui/way'
import { salesMarks } from '../marks'
import RecordHistory from '../RecordHistory.vue'
import RecordText from '../RecordText.vue'
import { shortageRoute } from '../records'
import { live } from '../world'
import type { SalesRow } from '../world/rows'
import { decisive } from './chain'
import ChangeQuantities from './ChangeQuantities.vue'
import CustomerFacts from './CustomerFacts.vue'
import OrderLines from './OrderLines.vue'
import PromiseDates from './PromiseDates.vue'
import { useAnswer } from './useAnswer'
import { useOrders } from './useOrders'
import WhyThisDate from './WhyThisDate.vue'

const props = defineProps<{ order: SalesRow }>()
const { t } = useI18n()
const chain = useLive(live.chain, () => ({ id: props.order.id }))
const answer = useAnswer(() => props.order, chain.data)
const running = computed(() => props.order.status === 'confirmed')
/** Only what is made has a way to look at. */
const made = computed(() => running.value && props.order.lines.some((line) => line.made.length > 0) || (chain.data.value ?? []).some((line) => line.missing.length > 0))
const part = computed(() => decisive(chain.data.value ?? [], props.order.because)?.part)

/** Late is what the date says; beside the title stands how far it is. What is ready or gone says it itself. */
const stage = computed(() => {
  if (props.order.state !== 'late') return props.order.state
  return (chain.data.value ?? []).some((line) => line.steps.some((step) => step.made > 0)) ? 'inProduction' : 'planned'
})

const changing = ref(false)
/** What can be changed hangs on what the hall has begun: without the chain nobody can say. */
const changeable = computed(() => running.value && props.order.state !== 'ready' && chain.data.value !== undefined)

const promising = ref(false)
const { menu } = useOrders(() => { promising.value = true })
const actions = computed(() => menu.value(props.order))
</script>

<template>
  <!-- The days need the room: the whole screen, as on the board of the hall. -->
  <Page width="full" data-page="sales.detail">
    <PageHeader :title="`${order.id}, ${order.customerName}`" :back="backTo('sales', '/sales', order.id)" :back-label="t('erp.order.title')" :actions="actions">
      <template #nav><RecordNav of="sales" :id="order.id" :target="live.sales" :to="(id) => ({ name: 'sales.detail', params: { id } })" /></template>
      <template v-if="made" #status><Badge :variant="salesMarks[stage].tone" :plain="salesMarks[stage].tone === 'neutral' || undefined">{{ t(salesMarks[stage].word) }}</Badge></template>
    </PageHeader>
    <slot />

    <div class="order-columns" data-panes>
      <div class="order-column">
        <Card as="section" flush>
          <div class="answer" :data-tone="answer.tone">
            <h2 class="ui-display">{{ answer.lead }}</h2>
            <p><RecordText :text="[answer.agreed, ...answer.cause].filter(Boolean).join(' ')" /></p>
            <Button v-if="part" size="sm" :to="shortageRoute(part.item)">{{ t('erp.why.help') }}</Button>
          </div>
          <WhyThisDate v-if="made" :order="order" :lines="chain.data.value" :error="chain.error.value !== undefined && chain.data.value === undefined" @retry="chain.retry" />
        </Card>
        <Card as="section" :title="t('erp.why.lines')" flush>
          <template v-if="changeable" #actions><Button size="sm" @click="changing = true">{{ t('erp.why.change') }}</Button></template>
          <OrderLines :order="order" :chain="chain.data.value" />
        </Card>
      </div>
      <div class="order-column">
        <Card as="section" :title="t('erp.why.facts')"><CustomerFacts :customer="order.customer" :reference="order.reference" :by="order.by" /></Card>
        <Card as="section" :title="t('erp.history.title')"><RecordHistory :id="order.id" /></Card>
      </div>
    </div>
    <ChangeQuantities v-if="chain.data.value" v-model="changing" :order="order" :lines="chain.data.value" />
    <PromiseDates v-model="promising" :orders="[{ id: order.id, customer: order.customerName, trucks: order.trucks }]" />
  </Page>
</template>

<style src="./order.css"></style>
<style scoped>
/* The first thing one reads: no title that a look may put into the margin. */
.answer { min-width: 0; padding: var(--ui-card-p) calc(var(--ui-table-inset) - var(--ui-table-out)) var(--ui-space-3); display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-4); align-items: start; }
.answer > :is(h2, p) { grid-column: 1; }
.answer > .ui-button { grid-area: 1 / 2 / span 2; }
@media (max-width: 44rem) { .answer > .ui-button { grid-area: 3 / 1; justify-self: start; margin-block-start: var(--ui-space-3); } }
.answer h2 { font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
.answer p { margin: var(--ui-space-1) 0 0; max-width: var(--ui-content-max); color: var(--ui-ink-2); font-weight: var(--ui-weight-normal); font-size: var(--ui-text-md); }
.answer[data-tone="danger"] h2 { color: var(--ui-danger); }
.answer[data-tone="success"] h2 { color: var(--ui-success-ink); }
</style>
