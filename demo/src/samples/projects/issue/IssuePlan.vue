<script setup lang="ts">
// The plan of an issue, each value where it stands and changed there, by its letter too: one below the
// other beside the text of the page, and with `line` as one line over it, where there is less room.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Issue } from '../model'
import { planFields } from '../parts/choices'
import IssuePicker from '../parts/IssuePicker.vue'

const props = defineProps<{ issue: Issue; line?: boolean | undefined }>()
const { t } = useI18n()
/** Who looks at it counts while somebody does. A report has only what helps to take it in: where it goes comes after. */
const report = ['assignee', 'priority', 'estimate', 'labels'] as const
const fields = computed(() => props.issue.status === 'triage' ? report : planFields.filter((field) => field !== 'reviewer' || props.issue.status === 'review'))
const words = { status: 'status', assignee: 'person', reviewer: 'reviewer', priority: 'priority', estimate: 'days', due: 'due', cycle: 'cycle', project: 'project', labels: 'labels' } as const
</script>

<template>
  <div v-if="line" class="line"><IssuePicker v-for="field in fields" :key="field" :field="field" :issues="[issue]" keyed alone /></div>
  <dl v-else class="rows">
    <div v-for="field in fields" :key="field">
      <dt>{{ t(`projects.fields.${words[field]}`) }}</dt>
      <dd><IssuePicker :field="field" :issues="[issue]" keyed /><span v-if="field === 'cycle' && issue.rolled !== null && issue.cycle !== null" class="rolled">{{ t('projects.issue.rolled', { number: issue.rolled }) }}</span></dd>
    </div>
  </dl>
</template>

<style scoped>
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); font-size: var(--ui-text-sm); }
/* Where nothing hovers, each has its sign to open it beside its words. */
@media (hover: none) { .line { column-gap: var(--ui-space-4); } }
.rows { display: grid; gap: var(--ui-space-1); margin: 0; font-size: var(--ui-text-sm); }
.rows > div { display: grid; grid-template-columns: 6rem minmax(0, 1fr); align-items: center; }
dt { color: var(--ui-muted); }
dd { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-2); min-width: 0; margin: 0; }
.rolled { color: var(--ui-muted); }
</style>
