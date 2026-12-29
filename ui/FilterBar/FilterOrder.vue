<script setup lang="ts">
// FilterOrder: what the list is put in order by, as a page of the sheet of a FilterBar: one column of
// several, and which way round. Where the heads of a table are to press, it is not needed.
import { computed, onMounted, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import OptionList from '../OptionList/OptionList.vue'
import { useOptions } from '../OptionList/options'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import type { Order, OrderColumn } from './bar'

const props = defineProps<{ columns: readonly OrderColumn[] }>()
const order = defineModel<Order | null>({ required: true })
const { t } = useI18n()

const list = useOptions(reactive({ options: computed(() => props.columns.map(({ key, label }) => ({ value: key, label }))) }), {
  // A column that is not among them has no name here.
  values: () => props.columns.filter(({ key }) => key === order.value?.key).map(({ key }) => key),
  standing: true,
  take: ({ value }) => {
    const column = props.columns.find(({ key }) => key === value)!
    if (order.value?.key !== value) order.value = { key: column.key, direction: column.sortable === 'desc' ? 'desc' : 'asc' }
  },
})
onMounted(() => list.show())
const ways = computed(() => {
  const [asc, desc] = props.columns.find(({ key }) => key === order.value?.key)?.words ?? [t('ui.sortAscending'), t('ui.sortDescending')]
  return [{ value: 'asc' as const, label: asc }, { value: 'desc' as const, label: desc }]
})
</script>

<template>
  <div class="ui-filter-order">
    <SegmentedControl v-if="order" :model-value="order.direction" :options="ways" :label="t('ui.sortBy')" block @update:model-value="order = { ...order!, direction: $event }" />
    <OptionList :list="list" :label="t('ui.sortBy')" keys="list" class="ui-filter-order__list" />
  </div>
</template>

<style scoped>
.ui-filter-order { display: grid; gap: var(--ui-space-3); }
/* Its words stand on the edge of the sheet. */
.ui-filter-order__list { margin-inline: calc(-1 * var(--ui-space-3)); }
.ui-filter-order__list :deep(.ui-option-list__rows) { max-height: none; }
</style>
