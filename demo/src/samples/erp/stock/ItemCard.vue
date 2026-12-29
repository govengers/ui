<script setup lang="ts">
// One item: does it last, where does it lie, and what comes and goes, with what is left after each.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import RecordHistory from '../RecordHistory.vue'
import RecordLink from '../RecordLink.vue'
import BalanceChart from '../shortages/BalanceChart.vue'
import { shortageRoute } from '../records'
import { useWords } from '../words'
import { live, type FilterOf } from '../world'
import type { ItemRow } from '../world/rows'
import { isMadeToOrder } from './outlook'

const props = defineProps<{ item: ItemRow }>()
const { t } = useI18n()
const words = useWords()
const card = useLive(live.stockCard, () => ({ item: props.item.id }))
/** While the next one is on its way the one before is not it. */
const shown = computed(() => (card.data.value?.item === props.item.id ? card.data.value : undefined))
const bins = useLive(live.bins, () => ({ filter: { where: { and: [{ field: 'item', op: 'eq' as const, value: props.item.id }] } } as FilterOf<'bins'>, limit: 20 }))
const lead = computed(() => {
  const { lastsUntil, lowFrom, outlook } = props.item
  if (outlook[0] === 'short') return { text: t('erp.stock.sayNone'), short: true }
  if (lastsUntil !== null) return { text: words.value.say('erp.stock.sayShort', { day: lastsUntil }), short: true }
  if (isMadeToOrder(props.item)) return { text: t('erp.stock.sayMade'), short: false }
  if (lowFrom === null) return { text: t('erp.stock.sayEnough'), short: false }
  return { text: outlook[0] === 'low' ? t('erp.stock.sayLowNow') : words.value.say('erp.stock.sayLow', { day: lowFrom }), short: false }
})
const amount = (value: number): string => words.value.quantity(value, props.item.unit)
/** Of what is in stock, what nobody can take today: it lies in the other building, or waits for its release. */
const away = computed(() => {
  const own = bins.data.value?.items ?? []
  const of = (which: (bin: (typeof own)[number]) => boolean): number => Math.round(own.filter(which).reduce((sum, bin) => sum + bin.quantity, 0) * 100) / 100
  const [inspection, dockside] = [of((bin) => bin.state === 'inspection'), of((bin) => bin.state !== 'inspection' && bin.warehouse === 'dockside')]
  return [...(dockside > 0 ? [t('erp.stock.ofItDockside', { quantity: amount(dockside) })] : []), ...(inspection > 0 ? [t('erp.stock.ofItInspection', { quantity: amount(inspection) })] : [])]
})
const columns = computed((): TableColumn[] => [
  { key: 'day', label: t('erp.stock.day') }, { key: 'who', label: t('erp.stock.what'), phone: 'title' },
  { key: 'quantity', label: t('erp.stock.change'), align: 'end', phone: 'figure' }, { key: 'left', label: t('erp.stock.left'), align: 'end', phone: 'detail' },
])
const moves = computed(() => (shown.value?.moves ?? []).map((move, index) => ({ ...move, key: index })))
const facts = computed((): Description[] => {
  const { safety, supplier, lead: days, perBin } = shown.value!
  return [
    ...(safety > 0 ? [{ key: 'safety', label: t('erp.stock.safety'), value: amount(safety) }] : []),
    { key: 'supplier', label: t('erp.stock.supplier'), value: supplier ?? t('erp.stock.made') },
    ...(days === null ? [] : [{ key: 'lead', label: t('erp.stock.lead'), value: t('erp.stock.leadDays', { n: days }, days) }]),
    { key: 'perBin', label: t('erp.stock.perBin'), value: amount(perBin) }, { key: 'value', label: t('erp.stock.value'), value: words.value.money(props.item.value) },
  ]
})
</script>

<template>
  <div class="card">
    <section class="lead">
      <p><strong :data-short="lead.short || undefined">{{ lead.text }}</strong> {{ t('erp.stock.reservedOf', { stock: amount(item.inStock), reserved: amount(item.reserved), order: amount(item.onOrder) }) }}{{ [''].concat(away).join(' ') }}</p>
      <Button v-if="lead.short && !item.made" size="sm" :to="shortageRoute(item.id)">{{ t('erp.why.help') }}</Button>
      <Button v-else-if="shown?.proposed" size="sm" to="/purchasing">{{ t('erp.act.openProposal') }}</Button>
    </section>

    <section v-if="item.places.length > 0">
      <h3>{{ t('erp.stock.where') }}</h3>
      <ul>
        <li v-for="bin in bins.data.value?.items ?? []" :key="bin.id"><RecordLink :id="bin.id" /><span class="note">{{ bin.state === 'inspection' ? t('erp.stock.state.inspection') : bin.warehouse === 'dockside' ? t('erp.stock.dockside', { aisle: bin.aisle }) : '' }}</span><span>{{ amount(bin.quantity) }}</span></li>
      </ul>
      <p v-if="bins.error.value && !bins.data.value" class="note">{{ t('erp.stock.failed') }} <Button size="sm" @click="bins.retry">{{ t('ui.retry') }}</Button></p>
      <Skeleton v-else-if="!bins.data.value" :lines="item.places.length" />
    </section>

    <EmptyState v-if="card.error.value && !shown" kind="failed" :title="t('erp.stock.failed')"><template #action><Button size="sm" @click="card.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <Skeleton v-else-if="!shown" :lines="8" />
    <template v-else>
      <section><h3>{{ t('erp.stock.balance') }}</h3><BalanceChart :detail="{ ...shown, draft: null }" /></section>
      <section>
        <h3>{{ t('erp.stock.moves') }}</h3>
        <Table v-if="moves.length > 0" :columns="columns" :rows="moves" row-key="key" :caption="t('erp.stock.moves')" frameless>
          <template #cell-day="{ row }">{{ words.day(row.day) }}</template>
          <template #cell-who="{ row }"><span class="who"><RecordLink :id="row.id" /><span class="note">{{ row.who }}</span></span></template>
          <template #cell-quantity="{ row }"><span :class="{ comes: row.quantity > 0 }">{{ row.quantity > 0 ? '+' : '' }}{{ amount(row.quantity) }}</span></template>
          <template #cell-left="{ row }"><span :class="{ short: row.left < 0 }">{{ amount(row.left) }}</span></template>
        </Table>
        <p v-else class="note">{{ t('erp.stock.noMoves') }}</p>
      </section>
      <DescriptionList :items="facts" :columns="1" />
    </template>
    <section><h3>{{ t('erp.history.title') }}</h3><RecordHistory :id="item.id" /></section>
  </div>
</template>

<style scoped>
.card { display: grid; gap: var(--ui-space-6); }
.card > * { min-width: 0; }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); }
p { margin: 0; }
.lead { display: grid; gap: var(--ui-space-3); justify-items: start; }
.lead strong { display: block; font-size: var(--ui-text-lg); }
.lead strong[data-short], .short { color: var(--ui-danger); }
ul { margin: 0; padding: 0; list-style: none; }
/* The whole line leads to the place. */
li { position: relative; display: grid; grid-template-columns: 5rem minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-touch-min); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-variant-numeric: tabular-nums lining-nums; }
li :deep(.record)::after { content: ""; position: absolute; inset: 0; }
.note { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.who { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
/* Its text stands in line with everything else. */
.comes { color: var(--ui-success-ink); }
</style>
