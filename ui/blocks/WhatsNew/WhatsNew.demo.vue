<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { releases as published } from '@/fake/changelog'
import { engine } from '@/fake/live'
import Button from '../../Button/Button.vue'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import Pagination from '../../Pagination/Pagination.vue'
import Select from '../../Select/Select.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import Tabs from '../../Tabs/Tabs.vue'
import { useSubmit } from '../../submit'
import Toast from '../../Toast/Toast.vue'
import { toast } from '../../Toast/toast'
import WhatsNew from './WhatsNew.vue'

// Here the way of the newest leads to the thing itself, on this page; the others lead to pages that are not here.
const releases = published.map((line, nth) => ({ ...line, releases: line.releases.map((release) => ({
  ...release, groups: release.groups.map((list) => ({ ...list, leads: nth > 0 ? {} : Object.fromEntries(Object.keys(list.leads ?? {}).slice(0, 1).map((item) => [item, { label: 'Save a filter', to: '#save' }])) })),
})) }))

const { t } = useI18n()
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
/** So many stand on one page. */
const most = 7
const page = ref(1)
watch(filter, () => { page.value = 1 })
const tabs = computed(() => filters.value.map(({ value, label, of }) => ({ value, label, count: customers.filter(of).length })))
const columns: TableColumn[] = [{ key: 'name', label: 'Customer' }, { key: 'contact', label: 'Contact', hideOnPhone: true }, { key: 'city', label: 'City' }]
// One is saved here: the city, and the name it gets.
const naming = ref(false)
const place = ref('Wien')
const name = ref('In Vienna')
const places = [...new Set(customers.map(({ city }) => city))].sort().map((city) => ({ value: city, label: city }))
const box = ref<HTMLFormElement | null>(null)
async function begin(): Promise<void> {
  naming.value = true
  await nextTick()
  box.value?.querySelector<HTMLElement>('input, button')?.focus()
}
const [route, router] = [useRoute(), useRouter()]
watch(() => route.hash, (hash) => {
  if (hash !== '#save') return
  void begin()
  void router.replace({ hash: '' })
})
const { form, errors } = useSubmit(async () => {
  const [value, city, label] = [`own-${filters.value.length}`, place.value, name.value.trim()]
  filters.value.push({ value, label, of: (customer) => customer.city === city })
  filter.value = value
  naming.value = false
  toast({ message: `Filter saved as “${label}”`, variant: 'success' })
})
</script>

<template>
  <section>
    <h2>The first visit after an update</h2>
    <div id="customers" class="page">
      <div class="head"><h3>Customers</h3><Button v-if="!naming" size="sm" @click="begin">Save a filter</Button></div>
      <form v-if="naming" ref="box" class="naming" v-bind="form">
        <Field label="Customers in"><Select v-model="place" :options="places" name="city" /></Field>
        <Field label="Name" :error="errors['name']"><Input v-model="name" name="name" required /></Field>
        <Button type="submit" variant="primary">Save</Button>
        <Button variant="ghost" @click="naming = false">{{ t('ui.cancel') }}</Button>
      </form>
      <Tabs v-model="filter" :items="tabs" label="Saved filters" />
      <Table :columns="columns" :rows="found.slice((page - 1) * most, page * most)" row-key="id" caption="Customers" />
      <Pagination v-model:page="page" :page-size="most" :page-sizes="[most]" :total="found.length" :noun="found.length === 1 ? 'customer' : 'customers'" />
    </div>
    <div class="again">
      <Button size="sm" variant="ghost" @click="comeBack('2.3')">Come back once more</Button>
      <Button size="sm" variant="ghost" @click="comeBack('2.1')">Come back after two versions</Button>
      <Button size="sm" variant="ghost" @click="all = true">What's new, from a menu</Button>
    </div>
    <WhatsNew v-if="away" :key="visit" v-model:open="all" version="2.4.1" :releases="releases" :read-seen="() => away" :write-seen="(line) => void (away = line)" to="/pages/Changelog" />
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
.naming { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-3); }
/* On the line of the fields, not of their labels, also when one says what is wrong below it. */
@media (min-width: 48rem) { .naming > .ui-button { margin-block-start: calc(var(--ui-text-sm) * var(--ui-leading) + var(--ui-space-1)); } }
.naming > :first-child, .naming > :nth-child(2) { flex: 1 1 10rem; max-width: 16rem; }
</style>
