<script setup lang="ts">
// An issue in one column: beside the board and the list, and as the page of a phone. The plan first, for
// that is what it is opened for in a stand-up, then what it waits for, what it says and what was said.
import IssueHistory from '../parts/IssueHistory.vue'
import type { IssueRecord } from '../server/reads'
import IssueAge from './IssueAge.vue'
import IssueBody from './IssueBody.vue'
import IssueComment from './IssueComment.vue'
import IssueLinks from './IssueLinks.vue'
import IssuePlan from './IssuePlan.vue'

defineProps<{ record: IssueRecord; /** How many of the newest entries stand open. */ limit?: number | undefined }>()
</script>

<template>
  <div class="brief">
    <IssuePlan :issue="record.issue" line />
    <IssueAge :issue="record.issue" />
    <IssueLinks :record="record" />
    <IssueBody :issue="record.issue" />
    <IssueHistory :entries="record.entries" :limit="limit" />
    <IssueComment :record="record" />
  </div>
</template>

<style scoped>
.brief { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); }
</style>
