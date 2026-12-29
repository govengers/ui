<script setup lang="ts">
// One part that runs out, in the order one asks: how much is missing and why, the days it is missing on
// with those who wait for it on the same days, what helps, and the one button that settles it.
import { computed, nextTick, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useCommands } from '../commands'
import PromiseDates from '../sales/PromiseDates.vue'
import type { FixKind } from '../rules/fixes'
import { useWords } from '../words'
import { live, type FilterOf } from '../world'
import type { HeldUp, ShortageDetail, ShortageRow } from '../world/reads'
import BalanceChart from './BalanceChart.vue'
import CauseLine from './CauseLine.vue'
import FixBar from './FixBar.vue'
import FixList from './FixList.vue'
import HeldOrders from './HeldOrders.vue'
import { missingOf, titleOf } from './say'

const picks = defineModel<FixKind[]>('picks', { required: true })
const props = defineProps<{
  detail: ShortageDetail
  /** The part to go on with once this one is covered. */
  next: ShortageRow | undefined
  /** The figures are not from now: nothing can be done with them. */
  locked: boolean
  /** The ticks of this part are carried out. Another one may be open by then. */
  settled: (item: string) => void
}>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

const missing = computed(() => {
  const { shortage } = props.detail
  if (shortage === null) return ''
  const sentence = missingOf(shortage, t, words.value)
  // "15. Jan." brings its own full stop.
  return sentence.endsWith('.') ? sentence : `${sentence}.`
})
const places = computed(() => {
  const { hall, dockside, inspection, onOrder } = props.detail.whereabouts
  return [{ key: 'inHall', amount: hall }, { key: 'inDockside', amount: dockside }, { key: 'inInspection', amount: inspection }, { key: 'onOrder', amount: onOrder }].filter((each) => each.key === 'inHall' || each.key === 'onOrder' || each.amount > 0)
})

/** The orders that waited before the last step here. They stay on the screen with their new dates: those are the customers one can tell now. */
const waited = ref<HeldUp[]>([])
const those = (): FilterOf<'sales'> => ({ where: { and: [{ field: 'id', op: 'in', value: waited.value.map(({ id }) => id) }] } })
const since = useLiveList(live.sales, { filter: those(), limit: 50 })
watch(() => props.detail.item, () => { waited.value = props.detail.orders }, { immediate: true })
watch(waited, () => { since.filter.value = those() })
const orders = computed((): HeldUp[] => (props.detail.shortage !== null ? props.detail.orders : waited.value.flatMap((order) => {
  const now = since.items.value.find(({ id }) => id === order.id)
  return now?.ships ? [{ ...order, promised: now.promised ?? order.promised, then: { ships: now.ships, late: now.daysLate } }] : []
})))
const covered = computed(() => {
  if (waited.value.length === 0) return t('erp.shortages.coveredHall')
  // One of them may wait for another part, too, and nobody promises for one whose new date is not read yet.
  return orders.value.length < waited.value.length || orders.value.some(({ then }) => then.late > 0) ? t('erp.shortages.covers') : t('erp.shortages.coveredAll', { n: waited.value.length }, waited.value.length)
})
const title = computed(() => t(`erp.shortages.${orders.value.length === 0 ? 'balance' : props.detail.shortage === null ? 'balanceBefore' : 'balanceHeld'}`))
/** What a fix asked too much of is still to be settled when the part is covered. The first of them says it: the operations after it follow from the same move. */
const strain = computed(() => props.detail.strain[0])

/** The figures are those of other ticks. For a moment that is the way it goes; later it is said. */
const behind = computed(() => [...picks.value].sort().join() !== [...(props.detail.draft?.fixes ?? [])].sort().join())
const unanswered = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
watch(behind, (is) => {
  clearTimeout(timer)
  unanswered.value = false
  if (is) timer = setTimeout(() => { unanswered.value = true }, 1000)
}, { immediate: true })
onScopeDispose(() => clearTimeout(timer))

const busy = ref(false)
async function run(work: () => Promise<boolean>): Promise<void> {
  if (busy.value) return
  busy.value = true
  waited.value = props.detail.orders
  const { settled, detail: { item } } = props
  if (await work()) settled(item)
  busy.value = false
  // What was pressed is gone with the shortage: the focus stays in the part.
  await nextTick()
  if (document.activeElement === document.body) root.value?.focus({ preventScroll: true })
}
/** Nobody applies what he has not read: the second click of a double click, or one before the figures of these ticks are here. */
const unread = (event?: MouseEvent): boolean => (event?.detail ?? 0) > 1 || (behind.value && !unanswered.value)
const apply = (keys: readonly FixKind[]): Promise<void> => run(() => send('applyFixes', { body: { item: props.detail.item, fixes: keys.map((key) => ({ key })) }, facts: { name: props.detail.name }, count: keys.length }))

const promising = ref(false)

interface Step { label: string; /** The command it sends; without one nothing is changed yet. */ action?: string; run?: (event?: MouseEvent) => void; /** Where it is settled, when that is not here. */ to?: string }
/** The one thing to do next. It stays the same button, so the focus stays on it from pick to apply. */
const main = computed<Step | undefined>(() => {
  const { cause, cheapest } = props.detail
  if (picks.value.length > 0) return { label: t('erp.shortages.apply', { n: picks.value.length }, picks.value.length), action: 'applyFixes', run: (event) => { if (!unread(event)) void apply(picks.value) } }
  if (cause?.kind === 'arrived') return { label: t('erp.act.openDelivery'), to: `/receiving/${cause.data['order']}` }
  if (cause?.kind === 'approval') return { label: t('erp.act.openApproval'), to: `/purchasing?tab=approve&item=${cause.data['order']}` }
  // With one way out there is nothing to pick: the button is that way.
  const [only, another] = props.detail.fixes
  if (only !== undefined && another === undefined) return { label: titleOf(only, t, words.value), action: 'applyFixes', run: () => void apply([only.key]) }
  return cheapest.length === 0 ? undefined : { label: t('erp.shortages.pick'), run: () => { picks.value = [...cheapest] } }
})
const other = computed<Step | undefined>(() => {
  if (picks.value.length > 0) return { label: t('erp.shortages.clear'), run: () => { picks.value = [] } }
  return props.detail.orders.length === 0 ? undefined : { label: t('erp.shortages.promise'), run: () => { promising.value = true } }
})

const root = useTemplateRef<HTMLElement>('root')
useShortcuts(() => t('erp.shortages.title'), () => [
  { keys: 'mod+enter', label: t('erp.shortages.keys.apply'), when: picks.value.length > 0 && !props.locked, run: () => { if (!unread()) void apply(picks.value) } },
])
</script>

<template>
  <PaneHead :title="detail.name" :subtitle="detail.item">
    <template #actions><Button variant="ghost" :to="{ name: 'stock', query: { item: detail.item } }"><template #icon><Icon name="warehouse" /></template><span class="to-stock">{{ t('erp.shortages.toStock') }}</span></Button></template>
  </PaneHead>
  <article ref="root" class="detail" tabindex="-1" :aria-label="detail.name">
    <header>
      <div class="says">
        <div v-if="detail.cause" class="why"><strong>{{ missing }}</strong> <CauseLine :cause="detail.cause" /></div>
        <div v-else class="why covered">
          <p role="status"><Icon name="circle-check" />{{ covered }}</p>
          <Button v-if="next" size="sm" :to="{ query: { part: next.item } }">{{ t('erp.shortages.next', { name: next.name }) }}</Button>
        </div>
        <p v-if="strain" class="strain"><Icon name="triangle-exclamation-point" size="sm" /><span>{{ words.say('erp.shortages.strain', { ...strain }) }} <RouterLink to="/production">{{ t('erp.shortages.toPlan') }}</RouterLink></span></p>
      </div>
      <dl><div v-for="place in places" :key="place.key"><dt>{{ t(`erp.shortages.${place.key}`) }}</dt><dd>{{ words.quantity(place.amount, detail.unit) }}</dd></div></dl>
    </header>

    <section class="days" :aria-label="title">
      <h3>{{ title }}</h3>
      <BalanceChart :key="detail.item" :detail="detail">
        <template v-if="orders.length > 0" #under="{ across }"><HeldOrders :orders="orders" :days="detail.days" :across="across" /></template>
      </BalanceChart>
    </section>

    <FixList v-if="detail.fixes.length > 0" class="helps" v-model="picks" :fixes="detail.fixes" :no-orders="detail.orders.length === 0" :disabled="locked || busy"><h3>{{ t('erp.shortages.helps') }}</h3></FixList>
  </article>
  <PaneFoot v-if="detail.shortage">
    <FixBar class="lead" :detail="detail" :behind="behind" :unanswered="unanswered" />
    <Button v-if="other" class="go" :disabled="locked || busy" @click="other.run?.()">{{ other.label }}</Button>
    <Button v-if="main" class="go" variant="primary" data-next :data-action="main.action" :to="main.to" :disabled="locked" :loading="busy" @click="main.run?.($event)">{{ main.label }}</Button>
  </PaneFoot>
  <PromiseDates v-model="promising" :orders="detail.orders" />
</template>

<style scoped>
.detail { display: grid; align-content: start; gap: var(--ui-space-4); min-width: 0; padding-block-end: var(--ui-space-5); container: part / inline-size; }
.detail:focus { outline: 0; }
.detail > * { min-width: 0; }
header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2) var(--ui-space-6); align-items: start; }
h3 { font-size: var(--ui-text-md); }
section > h3 { margin-block-end: var(--ui-space-2); }
dl { display: flex; gap: var(--ui-space-5); margin: 0; }
dt { color: var(--ui-muted); font-size: var(--ui-text-xs); }
dd { margin: 0; font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums lining-nums; }
.why:not(.covered) :deep(p) { display: inline; }
.why strong { color: var(--ui-danger); }
.says { display: grid; gap: var(--ui-space-2); }
.strain { display: flex; gap: var(--ui-space-1); margin: 0; color: var(--ui-warning-ink); }
.strain .ui-icon { flex: none; margin-block-start: 0.2em; }
.covered { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); }
.covered p { display: flex; align-items: center; gap: var(--ui-space-2); margin: 0; color: var(--ui-success-ink); font-weight: var(--ui-weight-medium); }
.lead { flex: 1 1 100%; }
.go { flex: 1 0 auto; }
@container ui-pane (min-width: 40rem) { .lead { flex: 1 1 16rem; } .go { flex: none; } }
/* On a phone the name of the part has the room; the sign stays, and so does its name for who cannot see it. */
@media (max-width: 30rem) { .to-stock { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } }
/* What helps stands beside what it is about: a tick shows its effect without a scroll, and the button is under it. */
@container ui-pane (min-width: 38rem) {
  .detail { grid-template-columns: minmax(0, 3fr) minmax(15.5rem, 2fr); column-gap: var(--ui-space-6); }
  .detail > :not(.days, .helps), .days:last-child { grid-column: 1 / -1; }
  .helps { align-self: start; }
}
@container ui-pane (min-width: 44rem) { .detail { grid-template-columns: minmax(0, 3fr) minmax(19rem, 2fr); column-gap: var(--ui-space-8); } }
@container part (max-width: 34rem) { header { grid-template-columns: minmax(0, 1fr); } }
</style>
