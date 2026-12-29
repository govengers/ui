<script setup lang="ts">
// An issue in one column: beside the board and the list, and as the page of a phone. What somebody asks of
// the person first, where it stands and its plan, then what it says, what it waits for and what was said.
// On a phone the plan is two lines. A report has a form in its place: nobody has planned anything about it yet.
import { computed } from 'vue'
import AcceptFields from '../parts/AcceptFields.vue'
import AskedBox from '../parts/Asked.vue'
import IssueHistory from '../parts/IssueHistory.vue'
import Said from '../parts/Said.vue'
import { useAsked } from '../parts/asked'
import { useStanding } from '../parts/standing'
import type { IssueRecord } from '../server/reads'
import IssueAge from './IssueAge.vue'
import IssueBody from './IssueBody.vue'
import IssueComment from './IssueComment.vue'
import IssueLinks from './IssueLinks.vue'
import IssuePlan from './IssuePlan.vue'
import IssueSummary from './IssueSummary.vue'
import { useTalk } from './talk'

const props = defineProps<{ record: IssueRecord; /** How many of the newest entries stand open. */ limit?: number | undefined; /** It is a page of its own: its head says where the issue stands, and the field for the next word stays at the lower edge of the screen. */ stays?: boolean | undefined; /** The plan is said in two lines and changed in a Sheet. */ folds?: boolean | undefined }>()
const talk = useTalk()
const { sentenceOf } = useStanding()
const report = computed(() => props.record.issue.status === 'triage')
const asked = useAsked(() => props.record)
</script>

<template>
  <div class="brief">
    <p v-if="!stays && !report" class="stands"><Said :text="sentenceOf(record.issue)" leads /></p>
    <AskedBox v-if="asked" :asked="asked" />
    <IssueSummary v-if="folds && !report" :issue="record.issue" />
    <template v-else-if="!report">
      <IssuePlan :issue="record.issue" line />
      <IssueAge :issue="record.issue" />
    </template>
    <IssueBody v-if="!report || record.issue.text || talk.editing" :issue="record.issue" />
    <AcceptFields v-if="report" v-model="talk.given" :record="record" />
    <IssueLinks v-else :record="record" />
    <IssueHistory :entries="record.entries" :except="asked?.told" :limit="limit" />
    <IssueComment :record="record" :stays="stays" />
  </div>
</template>

<style scoped>
.stands { color: var(--ui-ink-2); }
.brief { display: flex; flex-direction: column; gap: var(--ui-space-5); min-width: 0; }
</style>
