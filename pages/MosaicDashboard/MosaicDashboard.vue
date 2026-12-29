<script setup lang="ts">
// MosaicDashboard recipe (D126): unlike tiles on one grid, each with one sentence and what it speaks of.
// One is large, in the chrome colours, and holds the work of the day. The page reads, the tiles show: to
// make it yours, put another tile in the place of one.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveConnection, useLiveList } from '@/api/vue'
// In a project: import { calls, live, type CustomersFilter } from '@/api/api'
import { calls, live, type CustomersFilter } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import { useAgentAction } from '../../ui/agent/registry'
import { calendarRange, rangeToConditions } from '../../ui/blocks/RangePicker/range'
import { dayOf } from '../../ui/dates'
import { useFailure } from '../../ui/failure'
import { useNow } from '../../ui/now'
import { shipOrders } from './actions'
import Arrivals from './Arrivals.vue'
import Largest from './Largest.vue'
import { messages } from './messages'
import MonthSoFar from './MonthSoFar.vue'
import ToShip from './ToShip.vue'
import ToShipNext from './ToShipNext.vue'
import ToShipPlaces from './ToShipPlaces.vue'
import Waiting from './Waiting.vue'

const { arrange = 'rows', pictures = false } = defineProps<{
  /** `rows`: what is to be done, one under the other. `next`: one at a time, large enough to be read from a step away, over the whole width. */
  arrange?: 'rows' | 'next' | undefined
  /** The work of the day as pictures of the places, on the page itself: where most customers have one. */
  pictures?: boolean | undefined
}>()
const { t } = useI18n({ useScope: 'global', messages })
const connection = useLiveConnection()

// A few rows of each list, the most urgent first; its total counts them all. The server adds up (D117).
/** Nothing is shipped to a customer on hold. */
const paid = useLiveList(live.orders, { filter: { where: { and: [{ field: 'status', op: 'eq', value: 'paid' }, { field: 'held', op: 'eq', value: false }] } }, sort: ['paidAt'], limit: 5, mode: 'cursor' })
// With one job at a time its tile is as high as three others together: there is room for two more.
const open = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, sort: ['dueAt'], limit: arrange === 'next' ? 7 : 5, mode: 'cursor' })
const sums = useLive(live.ordersWaiting)
const months = useLive(live.ordersPerMonth)
// The month goes on while the page stands open, and with it what "new" means. As many as the faces can be opened to.
const now = useNow()
const today = computed(() => dayOf(now.value))
const sinceTheFirst = (): CustomersFilter => ({ where: { and: rangeToConditions('createdAt', calendarRange('thisMonth', today.value)) } }) as CustomersFilter
const arrivals = useLiveList(live.customers, { filter: sinceTheFirst(), sort: ['-createdAt'], limit: 50 })
watch(() => today.value.slice(0, 7), () => { arrivals.filter.value = sinceTheFirst() })
const largest = useLiveList(live.customers, { filter: { where: { field: 'revenue', op: 'gt', value: 0 } }, sort: ['-revenue'], limit: 7 })
const all = useLive(live.ordersSum)
/** Nobody ever ordered: one tile says so and what to do, instead of each its own nothing. */
const blank = computed(() => all.data.value?.orders === 0)

/** A parcel is still in hand at the bench. */
const holds = ref(false)
/** With nothing to ship there is none to show: the block with the drawing of the look says so. */
const Lead = computed(() => (paid.total.value === 0 && !(arrange === 'next' && holds.value) ? ToShip : pictures ? ToShipPlaces : arrange === 'next' ? ToShipNext : ToShip))

const reads = [paid, open, sums, all, months, arrivals, largest]
const { failure, trying } = useFailure(...reads)
/** A sum from before a failure is none: the rows have gone on without it. */
const { failure: unsummed } = useFailure(sums)
const none = computed(() => [sums, all, months].every(({ data }) => data.value === undefined) && [paid, open, arrivals, largest].every(({ total }) => total.value === undefined))
/** Nothing came at all: one notice and one Retry, not one in each tile, and it stays while Retry is on its way. */
const nothing = computed<boolean>((before) => none.value && failure.value !== undefined && (before === true || reads.every(({ error }) => error.value !== undefined)))
const stale = computed(() => reads.some((read) => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined) read.retry()
}

useAgentAction(shipOrders, (params) => connection.value.call(calls.shipOrders, {}, { ids: String(params['ids']).split(',').map((id) => id.trim()) }))
</script>

<template>
  <Page data-page="home.dashboard">
    <EmptyState v-if="nothing" kind="failed" page :title="t('home.mosaic.unread')"><template #action><Button data-action="retry" :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <Banner v-else-if="failure" variant="danger">
      {{ t('home.mosaic.failed') }}
      <template #action><Button size="sm" :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>
    <Badge v-else-if="stale" variant="warning" dot>{{ t('ui.stale') }}</Badge>

    <!-- No PageHeader: the sentence of the large tile is the h1. -->
    <div v-if="!nothing" class="mosaic" data-panes>
      <div class="mosaic__grid" data-panes :data-arrange="arrange">
        <component :is="Lead" class="mosaic__lead" :orders="paid" :blank="blank" v-on="arrange === 'next' ? { holds: (is: boolean) => { holds = is } } : {}" />
        <!-- In the order in which they matter: so they stand on a phone. -->
        <Waiting v-if="!blank" class="mosaic__wide" :orders="open" :sums="unsummed ? undefined : sums.data.value" :unread="unsummed !== undefined" />
        <MonthSoFar v-if="!blank" :months="months.data.value" :loading="months.loading.value" :failed="months.error.value !== undefined" />
        <Arrivals v-if="!blank || arrivals.total.value" :customers="arrivals" :pictures="pictures" />
        <Largest v-if="!blank" class="mosaic__wide" :customers="largest" :ranked="!pictures" />
      </div>
    </div>
  </Page>
</template>

<style scoped>
/* The page's own width decides, not the screen's: the same beside a sidebar, a dock or in a frame. */
.mosaic { container: mosaic / inline-size; }
/* Dense: the small tiles go beside the lead, into the place the wide one before them left. */
.mosaic__grid { display: grid; grid-auto-flow: dense; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-grid-gap); background: var(--ui-grid-line); }
.mosaic__grid > * { grid-column: 1 / -1; }
@container (min-width: 40rem) { .mosaic__grid > :not(.mosaic__lead, .mosaic__wide) { grid-column: span 1; } }
@container (min-width: 56rem) {
  .mosaic__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .mosaic__grid > .mosaic__lead { grid-column: span 3; grid-row: span 2; }
  .mosaic__grid > .mosaic__wide { grid-column: span 2; }
  /* The one job has the width, and beside the money that is waited for the other three stand in two rows. */
  .mosaic__grid[data-arrange="next"] > .mosaic__lead { grid-column: 1 / -1; grid-row: auto; }
  .mosaic__grid[data-arrange="next"] > .mosaic__lead ~ .mosaic__wide:not(:last-child) { grid-column: 3 / -1; grid-row: 2 / span 2; }
  .mosaic__grid > .mosaic__lead:last-child { grid-column: 1 / -1; }
}
/* Before the first order there are the lead and who is new, at most. */
@container (min-width: 40rem) and (max-width: 55.99rem) { .mosaic__grid > .mosaic__lead + :last-child { grid-column: 1 / -1; } }
/* A tile stands on one sheet: of one that is torn, the browser prints the rest over the next tile. */
@media print { .mosaic__grid > * { break-inside: avoid; } }
</style>
