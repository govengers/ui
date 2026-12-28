<script setup lang="ts">
// What the rows of the list are grouped by.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import { useIssuesView, type Grouping } from './view'

const { t } = useI18n()
const view = useIssuesView()
const words = { status: 'fields.status', assignee: 'fields.person', project: 'fields.project', priority: 'fields.priority', cycle: 'fields.cycle', none: 'board.byNone' } as const satisfies Record<Grouping, string>
const options = computed(() => view.groupings.map((value) => ({ value, label: t(`projects.${words[value]}`) })))
</script>

<template>
  <ValuePicker v-model="view.by" class="by" :label="t('projects.board.groupBy')" :options="options" name="by" outline align="end">
    <template #value><span>{{ t(view.by === 'none' ? 'projects.board.ungrouped' : 'projects.board.groupedBy', { field: t(`projects.${words[view.by]}`) }) }}</span></template>
  </ValuePicker>
</template>

<style scoped>
/* In one row with Buttons of the usual size. */
.by { --ui-control-h-sm: var(--ui-control-h); }
</style>
