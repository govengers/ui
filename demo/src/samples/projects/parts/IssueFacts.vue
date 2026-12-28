<script setup lang="ts">
// The plan of an issue in one line: the id, which leads to its page, state, priority, days, person, cycle, project,
// due day. `without` leaves out what the place says already.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { to } from '../areas'
import Mark from '../Mark.vue'
import type { Issue } from '../model'
import { useWords } from '../words'
import Who from './Who.vue'

type Fact = 'status' | 'assignee'
const props = defineProps<{ issue: Issue; without?: readonly Fact[] | undefined }>()
const { t } = useI18n()
const words = useWords()
const page = computed(() => to('issue', { params: { id: props.issue.id } }))
const shows = (fact: Fact): boolean => !props.without?.includes(fact)
const urgent = computed(() => props.issue.due !== null && props.issue.finished === null && props.issue.due <= words.today.value)
</script>

<template>
  <ul class="facts">
    <li class="id"><RouterLink v-if="page" :to="page" :title="t('projects.issue.open')">{{ issue.id }}</RouterLink><template v-else>{{ issue.id }}</template></li>
    <li v-if="shows('status')"><Mark kind="status" :value="issue.status" /></li>
    <li v-if="issue.priority !== 'none'"><Mark kind="priority" :value="issue.priority" /></li>
    <li v-if="shows('assignee') && issue.assignee"><Who :id="issue.assignee" named /></li>
    <li v-if="issue.estimate !== null">{{ words.days(issue.estimate) }}</li>
    <li v-if="issue.cycle !== null">{{ t('projects.fields.cycle') }} {{ issue.cycle }}</li>
    <li v-if="issue.projectName">{{ issue.projectName }}</li>
    <li v-if="issue.due" :data-urgent="urgent || undefined">{{ t('projects.today.due', { day: words.day(issue.due) }) }}</li>
  </ul>
</template>

<style scoped>
.facts { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-5); row-gap: var(--ui-space-1); margin: 0; padding: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); list-style: none; }
.facts > li { display: inline-flex; align-items: center; min-height: 1.75rem; }
.id { color: var(--ui-ink); font-family: var(--ui-font-mono); }
[data-urgent] { color: var(--ui-warning-ink); }
</style>
