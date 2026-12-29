<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { formatCurrency, formatDate } from '../format'
import Table, { type TableColumn } from '../Table/Table.vue'
import Pagination from './Pagination.vue'

const total = 1284
const page = ref(4)
const pageSize = ref(5)
const names = ['Harbour Books', 'Tidewater Tools', 'Café Lindgrün', 'The Quarterdeck', 'Kletterhalle Überhang', 'Studio Marlow', 'Osteria Quattro Mani']
const { locale } = useI18n()
const columns: TableColumn[] = [{ key: 'number', label: 'Invoice' }, { key: 'customer', label: 'Customer' }, { key: 'due', label: 'Due' }, { key: 'amount', label: 'Amount', align: 'end' }]
// The highest number is the youngest: about four invoices a day.
const dueOf = (nth: number): string => formatDate(new Date(Date.UTC(2027, 0, 14) - (total - nth) * 6 * 3_600_000), locale.value)
/** An amount for every number, no two of them alike. */
const amountOf = (nth: number): number => (nth * nth * 7907 + nth * 104_729) % 389_017 / 400 * (nth * 31 % 7 + 1) + 38.4
const read = (): Record<string, string>[] => Array.from({ length: Math.min(pageSize.value, total - (page.value - 1) * pageSize.value) }, (_, index) => {
  const nth = total - (page.value - 1) * pageSize.value - index
  return { number: `2026-${String(nth).padStart(4, '0')}`, customer: names[nth % names.length]!, due: dueOf(nth), amount: formatCurrency(amountOf(nth), locale.value, 'EUR') }
})
// A server that takes a moment, now and then a long one.
const rows = ref(read())
const loading = ref(false)
watch([page, pageSize], (_, __, onCleanup) => {
  loading.value = true
  const timer = setTimeout(() => { rows.value = read(); loading.value = false }, page.value % 3 === 0 ? 1200 : 150)
  onCleanup(() => clearTimeout(timer))
})

const messages = ['Ines Duarte: two boxes are missing', 'Jonas Reuter: the ladders came', 'Kofi Mensah: gate 3 is closed until noon', 'Nele Voss: the credit note is out', 'Mara Lindqvist: they want blue ones', 'Ines Duarte: found them', 'Kofi Mensah: the truck is late', 'Jonas Reuter: please send the bill again']
const batch = ref(0)
const events = ref(41)
const small = ref(1)
const smallSize = ref(50)

const route = useRoute()
const linked = computed(() => Number(route.query.page ?? 1))
const at = (to: number) => ({ query: { ...route.query, page: to === 1 ? undefined : to } })
</script>

<template>
  <section>
    <h2>Invoices of 2026</h2>
    <Table :columns="columns" :rows="rows" row-key="number" class="list" />
    <Pagination v-model:page="page" v-model:page-size="pageSize" :total="total" :page-sizes="[5, 10, 25]" noun="invoices" :loading="loading" />
  </section>
  <section>
    <h2>The same in a narrow panel</h2>
    <div class="narrow"><p v-for="{ number, customer } in rows" :key="number" class="row"><strong>{{ number }}</strong> {{ customer }}</p><Pagination v-model:page="page" v-model:page-size="pageSize" :total="total" noun="invoices" :loading="loading" /></div>
  </section>
  <section>
    <h2>Articles, each page with its address</h2>
    <Pagination :page="linked" :total="132" :page-sizes="[25]" :to="at" noun="articles" />
  </section>
  <section>
    <h2>Events, of which nobody counts more than a thousand</h2>
    <Pagination v-model:page="events" :total="1000" :page-sizes="[25]" capped noun="events" />
  </section>
  <section>
    <h2>Messages, two at a time</h2>
    <p v-for="message in messages.slice(batch * 2, batch * 2 + 2)" :key="message" class="row">{{ message }}</p>
    <Pagination mode="cursor" aria-label="Pages of messages" :label="`Messages ${batch * 2 + 1}–${batch * 2 + 2}`" :has-previous="batch > 0" :has-next="batch < 3" @previous="batch -= 1" @next="batch += 1" />
  </section>
  <section>
    <h2>Customers, all on one page</h2>
    <Pagination v-model:page="small" v-model:page-size="smallSize" :total="40" noun="customers" />
  </section>
</template>

<style scoped>
.list { margin-block-end: var(--ui-space-3); }
.narrow { max-width: 22rem; }
.row { margin: 0; padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.row + nav, .narrow nav { margin-block-start: var(--ui-space-3); }
</style>
