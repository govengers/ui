<script setup lang="ts">
// Who the business lives on. The sum is that of the rows, as they stand there.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveList } from '@/api/vue'
// In a project: import type { Customer, CustomersListQuery } from '@/api/api'
import type { Customer, CustomersListQuery } from '@/fake/api'
import BarList from '../../ui/BarList/BarList.vue'
import { formatCurrency, formatNumber } from '../../ui/format'
import type { Sentence } from './Says.vue'
import Tile from './Tile.vue'

const props = defineProps<{ /** Customers who paid something, the largest first. */ customers: LiveList<CustomersListQuery, Customer>; /** The list of customers can stand in this order. A Directory goes by the letter: there the sentence is no link to the same rows. */ ranked: boolean }>()
const { t, locale } = useI18n()

const euro = (value: number): string => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
const items = computed(() => props.customers.items.value.map(({ id, name, revenue }) => ({ key: id, label: name, value: Math.round(revenue), to: `/customers/${id}` })))
const sentence = computed<Sentence>(() => {
  if (props.customers.total.value === 0) return { says: t('home.mosaic.largest.none'), rest: t('home.mosaic.largest.noneRest') }
  const to = props.ranked ? { path: '/customers', query: { sort: '-revenue' } } : undefined
  const n = items.value.length
  if (n === 0) return { says: t('home.mosaic.largest.list'), to }
  return { says: t('home.mosaic.largest.says', { count: formatNumber(n, locale.value) }, n), rest: t('home.mosaic.largest.rest', { sum: euro(items.value.reduce((sum, { value }) => sum + value, 0)) }, n), joins: true, to }
})
</script>

<template>
  <Tile :sentence="sentence" :loading="customers.loading.value" :failed="customers.error.value !== undefined && items.length === 0">
    <BarList
      class="bars"
      v-if="customers.total.value !== 0" :label="t('home.mosaic.largest.list')" :items="items" :format="euro" :rows="7" :loading="customers.loading.value"
    />
  </Tile>
</template>

<style scoped>
/* As high as the list beside it. */
.bars { display: grid; }
</style>
