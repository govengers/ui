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

const batch = ref(0)
const small = ref(1)
const smallSize = ref(50)

const route = useRoute()
const linked = computed(() => Number(route.query.page ?? 1))
const at = (to: number) => ({ query: { ...route.query, page: to === 1 ? undefined : to } })
</script>

<template>
  <section class="first">
    <h2>Invoices of 2026</h2>
    <Table :columns="columns" :rows="rows" row-key="number" class="list" />
    <Pagination v-model:page="page" v-model:page-size="pageSize" :total="total" :page-sizes="[5, 10, 25]" noun="invoices" :loading="loading" />
  </section>
  <section>
    <h2>Pages as links</h2>
    <Pagination :page="linked" :total="132" :page-sizes="[25]" :to="at" />
  </section>
  <section>
    <h2>One page</h2>
    <Pagination v-model:page="small" v-model:page-size="smallSize" :total="40" noun="customers" />
  </section>
  <section>
    <h2>A list that nobody counted</h2>
    <Pagination mode="cursor" :has-previous="batch > 0" :has-next="batch < 3" :label="`Messages ${batch * 25 + 1} to ${batch * 25 + 25}`" @previous="batch -= 1" @next="batch += 1" />
  </section>
  <section>
    <h2>In a narrow panel</h2>
    <div class="narrow"><Pagination v-model:page="page" v-model:page-size="pageSize" :total="total" noun="invoices" :loading="loading" /></div>
  </section>
</template>

<style scoped>
.first { min-height: 22rem; }
.list { margin-block-end: var(--ui-space-3); }
.narrow { max-width: 22rem; }
</style>
