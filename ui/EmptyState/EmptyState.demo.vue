<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import EmptyState from './EmptyState.vue'

const examples = [
  { what: 'Rent, workshop Kiel', when: 'on the 1st', amount: '€1,840.00' },
  { what: 'Maintenance, 3 lifts', when: 'every quarter', amount: '€612.50' },
  { what: 'Licence, plan reader', when: 'every year in March', amount: '€228.00' },
  { what: 'Cleaning, hall 2', when: 'every second Friday', amount: '€145.00' },
]

const open = [
  { number: '2026-0417', customer: 'Halvorsen Timber', due: 'Dec 14', is: ['Overdue', 'Norway'] },
  { number: '2026-0422', customer: 'Okafor and Sons', due: 'Dec 21', is: ['Overdue', 'Ireland'] },
  { number: '2026-0431', customer: 'Lindqvist Boats', due: 'Jan 4', is: ['Sweden'] },
]
const search = ref('hansen')
const filters = ref(['Overdue', 'Denmark'])
const found = computed(() => open.filter(({ number, customer, is }) => `${number} ${customer}`.toLowerCase().includes(search.value.trim().toLowerCase()) && filters.value.every(filter => is.includes(filter))))

const trying = ref(false)
function tryAgain(): void {
  trying.value = true
  setTimeout(() => { trying.value = false }, 1200)
}
</script>

<template>
  <section>
    <h2>The first time: what will stand here, and how to begin</h2>
    <Card>
      <EmptyState kind="first-use" title="No recurring invoices yet" description="Write an invoice once, and it goes out by itself on the days you choose: rent, maintenance, licences.">
        <template #action>
          <Button variant="primary" data-action="createRecurringInvoice"><template #icon><Icon name="plus" /></template>New recurring invoice</Button>
        </template>
        <template #preview>
          <table class="example">
            <caption>An example</caption>
            <tbody><tr v-for="each in examples" :key="each.what"><td>{{ each.what }}<small>{{ each.when }}</small></td><td>{{ each.amount }}</td></tr></tbody>
          </table>
        </template>
      </EmptyState>
    </Card>
  </section>
  <section>
    <h2>Nothing matches: it names what narrows the list, and what to clear first</h2>
    <Card>
      <div class="search">
        <div class="narrowing">
          <Input v-model="search" type="search" name="q" aria-label="Search open invoices"><template #prefix><Icon name="search" /></template></Input>
          <Badge v-for="filter in filters" :key="filter" removable @remove="filters = filters.filter(other => other !== filter)">{{ filter }}</Badge>
        </div>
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
        <EmptyState kind="no-access" title="Only payroll sees salaries" description="Jana Behrens manages who belongs to it.">
          <template #action><Button data-action="requestAccess">Ask Jana for access</Button></template>
        </EmptyState>
      </Card>
      <Card title="Bank movements">
        <EmptyState kind="failed" title="The bank did not answer" description="Movements up to Dec 27, 18:05 are already booked and safe.">
          <template #action><Button :loading="trying" @click="tryAgain">Try again</Button></template>
        </EmptyState>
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
    <EmptyState kind="not-found" page title="There is no invoice 2026-0471">
      Two digits may have changed places: there is an invoice <RouterLink to="/">2026-0417</RouterLink>.
      <template #action><Button to="/">All invoices</Button></template>
    </EmptyState>
  </section>
  <section>
    <h2>In a narrow place, with a long search</h2>
    <Card class="narrow">
      <EmptyState query="Donaudampfschifffahrtsgesellschaftskapitänswitwenrente 2026 Nachzahlung">
        <template #action><Button size="sm">Clear search</Button></template>
      </EmptyState>
    </Card>
  </section>
</template>

<style scoped>
.example { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.example caption { padding-block-end: var(--ui-space-2); color: var(--ui-muted); text-align: start; }
.example td { padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.example td:last-child { text-align: end; vertical-align: top; }
.example small { display: block; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.search { display: grid; gap: var(--ui-space-5); }
.narrowing { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
.narrowing > :first-child { flex: 0 1 20rem; margin-inline-end: var(--ui-space-1); }
.rows { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.rows td { padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.rows td:last-child { text-align: end; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.kinds { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); gap: var(--ui-space-8); }
.narrow { max-width: 17rem; }
</style>
