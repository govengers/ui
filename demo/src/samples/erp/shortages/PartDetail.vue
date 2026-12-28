<script setup lang="ts">
// One part that runs out, from top to bottom: how much is missing and why, the days it is missing
// on, what helps, who waits for it, and the one button that settles it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useCommands } from '../commands'
import type { FixKind } from '../rules/fixes'
import { useWords } from '../words'
import type { ShortageDetail, ShortageRow } from '../world/reads'
import BalanceChart from './BalanceChart.vue'
import CauseLine from './CauseLine.vue'
import FixBar from './FixBar.vue'
import FixList from './FixList.vue'
import HeldOrders from './HeldOrders.vue'
import PromiseDates from './PromiseDates.vue'

const picks = defineModel<FixKind[]>('picks', { required: true })
const props = defineProps<{
  detail: ShortageDetail
  /** The part to go on with once this one is covered. */
  next: ShortageRow | undefined
  /** The figures are not from now: nothing can be done with them. */
  locked: boolean
}>()
const { t } = useI18n()
const router = useRouter()
const words = useWords()
const send = useCommands()

const missing = computed(() => {
  const { shortage } = props.detail
  return shortage === null ? '' : `${t(shortage.lasts ? 'erp.shortages.from' : 'erp.shortages.on', { quantity: words.value.quantity(shortage.short, shortage.unit), day: words.value.day(shortage.day) })}.`
})
const places = computed(() => {
  const { hall, dockside, inspection, onOrder } = props.detail.whereabouts
  return [{ key: 'inHall', amount: hall }, { key: 'inDockside', amount: dockside }, { key: 'inInspection', amount: inspection }, { key: 'onOrder', amount: onOrder }].filter((each) => each.key === 'inHall' || each.key === 'onOrder' || each.amount > 0)
})

/** How many orders waited before the last step here: "All 4 orders ship as promised" counts them. */
const waited = ref(0)
watch(() => props.detail.item, () => { waited.value = props.detail.orders.length }, { immediate: true })

const busy = ref(false)
async function run(work: () => Promise<boolean>): Promise<void> {
  if (busy.value) return
  busy.value = true
  waited.value = props.detail.orders.length
  if (await work()) picks.value = []
  busy.value = false
}
const apply = (keys: readonly FixKind[]): Promise<void> => run(() => send('applyFixes', { body: { item: props.detail.item, fixes: keys.map((key) => ({ key })) }, facts: { name: props.detail.name }, count: keys.length }))
/** The delivery is counted at the dock; until that view is there it is booked in as announced. */
const bookIn = (): Promise<void> => {
  const { order, quantity } = props.detail.cause!.data
  const bin = props.detail.home
  return run(() => send('bookReceipt', { id: String(order), body: { counted: [{ item: props.detail.item, bin, quantity: Number(quantity), damaged: false }], rest: 'later' } }))
}
const approve = (): Promise<void> => run(() => send('approvePurchase', { id: String(props.detail.cause!.data['order']) }))

const promising = ref(false)
defineExpose({ apply: () => apply(picks.value) })
</script>

<template>
  <article class="detail" :aria-label="detail.name">
    <div class="scroll">
      <header>
        <div class="name"><h2 class="ui-display">{{ detail.name }}</h2><code>{{ detail.item }}</code></div>
        <dl><div v-for="place in places" :key="place.key"><dt>{{ t(`erp.shortages.${place.key}`) }}</dt><dd>{{ words.quantity(place.amount, detail.unit) }}</dd></div></dl>
        <div v-if="detail.cause" class="why"><strong>{{ missing }}</strong> <CauseLine :cause="detail.cause" /></div>
        <p v-else class="why covered"><Icon name="circle-check" />{{ waited > 0 ? t('erp.shortages.coveredAll', { n: waited }, waited) : t('erp.shortages.coveredHall') }}</p>
      </header>

      <section :aria-label="t('erp.shortages.balance')">
        <h3>{{ t('erp.shortages.balance') }}</h3>
        <BalanceChart :key="detail.item" :detail="detail" />
      </section>

      <FixList v-if="detail.fixes.length > 0" v-model="picks" :fixes="detail.fixes" :no-orders="detail.orders.length === 0" :disabled="locked || busy"><h3>{{ t('erp.shortages.helps') }}</h3></FixList>

      <section v-if="detail.orders.length > 0" :aria-label="t('erp.shortages.held')">
        <h3>{{ t('erp.shortages.held') }}</h3>
        <HeldOrders :orders="detail.orders" />
      </section>
    </div>

    <ActionBar v-if="detail.shortage || next" class="bar" :sticky="false" align="between">
      <template #lead><FixBar :detail="detail" /></template>
      <template v-if="detail.shortage === null"><Button v-if="next" :to="{ query: { part: next.item } }">{{ t('erp.shortages.next', { name: next.name }) }}</Button></template>
      <template v-else-if="picks.length > 0">
        <Button :disabled="busy" @click="picks = []">{{ t('erp.shortages.clear') }}</Button>
        <Button variant="primary" data-action="applyFixes" :loading="busy" :disabled="locked" @click="apply(picks)">{{ t('erp.shortages.apply', { n: picks.length }, picks.length) }}</Button>
      </template>
      <template v-else>
        <Button v-if="detail.orders.length > 0" :disabled="locked" @click="promising = true">{{ t('erp.shortages.promise') }}</Button>
        <Button v-if="detail.cause?.kind === 'arrived'" variant="primary" data-action="bookReceipt" :loading="busy" :disabled="locked" @click="bookIn">{{ words.say('erp.act.bookIn', { quantity: Number(detail.cause.data['quantity']), unit: detail.unit }) }}</Button>
        <Button v-else-if="detail.cause?.kind === 'approval'" variant="primary" data-action="approvePurchase" :loading="busy" :disabled="locked" @click="approve">{{ words.say('erp.act.approve', { order: detail.cause.data['order'], amount: detail.asked ?? 0 }) }}</Button>
        <Button v-else-if="detail.cheapest.length > 0" variant="primary" data-story="pick" :disabled="locked" @click="picks = [...detail.cheapest]">{{ t('erp.shortages.pick') }}</Button>
      </template>
    </ActionBar>
    <PromiseDates v-model="promising" :orders="detail.orders" />
  </article>
</template>

<style scoped>
.detail { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--ui-surface); }
.scroll { --_pad: var(--ui-space-5); display: grid; align-content: start; gap: var(--ui-space-6); flex: 1; min-height: 0; padding: var(--_pad); overflow: auto; overscroll-behavior: contain; }
.scroll > * { min-width: 0; }
header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2) var(--ui-space-6); align-items: baseline; }
.name { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-3); }
h2 { font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
code { color: var(--ui-muted); font-size: var(--ui-text-sm); }
h3 { font-size: var(--ui-text-md); }
section > h3 { margin-block-end: var(--ui-space-3); }
dl { display: flex; gap: var(--ui-space-5); margin: 0; }
dt { color: var(--ui-muted); font-size: var(--ui-text-xs); }
dd { margin: 0; font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums lining-nums; }
.why { grid-column: 1 / -1; max-width: var(--ui-measure); margin: 0; }
.why :deep(p) { display: inline; }
.why strong { color: var(--ui-danger); }
.covered { display: flex; gap: var(--ui-space-2); color: var(--ui-success-ink); }
.bar { padding-inline: var(--ui-space-5); background: var(--ui-surface); }
</style>
