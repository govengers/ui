<script setup lang="ts">
// An issue in one column: beside the board and the list, and as the page of a phone. The plan first, for
// that is what it is opened for in a stand-up, then what it waits for, what it says and what was said. On
// a phone the plan is two lines, and the text comes at once.
// A report begins with the words of support: nobody has planned anything about it yet.
import { computed } from 'vue'
import IssueHistory from '../parts/IssueHistory.vue'
import type { IssueRecord } from '../server/reads'
import IssueAge from './IssueAge.vue'
import IssueBody from './IssueBody.vue'
import IssueComment from './IssueComment.vue'
import IssueLinks from './IssueLinks.vue'
import IssuePlan from './IssuePlan.vue'
import IssueSummary from './IssueSummary.vue'
import { useTalk } from './talk'

const props = defineProps<{ record: IssueRecord; /** How many of the newest entries stand open. */ limit?: number | undefined; /** The field for the next word stays at the lower edge of the screen. */ stays?: boolean | undefined; /** The plan is said in two lines and changed in a Sheet. */ folds?: boolean | undefined }>()
const talk = useTalk()
const report = computed(() => props.record.issue.status === 'triage')
</script>

<template>
  <div class="brief">
    <IssueSummary v-if="folds && !report" :issue="record.issue" />
    <template v-else-if="!report">
      <IssuePlan :issue="record.issue" line />
      <IssueAge :issue="record.issue" />
      <IssueLinks :record="record" />
    </template>
    <IssueBody v-if="!report || record.issue.text || talk.editing" :issue="record.issue" />
    <IssueLinks v-if="folds && !report" :record="record" />
    <IssueHistory :entries="record.entries" :limit="limit" />
    <IssuePlan v-if="report" :issue="record.issue" />
    <IssueComment :record="record" :stays="stays" />
  </div>
</template>

<style scoped>
.brief { display: flex; flex-direction: column; gap: var(--ui-space-5); min-width: 0; }
</style>
