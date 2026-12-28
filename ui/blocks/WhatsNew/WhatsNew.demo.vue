<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { releases as published } from '@/fake/changelog'
import { engine } from '@/fake/live'
import Button from '../../Button/Button.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import Tabs from '../../Tabs/Tabs.vue'
import Toast from '../../Toast/Toast.vue'
import { toast } from '../../Toast/toast'
import WhatsNew from './WhatsNew.vue'

// Here the way leads to a place on this page.
const releases = published.map((line) => ({ ...line, releases: line.releases.map((release) => ({
  ...release, groups: release.groups.map((list) => ({ ...list, ...(list.leads && { leads: Object.fromEntries(Object.entries(list.leads).map(([item, { label }]) => [item, { label, to: '#customers' }])) }) })),
})) }))

/** The line somebody saw last; undefined before anybody came back. */
const away = ref<string>()
const visit = ref(0)
const all = ref(false)
function comeBack(seen: string): void {
  away.value = seen
  visit.value += 1
}
onMounted(() => comeBack('2.3'))

// What is new, on the page it is new on: filters with a name.
const customers = engine.store.tables.customers
const filters = ref([
  { value: 'all', label: 'All', of: () => true },
  { value: 'hold', label: 'On hold', of: ({ status }: (typeof customers)[number]) => status === 'onHold' },
  { value: 'hamburg', label: 'In Hamburg', of: ({ city }: (typeof customers)[number]) => city === 'Hamburg' },
])
const filter = ref('all')
const found = computed(() => customers.filter(filters.value.find(({ value }) => value === filter.value)!.of))
const tabs = computed(() => filters.value.map(({ value, label, of }) => ({ value, label, count: customers.filter(of).length })))
const columns: TableColumn[] = [{ key: 'name', label: 'Customer' }, { key: 'contact', label: 'Contact', hideOnPhone: true }, { key: 'city', label: 'City' }]
function save(): void {
  if (filters.value.some(({ value }) => value === 'vienna')) return void (filter.value = 'vienna')
  filters.value.push({ value: 'vienna', label: 'In Vienna', of: ({ city }) => city === 'Wien' })
  filter.value = 'vienna'
  toast({ message: 'Filter saved as “In Vienna”', variant: 'success' })
}
</script>

<template>
  <section>
    <h2>The first visit after an update</h2>
    <div id="customers" class="page">
      <div class="head"><h3>Customers</h3><Button size="sm" @click="save">Save a filter</Button></div>
      <Tabs v-model="filter" :items="tabs" label="Saved filters" />
      <Table :columns="columns" :rows="found.slice(0, 7)" row-key="id" caption="Customers" />
    </div>
    <div class="again">
      <Button size="sm" variant="ghost" @click="comeBack('2.3')">Come back once more</Button>
      <Button size="sm" variant="ghost" @click="comeBack('2.1')">Come back after two versions</Button>
      <Button size="sm" variant="ghost" @click="all = true">What's new, from a menu</Button>
    </div>
    <WhatsNew v-if="away === '2.3'" :key="visit" version="2.4.1" :releases="releases" :read-seen="() => away" :write-seen="() => undefined">
      <template #picture>
        <div class="picture" aria-hidden="true">
          <span v-for="({ value, label, count }, nth) in tabs.slice(0, 3)" :key="value" :data-on="nth === 1 || undefined">{{ label }} <b>{{ count }}</b></span>
        </div>
      </template>
    </WhatsNew>
    <WhatsNew v-else-if="away" :key="-visit" version="2.4.1" :releases="releases" :read-seen="() => away" :write-seen="() => undefined" />
    <WhatsNew v-model:open="all" version="2.4.1" :releases="releases" :read-seen="() => '2.4'" :to="{ hash: '#changelog' }" />
    <Toast />
  </section>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: var(--ui-space-4); }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); }
.head h3 { font-size: var(--ui-text-xl); }
.again { display: flex; flex-wrap: wrap; gap: var(--ui-space-1); margin-block-start: var(--ui-space-4); }
@media (min-width: 48rem) {
  .page { width: min(60rem, 90vw); min-height: 30rem; }
}
.picture { display: flex; justify-content: center; gap: var(--ui-space-2); padding: var(--ui-space-8) var(--ui-space-4); overflow: hidden; font-size: var(--ui-text-xs); white-space: nowrap; }
.picture span { padding: var(--ui-space-1) var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-ink-2); }
.picture span[data-on] { border-color: transparent; background: var(--ui-selected); color: var(--ui-on-selected); }
.picture b { margin-inline-start: var(--ui-space-1); color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
</style>
