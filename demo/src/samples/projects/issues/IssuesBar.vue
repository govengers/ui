<script setup lang="ts">
// The row over the board and the list: search, filters with live counts, and at its end what only one
// of the two has and the switch between them.
import { useI18n } from 'vue-i18n'
import FacetFilter from '../../../../../ui/blocks/FacetFilter/FacetFilter.vue'
import FilterBar from '../../../../../ui/FilterBar/FilterBar.vue'
import type { OrderColumn } from '../../../../../ui/FilterBar/bar'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import { live } from '../world'
import { useIssuesView } from './view'

defineProps<{ total?: number | undefined; orderBy?: readonly OrderColumn[] | undefined }>()
defineSlots<{ default?: () => unknown }>()
const { t } = useI18n()
const view = useIssuesView()
</script>

<template>
  <FilterBar v-model:search="view.typed" v-model:order="view.sort" searchable :search-label="t('projects.board.search')" :order-by="orderBy" :total="total" :noun="total === undefined ? undefined : t('projects.board.noun', total)">
    <FacetFilter v-model="view.clauses" :facets="view.facets" :facets-read="live['issues.facets']" :base-filter="view.base" :search="view.search" sync-query />
    <template #end>
      <slot />
      <SegmentedControl v-if="view.hasBoard" v-model="view.layout" name="layout" :label="t('projects.board.layout')" :options="[{ value: 'board', label: t('projects.board.board'), icon: 'square-kanban' }, { value: 'list', label: t('projects.board.list'), icon: 'list' }]" />
    </template>
  </FilterBar>
</template>
