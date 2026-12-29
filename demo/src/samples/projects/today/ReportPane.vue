<script setup lang="ts">
// A report from outside: what was seen, and a plan that is filled in already.
import { useI18n } from 'vue-i18n'
import { useCommands } from '../commands'
import { useTalk } from '../issue/talk'
import AcceptFields from '../parts/AcceptFields.vue'
import IssueFacts from '../parts/IssueFacts.vue'
import { useAsked } from '../parts/asked'
import type { IssueRecord } from '../server/reads'
import Answer from './Answer.vue'
import Pane from './Pane.vue'

const props = defineProps<{ record: IssueRecord }>()
const { t } = useI18n()
const { acceptIssue, declineIssue } = useCommands()
const asked = useAsked(() => props.record, 'report')
const talk = useTalk()
const strict = { onFailure: 'throw' } as const
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id" :asked="asked">
    <template #facts><IssueFacts :issue="record.issue" :without="['status', 'assignee']" /></template>
    <AcceptFields :record="record" />
    <template #answer>
      <Answer :about="record.issue.id" :at="asked?.at" :label="t('projects.request.word')"
        :first="{ action: 'acceptIssue', label: t('projects.request.acceptIt'), ready: () => talk.isPlanned(record.issue.id), run: (text) => acceptIssue(record.issue, { ...talk.of(record.issue.id).given!, text }, strict) }"
        :second="{ action: 'declineIssue', label: t('projects.request.decline'), missing: t('projects.request.declineMissing'), run: (text) => declineIssue(record.issue, text, strict) }" />
    </template>
  </Pane>
</template>
