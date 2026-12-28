<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import type { LiveConnection } from '@/api/runtime'
import Board from './Board.vue'
import type { BoardColumn, CardFact, CardFacts, Placement } from './board'
import { calls, InShop, live, openShop, type Repair, type Stage } from './workshop'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Toast from '../../Toast/Toast.vue'
import { formatDate, formatNumber } from '../../format'

const { locale } = useI18n()
const columns: BoardColumn[] = [
  { key: 'in', label: 'Brought in' },
  { key: 'parts', label: 'Waiting for parts' },
  { key: 'stand', label: 'On the stand', limit: 3 },
  { key: 'ride', label: 'Test ride' },
  { key: 'ready', label: 'Ready to collect', cap: 4 },
]
const titleOf = (repair: Repair) => repair.bike
/** Where the order is the server's, only the column is told. */
const passOn = (repair: Repair, { column }: Placement) => ({ parameters: { id: repair.id }, body: { stage: column as Stage } })
const moveArgs = (repair: Repair, { column, rank }: Placement) => ({ parameters: { id: repair.id }, body: { stage: column as Stage, rank } })
const hours = (count: number) => `${formatNumber(count, locale.value)} h`
/** "56.25+ h": nobody has said yet how long some of them take. */
const work = (repairs: Repair[]) => {
  const known = repairs.reduce((sum, repair) => sum + (repair.hours ?? 0), 0)
  return repairs.some((repair) => repair.hours === null) ? `${formatNumber(known, locale.value)}+ h` : hours(known)
}

/** "tomorrow", "Thu", and what must be seen: "today", and in red "1 day late". */
function dueOf(due: string): CardFact {
  const days = Math.round((new Date(due).setHours(12) - new Date().setHours(12)) / 86_400_000)
  if (days < 0) return { text: `${new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(-days)} late`, tone: 'danger' }
  if (days < 2) return { text: new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' }).format(days, 'day'), tone: days === 0 ? 'warning' : undefined }
  return { text: new Intl.DateTimeFormat(locale.value, { weekday: 'short' }).format(new Date(due)) }
}
const facts = (repair: Repair): CardFacts => ({
  id: repair.number,
  note: repair.waits ? { text: repair.waits, icon: 'clock' } : undefined,
  facts: [repair.due && repair.stage !== 'ready' ? dueOf(repair.due) : undefined, repair.hours === null ? undefined : hours(repair.hours)],
  person: repair.mechanic ?? undefined,
})
const write = (connection: LiveConnection) => (title: string, { column, rank }: Placement) => connection.call(calls.createRepair, {}, { bike: title, stage: column as Stage, rank })

// The stage of the site has a host for toasts already, the demo alone has none.
const alone = !new URLSearchParams(location.search).has('example')

const today = openShop()

// A card is opened through the address, so a reload and Back bring it again.
const morning = openShop()
const route = useRoute()
const opened = computed(() => (typeof route.query['repair'] === 'string' ? route.query['repair'] : 'r-1184'))
const repair = computed(() => morning.store.tables.repairs.find(({ id }) => id === opened.value))
// Somebody else works, too: the e-bike goes from the stand to its test ride, and the next one comes up.
const steps: [id: string, stage: Stage, rank: number][] = [['r-1187', 'ride', 512], ['r-1192', 'stand', 512], ['r-1194', 'stand', 4096]]
const step = ref(0)
function goOn() {
  const [id, stage, rank] = steps[step.value]!
  morning.store.update('repairs', id, { stage, rank })
  step.value += 1
}

const rush = openShop('rush')
const long: BoardColumn[] = columns.map((column) => ({ ...column, cap: undefined }))

const folded = ref(['parts', 'ready'])
const compact = openShop()

const still = openShop()
const empty = openShop('none')
const broken = openShop()
broken.show('error')
const few = columns.slice(0, 4)
</script>

<template>
  <section>
    <h2>The repairs of a bicycle workshop, from the door to the collection</h2>
    <InShop v-slot="{ connection }" :shop="today" history>
      <Board
        :target="live.repairs" :columns="columns" column-field="stage" rank-field="rank" :item-label="titleOf" :card-facts="facts"
        :move="calls.moveRepair" :move-args="moveArgs" :sum="work" :create="write(connection)" create-label="New repair" label="Repairs"
      />
    </InShop>
    <Toast v-if="alone" />
  </section>
  <section>
    <h2>One repair open beside the board, while somebody else goes on</h2>
    <div class="beside">
      <InShop :shop="morning">
        <Board
          :target="live.repairs" :columns="[columns[0]!, columns[2]!, columns[3]!]" column-field="stage" rank-field="rank" :item-label="titleOf" :card-facts="facts"
          :card-to="({ id }) => ({ query: { ...route.query, repair: id } })" :current="opened" :move="calls.moveRepair" :move-args="moveArgs" label="Repairs on the way"
        />
      </InShop>
      <aside v-if="repair" class="repair">
        <h3>{{ repair.bike }}</h3>
        <dl>
          <div><dt>Number</dt><dd>{{ repair.number }}</dd></div>
          <div><dt>Stands at</dt><dd>{{ columns.find(({ key }) => key === repair!.stage)?.label }}</dd></div>
          <div><dt>Promised for</dt><dd>{{ repair.due ? formatDate(repair.due, locale) : 'not said yet' }}</dd></div>
          <div><dt>Work</dt><dd>{{ repair.hours === null ? 'nobody has looked yet' : hours(repair.hours) }}</dd></div>
          <div><dt>Mechanic</dt><dd>{{ repair.mechanic ?? 'nobody yet' }}</dd></div>
        </dl>
        <Button v-if="step < steps.length" size="sm" @click="goOn">Let Jonna go on</Button>
      </aside>
    </div>
  </section>
  <section>
    <h2>The week before Easter: two hundred bicycles</h2>
    <InShop :shop="rush">
      <Board
        :target="live.repairs" :limit="300" :columns="long" column-field="stage" rank-field="rank" :item-label="titleOf" :card-facts="facts"
        :move="calls.moveRepair" :move-args="moveArgs" :sum="work" label="Repairs before Easter"
      />
    </InShop>
  </section>
  <section>
    <h2>Cards of your own, by the day they are promised for, and two columns folded</h2>
    <InShop :shop="compact">
      <Board
        v-model:folded="folded" :target="live.repairs" :sort="['due']" :columns="columns" column-field="stage" :item-label="titleOf"
        :move="calls.moveRepair" :move-args="passOn" label="Repairs, one line each"
      >
        <template #card="{ item }">
          <p class="line"><span class="bike">{{ item.bike }}</span><time v-if="item.due && item.stage !== 'ready'" :datetime="item.due" :class="{ late: dueOf(item.due).tone === 'danger' }">{{ dueOf(item.due).text }}</time><Avatar v-if="item.mechanic" :name="item.mechanic" size="sm" /></p>
        </template>
        <template #empty="{ column }">Nothing in “{{ column.label }}”.</template>
      </Board>
    </InShop>
  </section>
  <section>
    <h2>While it loads</h2>
    <InShop :shop="still" silent><Board :target="live.repairs" :columns="few" column-field="stage" rank-field="rank" :item-label="titleOf" :move="calls.moveRepair" :move-args="moveArgs" label="Loading" /></InShop>
  </section>
  <section>
    <h2>Without a card, and when it could not be read</h2>
    <div class="states">
      <InShop v-slot="{ connection }" :shop="empty">
        <Board :target="live.repairs" :columns="few" column-field="stage" rank-field="rank" :item-label="titleOf" :card-facts="facts" :move="calls.moveRepair" :move-args="moveArgs" :create="write(connection)" create-label="New repair" label="Empty">
          <template #none="{ create }"><EmptyState kind="first-use" title="No bicycle in the workshop" description="A repair stands here from the moment the bicycle is handed over."><template #action><Button variant="primary" @click="create">New repair</Button></template></EmptyState></template>
        </Board>
      </InShop>
      <InShop :shop="broken"><Board :target="live.repairs" :columns="few" column-field="stage" rank-field="rank" :item-label="titleOf" :move="calls.moveRepair" :move-args="moveArgs" label="Not read" /></InShop>
    </div>
  </section>
</template>

<style scoped>
.beside { display: grid; grid-template-columns: minmax(0, 1fr) 16rem; gap: var(--ui-space-6); align-items: start; }
.repair { display: grid; gap: var(--ui-space-4); justify-items: start; }
.repair h3 { font-size: var(--ui-text-lg); }
.repair dl { display: grid; gap: var(--ui-space-2); width: 100%; margin: 0; font-size: var(--ui-text-sm); }
.repair dl > div { display: flex; justify-content: space-between; gap: var(--ui-space-3); }
.repair dt { color: var(--ui-muted); }
.repair dd { margin: 0; unicode-bidi: plaintext; }
.line { display: flex; align-items: center; gap: var(--ui-space-2); min-height: 1.75rem; }
.bike { flex: 1; min-width: 0; }
.line time { flex: none; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.line .late { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
.states { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--ui-space-8); }
@media (max-width: 48rem) { .beside { grid-template-columns: minmax(0, 1fr); } }
</style>
