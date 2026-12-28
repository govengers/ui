<script setup lang="ts">
// MosaicDashboard recipe (D126): unlike tiles on one grid, each with one sentence and what it speaks of.
// One is large, in the chrome colours, and holds the work of the day. The page reads, the tiles show: to
// make it yours, put another tile in the place of one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveConnection, useLiveList } from '@/api/vue'
// In a project: import { calls, live, type CustomersFilter } from '@/api/api'
import { calls, live, type CustomersFilter } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Page from '../../ui/Page/Page.vue'
import { useAgentAction } from '../../ui/agent/registry'
import { calendarRange, rangeToConditions } from '../../ui/blocks/RangePicker/range'
import { useFailure } from '../../ui/failure'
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
const paid = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'paid' } }, sort: ['paidAt'], limit: 5, mode: 'cursor' })
const open = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, sort: ['dueAt'], limit: 5, mode: 'cursor' })
const sums = useLive(live.ordersWaiting)
const months = useLive(live.ordersPerMonth)
const arrivals = useLiveList(live.customers, { filter: { where: { and: rangeToConditions('createdAt', calendarRange('thisMonth')) } } as CustomersFilter, sort: ['-createdAt'], limit: 12 })
const largest = useLiveList(live.customers, { filter: { where: { field: 'revenue', op: 'gt', value: 0 } }, sort: ['-revenue'], limit: 7 })
/** Nobody ever ordered: another sentence than "nothing to ship". */
const blank = computed(() => months.data.value?.every(({ orders }) => orders === 0) ?? false)

/** With nothing to ship there is none to show: the block with the drawing of the look says so. */
const Lead = computed(() => (paid.total.value === 0 ? ToShip : pictures ? ToShipPlaces : arrange === 'next' ? ToShipNext : ToShip))

const reads = [paid, open, sums, months, arrivals, largest]
const { failure, trying } = useFailure(...reads)
const stale = computed(() => reads.some((read) => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined) read.retry()
}

useAgentAction(shipOrders, (params) => connection.value.call(calls.shipOrders, {}, { ids: String(params['ids']).split(',').map((id) => id.trim()) }))
</script>

<template>
  <Page data-page="home.dashboard">
    <Banner v-if="failure" variant="danger">
      {{ t('home.mosaic.failed') }}
      <template #action><Button size="sm" :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>
    <Badge v-else-if="stale" variant="warning" dot>{{ t('ui.stale') }}</Badge>

    <!-- No PageHeader: the sentence of the large tile is the h1. -->
    <div class="mosaic" data-panes>
      <div class="mosaic__grid" data-panes :data-arrange="arrange">
        <component :is="Lead" class="mosaic__lead" :orders="paid" :blank="blank" />
        <MonthSoFar :months="months.data.value" :loading="months.loading.value" :failed="months.error.value !== undefined" />
        <Arrivals :customers="arrivals" />
        <Waiting class="mosaic__wide" :orders="open" :sums="sums.data.value" :blank="blank" />
        <Largest class="mosaic__wide" :customers="largest" />
      </div>
    </div>
  </Page>
</template>

<style scoped>
/* The page's own width decides, not the screen's: the same beside a sidebar, a dock or in a frame. */
.mosaic { container: mosaic / inline-size; }
.mosaic__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-grid-gap); background: var(--ui-grid-line); }
.mosaic__grid > * { grid-column: 1 / -1; }
@container (min-width: 40rem) { .mosaic__grid > :not(.mosaic__lead, .mosaic__wide) { grid-column: span 1; } }
@container (min-width: 56rem) {
  .mosaic__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .mosaic__grid > .mosaic__lead { grid-column: span 3; grid-row: span 2; }
  .mosaic__grid > .mosaic__wide { grid-column: span 2; }
  /* The one job has the width, and beside the money that is waited for the other three stand in two rows. */
  .mosaic__grid[data-arrange="next"] > .mosaic__lead { grid-column: 1 / -1; grid-row: auto; }
  .mosaic__grid[data-arrange="next"] > .mosaic__lead ~ .mosaic__wide:not(:last-child) { grid-column: 3 / -1; grid-row: 2 / span 2; }
}
</style>
