<script setup lang="ts">
// What there is: item by item, how much of it is free and how long it lasts, or place by place, as the
// racks stand. Which of the two, the search and what is open stand in the address.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive } from '@/api/vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import { live } from '../world'
import StockItems from './StockItems.vue'
import StockPlaces from './StockPlaces.vue'

const { t } = useI18n()
const route = useRoute()
const words = useWords()
const figures = useLive(live.stock)
const view = computed(() => (route.query['view'] === 'places' ? 'places' : 'items'))
const line = computed(() => {
  if (figures.data.value === undefined) return undefined
  const { all, items, bins, value } = figures.data.value
  if (items === 0) return t('erp.stock.lineNone', { all })
  return words.value.say('erp.stock.line', { all, items, bins, total: value })
})
/** About as long as the sentence on its way: the lines it will take are held, and nothing moves when it comes. */
const expected = computed(() => [words.value.say('erp.stock.line', { all: 30, items: 30, bins: 40, total: 100000 }), t('erp.stock.waits', 1), 'A-01-1'].join(' '))
const waiting = computed(() => figures.data.value?.waiting ?? [])
const tabs = computed(() => [{ value: 'items', label: t('erp.stock.tab.items'), to: { query: {} } }, { value: 'places', label: t('erp.stock.tab.places'), to: { query: { view: 'places' } } }])
</script>

<template>
  <Page data-page="stock">
    <PageHeader :title="t('erp.stock.title')" :loading="!line && !figures.error.value && 'subtitle'" :expected="expected">
      <template v-if="line" #subtitle>{{ line }} <span v-if="waiting.length > 0">{{ t('erp.stock.waits', waiting.length) }} <RecordLink v-for="place in waiting" :id="place" :key="place" /></span></template>
      <template #tabs><Tabs :items="tabs" :model-value="view" :label="t('erp.stock.title')" /></template>
    </PageHeader>
    <StockPlaces v-if="view === 'places'" :coming="figures.data.value?.coming ?? []" />
    <StockItems v-else :until="figures.data.value?.until" />
  </Page>
</template>
