<script setup lang="ts">
// Who is new this month, by name: somebody may want to greet them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveList } from '@/api/vue'
// In a project: import type { Customer, CustomersListQuery } from '@/api/api'
import type { Customer, CustomersListQuery } from '@/fake/api'
import AvatarGroup from '../../ui/AvatarGroup/AvatarGroup.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { formatDateTime, formatNumber } from '../../ui/format'
import { useNow } from '../../ui/now'
import type { Sentence } from './Says.vue'
import Tile from './Tile.vue'

const props = defineProps<{ /** Customers since the first of the month, the newest first. */ customers: LiveList<CustomersListQuery, Customer> }>()
const { t, locale } = useI18n()
const minute = useNow()

const total = computed(() => props.customers.total.value)
const sentence = computed<Sentence>(() => {
  const month = formatDateTime(minute.value, locale.value, { month: 'long' })
  if (total.value === 0) return { says: t('home.mosaic.arrivals.none'), rest: t('home.mosaic.arrivals.noneRest', { month }), joins: true }
  const to = { path: '/customers', query: { createdAt: 'thisMonth' } }
  if (total.value === undefined) return { says: t('home.mosaic.arrivals.list'), to }
  return { says: t('home.mosaic.arrivals.says', { count: formatNumber(total.value, locale.value) }, total.value), rest: t('home.mosaic.arrivals.rest', { month }), joins: true, to }
})
</script>

<template>
  <Tile small :sentence="sentence" :loading="customers.loading.value" :failed="total === undefined && customers.error.value !== undefined">
    <Skeleton v-if="total === undefined" shape="circle" />
    <AvatarGroup v-else-if="total > 0" size="md" :max="4" :label="t('home.mosaic.arrivals.list')" :people="customers.items.value.map(({ id, name, contact, contactPicture }) => ({ id, name: contact || name, src: contactPicture ?? undefined, detail: contact ? name : undefined }))" />
  </Tile>
</template>
