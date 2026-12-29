<script setup lang="ts">
// Both buildings as they stand. A search lights the places that hold it, a press says what lies there,
// and what lies there is moved by hand, by keys or in a dialog: always as much as fits.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import CellGrid, { type CellState } from '../../../../../ui/CellGrid/CellGrid.vue'
import { rowsOf, stepFrom } from '../../../../../ui/CellGrid/cells'
import FilterBar from '../../../../../ui/FilterBar/FilterBar.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import { useDrag, type StepKey } from '../../../../../ui/drag'
import { formatNumber } from '../../../../../ui/format'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useCommands } from '../commands'
import { places } from '../data/places'
import { useWords } from '../words'
import { live } from '../world'
import type { Arrival } from '../world/stockReads'
import CountStock from './CountStock.vue'
import MoveStock from './MoveStock.vue'
import PlaceCard from './PlaceCard.vue'
import { findIn, rackGroups, roomIn, type Held } from './racks'
import { travel } from './travel'

const props = defineProps<{ /** What the truck brings to a place tomorrow: its room is taken. */ coming: readonly Arrival[] }>()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const send = useCommands()

const bins = useLive(live.bins, () => ({ limit: 100 }))
const all = computed((): Held[] => places.map((place) => ({ ...place, bin: bins.data.value?.items.find((bin) => bin.id === place.id), coming: props.coming.filter(({ to }) => to === place.id) })))
const placeOf = (id: string | number | null | undefined): Held | undefined => all.value.find((place) => place.id === id)
const known = computed(() => bins.data.value !== undefined)
/** The racks stand there at once, what lies in them comes. */
const groups = computed(() => (bins.error.value && !known.value ? [] : rackGroups(all.value, known.value, { t, amount: words.value.quantity, figure: (value) => formatNumber(value, locale.value) })))
const states = computed((): CellState[] => [{ key: 'free', label: t('erp.stock.state.free') }, { key: 'inspection', label: t('erp.stock.state.inspection'), icon: 'clock', tone: 'warning' }, ...(all.value.some(({ bin, coming }) => bin === undefined && coming.length > 0) ? [{ key: 'coming', label: t('erp.stock.state.coming'), icon: 'truck' as const, tone: 'info' as const }] : []), { key: 'empty', label: t('erp.stock.state.empty') }])

const search = computed({
  get: () => (typeof route.query['search'] === 'string' ? route.query['search'] : ''),
  set: (text) => void router.replace({ query: { ...route.query, search: text || undefined } }),
})
const state = computed({
  get: () => (states.value.some(({ key }) => key === route.query['state']) ? String(route.query['state']) : null),
  set: (key) => void router.replace({ query: { ...route.query, state: key ?? undefined } }),
})
/** What the search and the state leave together. The racks fade by state on their own. */
const found = computed(() => findIn(all.value, search.value))
const hits = computed(() => {
  if (state.value === null) return found.value
  const cells = groups.value.flatMap((group) => group.cells.flatMap((cell) => (cell?.state === state.value ? cell.key : [])))
  return found.value?.filter((id) => cells.includes(id)) ?? cells
})

const open = ref<string | number | null>(null)
const grid = useTemplateRef<{ focus: (key: string) => void }>('grid')
/** As they stand, from the top left; what a search left out is not stepped to. */
const inOrder = computed(() => groups.value.flatMap((group) => group.cells.flatMap((cell) => cell?.key ?? [])).filter((id) => hits.value?.includes(id) ?? true))
// Closed again, the focus is where it was opened from.
watch(open, async (now, before) => {
  if (now !== null || before === null) return
  await nextTick()
  if (document.activeElement === document.body) grid.value?.focus(String(before))
})
const also = (place: Held): string[] => all.value.filter(({ id, bin }) => id !== place.id && bin !== undefined && bin.item === place.bin?.item).map(({ id }) => id)

// ---- moving ----
const accepts = (from: string, to: string): boolean => roomIn(all.value, from, to) > 0
const byTruck = (from: string, to: string): boolean => placeOf(from)?.warehouse !== placeOf(to)?.warehouse
const move = (from: string, to: string, quantity: number, onFailure?: 'throw'): Promise<boolean> => send('moveStock', { body: { from, to, quantity }, ...(byTruck(from, to) ? { says: 'sendStock' } : {}), ...(onFailure ? { onFailure } : {}) })
const moving = ref(false)
const plan = ref<{ from?: string; to?: string }>({})
function ask(given: { from?: string; to?: string }): void {
  plan.value = given
  moving.value = true
}
const cellAt = (id: string): Element | null => document.querySelector(`[data-page="stock"] [data-key="${id}"]`)
async function moveAsked(from: string, to: string, quantity: number): Promise<void> {
  const text = words.value.quantity(quantity, placeOf(from)!.bin!.unit)
  await move(from, to, quantity, 'throw')
  if (byTruck(from, to)) return
  travel(cellAt(from), cellAt(to), text)
  open.value = to
}
const drag = useDrag<string>({
  ghost: 'label',
  from: (id) => (placeOf(id)?.bin && !bins.error.value ? id : undefined),
  at: (x, y, lift) => {
    const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-key]')?.dataset['key']
    return id !== undefined && accepts(lift.ids[0], id) ? id : undefined
  },
  step: (key, lift) => next(key, lift.ids[0], lift.spot ?? lift.ids[0]),
  drop: ({ ids: [from], spot: to }) => {
    const bin = placeOf(from)!.bin!
    // Not all of it fits, or it is not what was lifted: how much goes is asked, and the place is there already.
    if (bin.quantity === inHand && roomIn(all.value, from, to) >= bin.quantity) return move(from, to, bin.quantity)
    ask({ from, to })
    return false
  },
  name: ([id]) => { const bin = placeOf(id)?.bin; return bin ? `${words.value.quantity(bin.quantity, bin.unit)} ${bin.name}` : '' },
  where: (spot) => t('erp.stock.dropped', { place: spot }),
})
/** The next place that way with room for it, or where it came from. */
function next(key: StepKey, from: string, at: string): string | undefined {
  const rows = rowsOf(groups.value, 1)
  // From the first or the last of a row or a rack it goes on inwards.
  const on = key === 'End' ? 'ArrowLeft' : key.startsWith('Arrow') ? key : 'ArrowRight'
  for (let place = stepFrom(rows, at, key); place !== undefined; place = stepFrom(rows, place.key, on)) if (place.key === from || accepts(from, place.key)) return place.key
  return at
}
const lifted = computed(() => drag.lift.value?.ids[0])
/** How much was there when it was lifted: what somebody else adds or takes meanwhile does not go along unseen. */
let inHand = 0
watch(lifted, (id) => { if (id !== undefined) inHand = placeOf(id)?.bin?.quantity ?? 0 }, { flush: 'sync' })
/** With something in the hand only the places with room for it stand out. */
const shown = computed(() => (lifted.value === undefined ? hits.value : all.value.map(({ id }) => id).filter((id) => id === lifted.value || accepts(lifted.value!, id))))
const attrsOf = ({ key }: { key: string }): Record<string, unknown> => (placeOf(key)?.bin === undefined ? {} : drag.item(key, { keys: true }))
const target = computed(() => (drag.lift.value?.moved ? drag.lift.value.spot : undefined))

const counting = ref(false)
const release = (bin: string): Promise<boolean> => send('releaseInspection', { body: { bin } })
const good = ({ bin }: Held): boolean => bin?.state === 'inspection' && (bin.measured === null || (bin.measured.value >= bin.measured.lower && bin.measured.value <= bin.measured.upper))
useShortcuts(() => t('erp.stock.title'), () => [
  { keys: '/', label: t('erp.stock.search'), run: () => document.querySelector<HTMLInputElement>('[data-page="stock"] input[type="search"]')?.focus() },
  { keys: 'm', label: t('erp.stock.keyMove'), when: placeOf(open.value)?.bin !== undefined, run: () => ask({ from: String(open.value) }) },
])
</script>

<template>
  <DetailDrawer v-model="open" :ids="inOrder" :item="placeOf(open)" :title="(place) => [place.id, place.bin?.name].filter(Boolean).join(', ')" :gone="t('erp.stock.noPlace', { place: open })" sync-query>
    <template #list>
      <div class="map" :data-lifts="lifted !== undefined || undefined">
        <FilterBar v-model:search="search" searchable :search-label="t('erp.stock.search')" />
        <Skeleton v-if="!known && !bins.error.value" width="min(100%, 26rem)" height="var(--ui-control-h-sm)" />
        <CellGrid ref="grid" v-model:state="state" :model-value="open === null ? null : String(open)" :label="t('erp.stock.rack')" :groups="groups" :states="known ? states : []" size="lg" :found="shown" :cell-attrs="attrsOf" :target="target" :names="open === null"
          :loading="bins.loading.value" :error="bins.error.value && t('erp.stock.failed')" @update:model-value="open = $event" @retry="bins.retry" />
        <p v-if="known && hits?.length === 0" class="nothing">{{ found?.length === 0 ? t('erp.stock.nothing', { search }) : t('erp.stock.nothingSo', { search, state: states.find(({ key }) => key === state)?.label }) }} <Button size="sm" @click="found?.length === 0 ? search = '' : state = null">{{ t(found?.length === 0 ? 'erp.stock.clear' : 'erp.stock.allStates') }}</Button></p>
        <drag.Words />
      </div>
    </template>
    <template #default="{ item }"><PlaceCard :key="item.id" :place="item" :known="known" :error="bins.error.value !== undefined" :also="also(item)" @retry="bins.retry" /></template>
    <template v-if="known" #actions="{ item }">
      <template v-if="!item.bin">
        <Button v-if="item.coming.length === 0" @click="counting = true">{{ t('erp.stock.foundHere') }}</Button>
        <Button v-if="item.coming.length === 0" variant="primary" @click="ask({ to: item.id })">{{ t('erp.stock.putHere') }}</Button>
      </template>
      <template v-else>
        <Button @click="counting = true">{{ t('erp.stock.count') }}</Button>
        <Button @click="ask({ from: item.id })">{{ t('erp.stock.move') }}</Button>
        <Button v-if="good(item)" variant="primary" data-action="releaseInspection" @click="release(item.id)">{{ t('erp.stock.release') }}</Button>
      </template>
    </template>
  </DetailDrawer>
  <MoveStock v-model="moving" :places="all" :from="plan.from" :to="plan.to" :move="moveAsked" />
  <CountStock v-if="placeOf(open)" v-model="counting" :place="placeOf(open)!" />
</template>

<style scoped>
.map { display: grid; gap: var(--ui-space-4); align-content: start; }
/* Those with room stand out; how many they are is no result of a search, and nothing moves under the finger. */
.map[data-lifts] :deep(.ui-cell-grid__found) { width: 0; height: 0; overflow: hidden; }
.nothing { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); margin: 0; color: var(--ui-muted); }
</style>
<style>
/* On its way over the page, from one place to the other (travel.ts). */
.stock-travels { position: fixed; z-index: var(--ui-z-toast, 50); display: grid; place-items: center; border: var(--ui-border-width) solid var(--ui-accent); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-ink); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); pointer-events: none; }
</style>
