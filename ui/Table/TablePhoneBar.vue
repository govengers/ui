<script setup lang="ts">
// What the head of a Table does, where there is no head: over the two-line rows of a narrow table stand
// the box that ticks all and the order with its columns to choose from.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Icon from '../Icon/Icon.vue'
import Menu, { type MenuItem } from '../Menu/Menu.vue'
import { nextSort, type TableColumn, type TableSort } from './table'
import type { Ticked } from './useSelection'

const props = defineProps<{ columns: readonly TableColumn[]; sort: TableSort | null; selectable: boolean; ticked: Ticked; disabled: boolean }>()
const emit = defineEmits<{ sort: [sort: TableSort]; all: [] }>()
const { t } = useI18n()

const icon = (sort: TableSort) => (sort.direction === 'asc' ? 'arrow-up' as const : 'arrow-down' as const)
const choices = computed<MenuItem[]>(() => props.columns.filter((column) => column.sortable).map((column) => {
  // The one in use shows the order it has; a press turns it round.
  return { label: column.label, icon: props.sort?.key === column.key ? icon(props.sort) : 'arrow-up-down', run: () => emit('sort', nextSort(column, props.sort)) }
}))
const sorted = computed(() => props.columns.find((column) => column.key === props.sort?.key))
/** What is seen, "Total", with what it means. */
const name = computed(() => (sorted.value ? `${t('ui.sortBy')}: ${sorted.value.label}, ${t(props.sort!.direction === 'asc' ? 'ui.sortAscending' : 'ui.sortDescending')}` : t('ui.sortBy')))
</script>

<template>
  <div class="ui-table-phone-bar">
    <Checkbox v-if="selectable" :model-value="ticked === 'all'" :indeterminate="ticked === 'some'" :disabled="disabled" :label="t('ui.selectAll')" @update:model-value="emit('all')" />
    <div v-if="choices.length > 0" class="ui-table-phone-bar__sort"><Menu :items="choices" :label="t('ui.sortBy')">
      <template #trigger="{ toggle, expanded }">
        <Button variant="ghost" v-bind="expanded" :label="name" @click="toggle">
          <template #icon><Icon :name="sort && sorted ? icon(sort) : 'arrow-up-down'" /></template>{{ sorted?.label ?? t('ui.sortBy') }}
        </Button>
      </template>
    </Menu></div>
  </div>
</template>

<style scoped>
/* Its box stands over the boxes of the rows, the name of the order ends where their figures do. */
.ui-table-phone-bar { display: none; align-items: center; min-height: var(--ui-touch-min); padding-inline-start: calc(var(--ui-table-inset) + var(--ui-table-frame)); font-size: var(--ui-text-sm); }
.ui-table-phone-bar__sort { margin-inline-start: auto; }
@container (max-width: 34rem) { .ui-table-phone-bar { display: flex; } }
</style>
