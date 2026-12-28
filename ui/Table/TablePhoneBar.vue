<script setup lang="ts">
// What the head of a Table does, where there is no head: over the two-line rows of a narrow table and over
// tiles stand the box that ticks all and the order with its columns to choose from.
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

const props = defineProps<{ columns: readonly TableColumn[]; sort: TableSort | null; selectable: boolean; ticked: Ticked; disabled: boolean; /** How wide the table is where it stands there. */ when: 'narrow' | 'wide' | 'always' }>()
const emit = defineEmits<{ sort: [sort: TableSort]; all: [] }>()
const { t, locale } = useI18n()

const sortable = computed(() => props.columns.filter((column) => column.sortable))
const sorted = computed(() => props.columns.find((column) => column.key === props.sort?.key))
/** Which way round it is: "Newest first". */
const direction = computed(() => (sorted.value ? orderWords(sorted.value, t)[props.sort!.direction === 'asc' ? 0 : 1] : undefined))
/** The columns, and under them both ways round of the one in use. */
const choices = computed<MenuEntry[]>(() => {
  const now = sorted.value
  const by: MenuEntry = {
    heading: t('ui.sortBy'), single: true,
    items: sortable.value.map((column) => ({ label: column.label, checked: column === now, run: () => { if (column !== now) emit('sort', nextSort(column, props.sort)) } })),
  }
  if (!now) return [by]
  const ways = orderWords(now, t).map((label, index) => {
    const way = index === 0 ? 'asc' : 'desc'
    return { label, checked: props.sort!.direction === way, run: () => emit('sort', { key: now.key, direction: way }) } as const
  })
  return [by, { heading: now.label, single: true, items: ways }]
})
/** What is seen, "Total", with what it means. */
const name = computed(() => (sorted.value ? `${t('ui.sortBy')}: ${sorted.value.label}, ${inSentence(direction.value!, locale.value)}` : t('ui.sortBy')))
</script>

<template>
  <div class="ui-table-phone-bar" :data-when="when">
    <Checkbox v-if="selectable" class="ui-table-phone-bar__all" :model-value="ticked === 'all'" :indeterminate="ticked === 'some'" :disabled="disabled" :label="t('ui.selectAll')" @update:model-value="emit('all')" />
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
/* Its box stands over the boxes of the rows, "Select all" over their names, and the name of the order ends
   where their figures do. */
.ui-table-phone-bar { display: none; align-items: center; min-height: var(--ui-touch-min); padding-inline: calc(var(--ui-table-inset) + var(--ui-table-frame) - var(--_bleed)); font-size: var(--ui-text-sm); }
/* Where rows have a menu, their figures end before it. */
.ui-table[data-acts]:not([data-tiles]) .ui-table-phone-bar { padding-inline-end: calc(var(--_acts, calc(var(--ui-touch-min) + var(--ui-space-2))) + var(--ui-table-frame) - var(--_bleed)); }
.ui-table-phone-bar > .ui-table-phone-bar__all { gap: var(--ui-space-6); }
.ui-table-phone-bar__sort { margin-inline: auto calc(var(--ui-control-h) * -0.4); }
@container (max-width: 34rem) { .ui-table-phone-bar:not([data-when="wide"]) { display: flex; } }
@container (min-width: 34.01rem) { .ui-table-phone-bar:not([data-when="narrow"]) { display: flex; } }
</style>
