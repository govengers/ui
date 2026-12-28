<script setup lang="ts">
// What the head of a Table does, where there is no head: over the two-line rows of a narrow table stand
// the box that ticks all and the order with its columns to choose from.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import { inSentence } from '../format'
import Icon from '../Icon/Icon.vue'
import type { MenuEntry } from '../Menu/menu'
import Menu from '../Menu/Menu.vue'
import { nextSort, orderWords, type TableColumn, type TableSort } from './table'
import type { Ticked } from '../selection'

const props = defineProps<{ columns: readonly TableColumn[]; sort: TableSort | null; selectable: boolean; ticked: Ticked; disabled: boolean }>()
const emit = defineEmits<{ sort: [sort: TableSort]; all: [] }>()
const { t, locale } = useI18n()

const sortable = computed(() => props.columns.filter((column) => column.sortable))
const sorted = computed(() => props.columns.find((column) => column.key === props.sort?.key))
/** Which way round it is: "Newest first". */
const direction = computed(() => (sorted.value ? orderWords(sorted.value, t)[props.sort!.direction === 'asc' ? 0 : 1] : undefined))
/** The one in use says which way round it is; a press on it turns it. */
const choices = computed<MenuEntry[]>(() => [{
  heading: t('ui.sortBy'), single: true,
  items: sortable.value.map((column) => ({
    label: column.label, checked: column === sorted.value, detail: column === sorted.value ? direction.value : undefined, run: () => emit('sort', nextSort(column, props.sort)),
  })),
}])
/** What is seen, "Total", with what it means. */
const name = computed(() => (sorted.value ? `${t('ui.sortBy')}: ${sorted.value.label}, ${inSentence(direction.value!, locale.value)}` : t('ui.sortBy')))
</script>

<template>
  <div class="ui-table-phone-bar">
    <Checkbox v-if="selectable" :model-value="ticked === 'all'" :indeterminate="ticked === 'some'" :disabled="disabled" :label="t('ui.selectAll')" @update:model-value="emit('all')" />
    <div v-if="sortable.length > 0" class="ui-table-phone-bar__sort"><Menu :items="choices" :label="t('ui.sortBy')">
      <template #trigger="{ toggle, expanded }">
        <Button variant="ghost" v-bind="expanded" :label="name" @click="toggle">
          <template #icon><Icon :name="!sorted ? 'arrow-up-down' : sort?.direction === 'asc' ? 'arrow-up' : 'arrow-down'" /></template>{{ sorted?.label ?? t('ui.sortBy') }}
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
