<script setup lang="ts">
// One part that runs out, from top to bottom: how much is missing and why, the days it is missing
// on, what helps, who waits for it, and the one button that settles it.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useCommands } from '../commands'
import PromiseDates from '../sales/PromiseDates.vue'
import type { FixKind } from '../rules/fixes'
import { useWords } from '../words'
import type { ShortageDetail, ShortageRow } from '../world/reads'
import BalanceChart from './BalanceChart.vue'
import CauseLine from './CauseLine.vue'
import FixBar from './FixBar.vue'
import FixList from './FixList.vue'
import HeldOrders from './HeldOrders.vue'

const picks = defineModel<FixKind[]>('picks', { required: true })
const props = defineProps<{
  detail: ShortageDetail
  /** The part to go on with once this one is covered. */
  next: ShortageRow | undefined
  /** The figures are not from now: nothing can be done with them. */
  locked: boolean
}>()
/** Back to the list. */
const emit = defineEmits<{ leave: [] }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

const missing = computed(() => {
  const { shortage } = props.detail
  if (shortage === null) return ''
  const sentence = t(shortage.lasts ? 'erp.shortages.from' : 'erp.shortages.on', { quantity: words.value.quantity(shortage.short, shortage.unit), day: words.value.day(shortage.day) })
  // "15. Jan." brings its own full stop.
  return sentence.endsWith('.') ? sentence : `${sentence}.`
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
  // What was pressed is gone with the shortage: the focus stays in the part.
  await nextTick()
  if (document.activeElement === document.body) root.value?.focus({ preventScroll: true })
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

interface Step { label: string; /** The command it sends; without one nothing is changed yet. */ action?: string; run: () => void }
/** The one thing to do next. It stays the same button, so the focus stays on it from pick to apply. */
const main = computed<Step | undefined>(() => {
  const { cause, cheapest, unit, asked } = props.detail
  if (picks.value.length > 0) return { label: t('erp.shortages.apply', { n: picks.value.length }, picks.value.length), action: 'applyFixes', run: () => void apply(picks.value) }
  if (cause?.kind === 'arrived') return { label: words.value.say('erp.act.bookIn', { quantity: Number(cause.data['quantity']), unit }), action: 'bookReceipt', run: () => void bookIn() }
  if (cause?.kind === 'approval') return { label: words.value.say('erp.act.approve', { order: cause.data['order'], amount: asked ?? 0 }), action: 'approvePurchase', run: () => void approve() }
  return cheapest.length === 0 ? undefined : { label: t('erp.shortages.pick'), run: () => { picks.value = [...cheapest] } }
})
const other = computed<Step | undefined>(() => {
  if (picks.value.length > 0) return { label: t('erp.shortages.clear'), run: () => { picks.value = [] } }
  return props.detail.orders.length === 0 ? undefined : { label: t('erp.shortages.promise'), run: () => { promising.value = true } }
})

const root = useTemplateRef<HTMLElement>('root')
useShortcuts(() => t('erp.shortages.title'), () => [
  { keys: 'mod+enter', label: t('erp.shortages.keys.apply'), when: picks.value.length > 0 && !props.locked, run: () => void apply(picks.value) },
])
useShortcuts(() => t('erp.shortages.title'), () => [{ keys: 'escape', label: t('erp.shortages.keys.leave'), run: () => emit('leave') }], { scope: root })
defineExpose({ focus: () => root.value?.focus({ preventScroll: true }), isHidden: () => root.value !== null && getComputedStyle(root.value).display === 'none' })
</script>

<template>
  <article ref="root" class="detail" tabindex="-1" :aria-label="detail.name">
    <div class="scroll">
      <Button class="back" variant="ghost" size="sm" :to="{ query: {} }"><template #icon><Icon name="arrow-left" /></template>{{ t('erp.shortages.back') }}</Button>
      <header>
        <div class="name"><h2 class="ui-display">{{ detail.name }}</h2><code>{{ detail.item }}</code></div>
        <dl><div v-for="place in places" :key="place.key"><dt>{{ t(`erp.shortages.${place.key}`) }}</dt><dd>{{ words.quantity(place.amount, detail.unit) }}</dd></div></dl>
        <div v-if="detail.cause" class="why"><strong>{{ missing }}</strong> <CauseLine :cause="detail.cause" /></div>
        <div v-else class="why covered">
          <p role="status"><Icon name="circle-check" />{{ waited > 0 ? t('erp.shortages.coveredAll', { n: waited }, waited) : t('erp.shortages.coveredHall') }}</p>
          <Button v-if="next" size="sm" :to="{ query: { part: next.item } }">{{ t('erp.shortages.next', { name: next.name }) }}</Button>
        </div>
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

    <ActionBar v-if="detail.shortage" class="bar" :sticky="false" align="between">
      <template #lead><FixBar :detail="detail" /></template>
      <div class="buttons">
        <Button v-if="other" :disabled="locked || busy" @click="other.run">{{ other.label }}</Button>
        <Button v-if="main" variant="primary" :data-action="main.action" :disabled="locked" :loading="busy" @click="main.run">{{ main.label }}</Button>
      </div>
    </ActionBar>
    <PromiseDates v-model="promising" :orders="detail.orders" />
  </article>
</template>

<style scoped>
.detail { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--ui-surface); container: part / inline-size; }
.detail:focus { outline: 0; }
.detail:focus-visible h2 { outline: 2px solid var(--ui-focus); }
.scroll { display: grid; align-content: start; gap: var(--ui-space-5); flex: 1; min-height: 0; padding: var(--ui-page-p); overflow: auto; overscroll-behavior: contain; }
.scroll > * { min-width: 0; }
/* The way back is there where the list is not. */
.back { display: none; justify-self: start; margin-block: calc(-1 * var(--ui-space-2)) calc(-1 * var(--ui-space-4)); margin-inline-start: calc((var(--ui-icon-md) - var(--ui-control-h-sm)) / 2); }
header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2) var(--ui-space-6); align-items: baseline; }
.name { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-3); }
h2 { font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
code { color: var(--ui-muted); font-size: var(--ui-text-sm); }
h3 { font-size: var(--ui-text-md); }
section > h3 { margin-block-end: var(--ui-space-3); }
dl { display: flex; gap: var(--ui-space-5); margin: 0; }
dt { color: var(--ui-muted); font-size: var(--ui-text-xs); }
dd { margin: 0; font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums lining-nums; }
.why { grid-column: 1 / -1; margin: 0; }
.why:not(.covered) :deep(p) { display: inline; }
.why strong { color: var(--ui-danger); }
.covered { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); }
.covered p { display: flex; align-items: center; gap: var(--ui-space-2); margin: 0; color: var(--ui-success-ink); font-weight: var(--ui-weight-medium); }
.bar { padding-inline: var(--ui-page-p); background: var(--ui-surface); }
/* The sentence wraps before the buttons do. */
.buttons { display: flex; gap: var(--ui-space-2); }

/* The sentence over its buttons, which share the row. */
@container part (max-width: 40rem) {
  header { grid-template-columns: minmax(0, 1fr); }
  dl { grid-row: 3; margin-block-start: var(--ui-space-2); }
  .bar { flex-direction: column; align-items: stretch; gap: var(--ui-space-2); }
  .buttons { flex: 1; }
  .buttons > * { flex: 1; }
}
@container shortages (max-width: 42rem) { .back { display: inline-flex; } }
</style>
