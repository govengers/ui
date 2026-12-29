<script setup lang="ts">
// ColumnsPicker (D34): which columns a table shows, and in which order. A button with a panel; in the sheet
// of a narrow FilterBar a row with a page. The choice itself is useColumns in columns.ts.
import { computed, inject, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import { useFilterBar, type Order } from '../../FilterBar/bar'
import FilterRow from '../../FilterBar/FilterRow.vue'
import Icon from '../../Icon/Icon.vue'
import Popover from '../../Popover/Popover.vue'
import { absentColumns } from '../../Table/table'
import type { ColumnChoice } from './columns'
import ColumnsList from './ColumnsList.vue'

const props = defineProps<{
  /** What `useColumns` answered. */
  choice: ColumnChoice
  /** What the table is in the order of, `sort` of Table: its column has the arrow here, too. In a FilterBar it is known. */
  order?: Order | null | undefined
  /** The columns that have no room now, `@absent` of Table. In the toolbar of one it is known. */
  absent?: readonly string[] | undefined
}>()
const { t, locale } = useI18n()
const bar = useFilterBar()
const ordered = computed(() => props.order ?? bar?.order.value)
const table = inject(absentColumns, undefined)
const away = computed(() => props.absent ?? table?.value ?? [])
const popover = ref<InstanceType<typeof Popover> | null>(null)
const row = ref<InstanceType<typeof FilterRow> | null>(null)
const opened = ref(false)
const count = computed(() => {
  const all = props.choice.all.value
  const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
  return t('ui.columnsShown', { n: number(all.filter(({ key }) => props.choice.isOn(key) && !away.value.includes(key)).length), total: number(all.length) })
})
defineExpose({ open: () => (row.value ? row.value.open() : popover.value?.open()) })
</script>

<template>
  <FilterRow v-if="bar?.narrow.value" ref="row" :name="t('ui.columns')" :value="count" :set="choice.changed.value" tool><ColumnsList :choice="choice" :order="ordered" :absent="away" class="ui-columns-picker__page" /></FilterRow>
  <Popover v-else ref="popover" v-model="opened" align="end" :label="t('ui.columns')">
    <template #trigger="{ toggle, expanded }">
      <Button v-bind="expanded" @click="toggle"><template #icon><Icon name="columns-2" /></template>{{ t('ui.columns') }}</Button>
    </template>
    <ColumnsList v-if="opened" :choice="choice" :order="ordered" :absent="away" />
  </Popover>
</template>

<style scoped>
/* On a page of the sheet its words stand on the edge of the sheet. */
.ui-columns-picker__page { margin-inline: calc(-1 * var(--ui-space-3)); }
</style>
