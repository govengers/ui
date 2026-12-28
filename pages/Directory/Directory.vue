<script setup lang="ts">
// Directory recipe (D126): records as cards instead of table rows, for things people recognise by
// name or face (customers, projects, people). A list that is compared by columns is a ListPage.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
// In a project: import { live, type CustomerStatus } from '@/api/api'
import { live, type CustomersFilter, type CustomerStatus } from '@/fake/api'
import Avatar from '../../ui/Avatar/Avatar.vue'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import Input from '../../ui/Input/Input.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Pagination from '../../ui/Pagination/Pagination.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../ui/Tabs/Tabs.vue'
import { formatCountry, formatCurrency } from '../../ui/format'
import { messages } from './messages'

const { t, locale } = useI18n({ useScope: 'global', messages })

const sizes = [12, 24, 48]
const search = ref('')
const status = ref<CustomerStatus | 'all'>('all')
const customers = useLiveList(live.customers, { limit: 12, sort: ['name'] })

const filter = computed<CustomersFilter | undefined>(() => {
  const text = search.value.trim()
  if (text === '' && status.value === 'all') return undefined
  return {
    ...(text === '' ? {} : { search: text }),
    ...(status.value === 'all' ? {} : { where: { field: 'status', op: 'eq', value: status.value } }),
  }
})
let timer: ReturnType<typeof setTimeout> | undefined
watch(filter, (next, _, onCleanup) => {
  timer = setTimeout(() => { customers.filter.value = next }, 200)
  onCleanup(() => clearTimeout(timer))
})

const statuses: readonly CustomerStatus[] = ['active', 'onHold', 'churned']
const tabs = computed(() => [{ value: 'all', label: t('customers.directory.all') }, ...statuses.map(value => ({ value, label: t(`customers.directory.status.${value}`) }))])
/** Only the status somebody has to see has a colour. */
const tone: Partial<Record<CustomerStatus, 'warning'>> = { onHold: 'warning' }
</script>

<template>
  <Page data-page="customers.directory">
    <PageHeader :title="t('customers.directory.title')" />
    <div class="tools">
      <Tabs :items="tabs" :model-value="status" :label="t('customers.directory.filter')" @update:model-value="value => { status = value as CustomerStatus | 'all' }" />
      <Input v-model="search" type="search" name="search" class="tools__search" :placeholder="t('customers.directory.search')" :aria-label="t('customers.directory.search')">
        <template #prefix><Icon name="search" /></template>
      </Input>
    </div>

    <Banner v-if="customers.error.value" variant="danger">
      {{ t('customers.directory.failed') }}
      <template #action><Button size="sm" @click="customers.retry()">{{ t('ui.retry') }}</Button></template>
    </Banner>
    <div v-else-if="customers.loading.value" class="grid" aria-busy="true"><Card v-for="n in 6" :key="n"><Skeleton :lines="3" /></Card></div>
    <EmptyState v-else-if="customers.items.value.length === 0" :title="t('customers.directory.empty')" :description="t('customers.directory.emptyHint')" />
    <ul v-else class="grid" :aria-busy="customers.stale.value || undefined">
      <li v-for="customer in customers.items.value" :key="customer.id">
        <Card :to="`/customers/${customer.id}`" class="entry">
          <Avatar :name="customer.name" kind="company" size="lg" aria-hidden="true" />
          <h2 class="entry__name">{{ customer.name }}</h2>
          <p class="entry__place">{{ formatCountry(customer.country, locale) }}</p>
          <p class="entry__foot"><Badge :variant="tone[customer.status]" :plain="!tone[customer.status]">{{ t(`customers.directory.status.${customer.status}`) }}</Badge> <span>{{ formatCurrency(customer.revenue, locale, 'EUR', { maximumFractionDigits: 0 }) }}</span></p>
        </Card>
      </li>
    </ul>
    <Pagination
      v-if="!customers.error.value && (customers.total.value ?? 0) > sizes[0]!" :page="customers.page.value" :page-size="customers.limit.value ?? 12" :total="customers.total.value ?? 0" :page-sizes="sizes"
      @update:page="value => { customers.page.value = value }" @update:page-size="value => { customers.limit.value = value }"
    />
  </Page>
</template>

<style scoped>
.tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-4); }
.tools__search { flex: 0 1 20rem; min-width: 0; max-width: 100%; }
.tools > * { min-width: 0; max-width: 100%; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr)); gap: var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
.grid > li { display: grid; }
.entry :deep(.ui-card__body) { display: flex; flex-direction: column; align-items: flex-start; }
.entry__name { margin-top: var(--ui-space-4); font-size: var(--ui-text-lg); overflow-wrap: anywhere; }
.entry__place { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.entry__foot { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-2); width: 100%; margin-top: auto; padding-top: var(--ui-space-5); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
</style>
