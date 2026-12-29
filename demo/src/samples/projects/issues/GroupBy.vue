<script setup lang="ts">
// What the rows of the list are grouped by. In the sheet of a narrow bar it is a row like every other tool there.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFilterBar } from '../../../../../ui/FilterBar/bar'
import FilterRow from '../../../../../ui/FilterBar/FilterRow.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import { useIssuesView, type Grouping } from './view'

const { t } = useI18n()
const view = useIssuesView()
const bar = useFilterBar()
const words = { status: 'fields.status', assignee: 'fields.person', project: 'fields.project', priority: 'fields.priority', cycle: 'fields.cycle', none: 'board.byNone' } as const satisfies Record<Grouping, string>
const options = computed(() => view.groupings.map((value) => ({ value, label: t(`projects.${words[value]}`) })))
</script>

<template>
  <FilterRow v-if="bar?.narrow.value" :name="t('projects.board.groupBy')" :value="options.find(({ value }) => value === view.by)?.label" :set="view.by !== view.groupings[0]" tool>
    <RadioGroup :model-value="view.by" name="by" :options="options" @update:model-value="(by) => { view.by = by as Grouping }" />
  </FilterRow>
  <ValuePicker v-else v-model="view.by" class="by" :label="t('projects.board.groupBy')" :options="options" name="by" outline align="end">
    <template #value><span>{{ t(`projects.board.by.${view.by}`) }}</span></template>
  </ValuePicker>
</template>

<style scoped>
/* In one row with Buttons of the usual size. */
.by { --ui-control-h-sm: var(--ui-control-h); }
</style>
