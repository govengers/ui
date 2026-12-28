<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import EmptyState from './EmptyState.vue'

const examples = [
  { what: 'Rent, workshop Kiel', when: 'on the 1st', amount: '€1,840.00' },
  { what: 'Maintenance, 3 lifts', when: 'every quarter', amount: '€612.50' },
  { what: 'Licence, plan reader', when: 'every year in March', amount: '€228.00' },
  { what: 'Cleaning, hall 2', when: 'every second Friday', amount: '€145.00' },
]
/** The ones there are: none, until the first is made. */
const recurring = ref<typeof examples>([])
const add = () => { recurring.value = [...recurring.value, examples[recurring.value.length % examples.length]!] }
/** With the last one its own Button goes, and the focus on to the next step. */
async function removeLast(): Promise<void> {
  const back = rememberFocus()
  recurring.value = recurring.value.slice(0, -1)
  await nextTick()
  back()
}

const open = [
  { number: '2026-0417', customer: 'Halvorsen Timber', due: 'Dec 14', is: ['Overdue', 'Norway'] },
  { number: '2026-0422', customer: 'Okafor and Sons', due: 'Dec 21', is: ['Overdue', 'Ireland'] },
  { number: '2026-0431', customer: 'Lindqvist Boats', due: 'Jan 4', is: ['Sweden'] },
]
const search = ref('hansen')
const filters = ref(['Overdue', 'Denmark'])
const found = computed(() => open.filter(({ number, customer, is }) => `${number} ${customer}`.toLowerCase().includes(search.value.trim().toLowerCase()) && filters.value.every(filter => is.includes(filter))))
const said = computed(() => (found.value.length === 1 ? '1 invoice' : `${found.value.length} invoices`))

const asked = ref(false)

// The bank does not answer the second time either, and says so; the third time it does.
const movements = [{ who: 'Halvorsen Timber', amount: '€4,218.60' }, { who: 'Harbour office Kiel', amount: '−€312.00' }]
const tries = ref(1)
const trying = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function tryAgain(): void {
  trying.value = true
  timer = setTimeout(() => { trying.value = false; tries.value += 1 }, 1200)
}
onBeforeUnmount(() => clearTimeout(timer))

// The address says which invoice is meant, so the way back works.
const route = useRoute()
const at = (invoice?: string) => ({ query: { ...route.query, invoice } })
const wanted = computed(() => String(route.query['invoice'] ?? '2026-0471'))
const shown = computed(() => open.filter(({ number }) => wanted.value === 'all' || wanted.value === number))
const digits = (number: string) => [...number].sort().join('')
/** The one with the same digits in another order. */
const near = computed(() => open.find(({ number }) => digits(number) === digits(wanted.value))?.number)

const long = ref('Donaudampfschifffahrtsgesellschaftskapitänswitwenrente 2026 Nachzahlung')
</script>

<template>
  <section>
    <h2>The first time: what will stand here, and how to begin</h2>
    <Card :title="recurring.length ? 'Recurring invoices' : undefined">
      <EmptyState v-if="recurring.length === 0" kind="first-use" title="No recurring invoices yet" description="Write an invoice once, and it goes out by itself on the days you choose: rent, maintenance, licences.">
        <template #action>
          <Button variant="primary" data-action="createRecurringInvoice" @click="add"><template #icon><Icon name="plus" /></template>New recurring invoice</Button>
        </template>
        <template #preview>
          <table class="example">
            <caption>An example</caption>
            <tbody><tr v-for="each in examples" :key="each.what"><td>{{ each.what }}<small>{{ each.when }}</small></td><td>{{ each.amount }}</td></tr></tbody>
          </table>
        </template>
      </EmptyState>
      <div v-else class="search">
        <table class="example" data-made>
          <tbody><tr v-for="(each, index) in recurring" :key="index"><td>{{ each.what }}<small>{{ each.when }}</small></td><td>{{ each.amount }}</td></tr></tbody>
        </table>
        <div class="narrowing">
          <Button data-action="createRecurringInvoice" @click="add"><template #icon><Icon name="plus" /></template>New recurring invoice</Button>
          <Button variant="ghost" data-action="deleteRecurringInvoice" @click="removeLast">Delete the last one</Button>
        </div>
      </div>
    </Card>
  </section>
  <section>
    <h2>Nothing matches: it names what narrows the list</h2>
    <Card>
      <div class="search">
        <div class="narrowing">
          <Input v-model="search" type="search" name="q" aria-label="Search open invoices"><template #prefix><Icon name="search" /></template></Input>
          <Badge v-for="filter in filters" :key="filter" removable @remove="filters = filters.filter(other => other !== filter)">{{ filter }}</Badge>
        </div>
        <span class="ui-visually-hidden" role="status">{{ said }}</span>
        <EmptyState v-if="found.length === 0" :query="search" :filters="filters">
          <template #action>
            <Button v-if="search" @click="search = ''">Clear search</Button>
            <Button v-else @click="filters = []">Clear filters</Button>
          </template>
        </EmptyState>
        <table v-else class="rows">
          <tbody><tr v-for="each in found" :key="each.number"><td>{{ each.number }}</td><td>{{ each.customer }}</td><td>{{ each.due }}</td></tr></tbody>
        </table>
      </div>
    </Card>
  </section>
  <section>
    <h2>Not for this person, and not loaded</h2>
    <div class="two">
      <Card title="Salaries">
        <EmptyState kind="no-access" title="Only payroll sees salaries" :description="asked ? 'You asked Jana Behrens. It opens here as soon as she says yes.' : 'Jana Behrens manages who belongs to it.'">
          <template #action><Button v-if="!asked" data-action="requestAccess" @click="asked = true">Ask Jana for access</Button><Button v-else @click="asked = false">Withdraw the request</Button></template>
        </EmptyState>
        <span class="ui-visually-hidden" role="status">{{ asked ? 'Your request went to Jana Behrens.' : '' }}</span>
      </Card>
      <Card title="Bank movements">
        <EmptyState v-if="tries < 3" kind="failed" :title="tries === 1 ? 'The bank did not answer' : 'Still no answer from the bank'" description="Movements up to Dec 27, 18:05 are already booked and safe.">
          <template #action><Button :loading="trying" @click="tryAgain">Try again</Button></template>
        </EmptyState>
        <table v-else class="rows">
          <tbody><tr v-for="each in movements" :key="each.who"><td>{{ each.who }}</td><td>{{ each.amount }}</td></tr></tbody>
        </table>
      </Card>
    </div>
  </section>
  <section>
    <h2>The general words of each kind</h2>
    <div class="kinds">
      <EmptyState v-for="kind in (['first-use', 'all-clear', 'filtered', 'no-access', 'failed', 'not-found'] as const)" :key="kind" :kind="kind" />
    </div>
  </section>
  <section>
    <h2>Instead of a whole page</h2>
    <EmptyState v-if="shown.length === 0" kind="not-found" page :title="`There is no invoice ${wanted}`">
      <template v-if="near">Two digits may have changed places: there is an invoice <RouterLink :to="at(near)">{{ near }}</RouterLink>.</template>
      <template v-else>The number may have a mistake in it, or the invoice was deleted.</template>
      <template #action><Button :to="at('all')">All invoices</Button></template>
    </EmptyState>
    <Card v-else :title="shown.length > 1 ? 'All invoices' : `Invoice ${shown[0]!.number}`">
      <template #actions><Button size="sm" :to="at()">Back</Button></template>
      <table class="rows">
        <tbody><tr v-for="each in shown" :key="each.number"><td>{{ each.number }}</td><td>{{ each.customer }}</td><td>{{ each.due }}</td></tr></tbody>
      </table>
    </Card>
  </section>
  <section>
    <h2>In a narrow place, with a long search</h2>
    <Card class="narrow">
      <EmptyState v-if="long" :query="long">
        <template #action><Button size="sm" @click="long = ''">Clear search</Button></template>
      </EmptyState>
      <table v-else class="rows">
        <tbody><tr v-for="each in open" :key="each.number"><td>{{ each.customer }}</td><td>{{ each.due }}</td></tr></tbody>
      </table>
    </Card>
  </section>
</template>

<style scoped>
.example { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.example caption { padding-block-end: var(--ui-space-2); color: var(--ui-muted); text-align: start; }
.example td { padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.example td:last-child { text-align: end; vertical-align: top; }
.example[data-made] tr:first-child td { border-block-start: 0; padding-block-start: 0; }
.example small { display: block; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.search { display: grid; gap: var(--ui-space-5); }
.narrowing { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
.narrowing > .ui-input { flex: 0 1 20rem; }
.rows { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.rows td { padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.rows td:last-child { text-align: end; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.kinds { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); gap: var(--ui-space-8); }
.narrow { max-width: 17rem; }
</style>
