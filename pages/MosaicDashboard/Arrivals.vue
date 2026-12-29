<script setup lang="ts">
// Who is new this month: somebody may want to greet them. Where the places have pictures the newest stand there by name.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { LiveList } from '@/api/vue'
// In a project: import type { Customer, CustomersListQuery } from '@/api/api'
import type { Customer, CustomersListQuery } from '@/fake/api'
import Avatar from '../../ui/Avatar/Avatar.vue'
import AvatarGroup from '../../ui/AvatarGroup/AvatarGroup.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { formatDateTime, formatNumber } from '../../ui/format'
import { useNow } from '../../ui/now'
import type { Sentence } from './Says.vue'
import Tile from './Tile.vue'

const props = defineProps<{ /** Customers since the first of the month, the newest first. */ customers: LiveList<CustomersListQuery, Customer>; /** The newest three with the picture of their place. */ pictures?: boolean | undefined }>()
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
  <Tile :small="!pictures" :sentence="sentence" :loading="customers.loading.value" :failed="total === undefined && customers.error.value !== undefined">
    <Skeleton v-if="total === undefined" shape="circle" />
    <ul v-else-if="total > 0 && pictures" class="new">
      <li v-for="{ id, name, picture } in customers.items.value.slice(0, 3)" :key="id"><RouterLink :to="`/customers/${id}`"><Avatar kind="company" photo size="sm" :name="name" :src="picture ?? undefined" aria-hidden="true" /><span>{{ name }}</span></RouterLink></li>
    </ul>
    <AvatarGroup v-else-if="total > 0" size="md" :max="4" :label="total > customers.items.value.length ? t('home.mosaic.arrivals.newest', { n: customers.items.value.length }) : t('home.mosaic.arrivals.list')" :people="customers.items.value.map(({ id, name, contact, contactPicture }) => ({ id, name: contact || name, src: contactPicture ?? undefined, detail: contact ? name : undefined }))" />
  </Tile>
</template>

<style scoped>
.new { align-self: end; display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.new a { display: flex; align-items: center; gap: var(--ui-space-3); color: inherit; text-decoration: none; & > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
@media (hover: hover) { .new a:hover { text-decoration: underline; text-underline-offset: 0.2em; } }
@media (pointer: coarse) { .new { gap: 0; } .new a { min-height: var(--ui-touch-min); } }
</style>
