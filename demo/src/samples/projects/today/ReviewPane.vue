<script setup lang="ts">
// A colleague asks for a review: what was wanted, what was done about it, and yes or not yet.
import { useI18n } from 'vue-i18n'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import Hangs from '../parts/Hangs.vue'
import IssueFacts from '../parts/IssueFacts.vue'
import IssueHistory from '../parts/IssueHistory.vue'
import IssueText from '../parts/IssueText.vue'
import { useAsked } from '../parts/asked'
import type { Request } from '../rules/today'
import type { IssueRecord } from '../server/reads'
import Answer from './Answer.vue'
import Pane from './Pane.vue'

const props = defineProps<{ request: Request; record: IssueRecord }>()
const { t } = useI18n()
const { firstNameOf } = useDirectory()
const { approveReview, requestChanges } = useCommands()
const asked = useAsked(() => props.record, 'review')
const strict = { onFailure: 'throw' } as const
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id" :asked="asked">
    <template #facts><IssueFacts :issue="record.issue" :without="['status', 'assignee']" /></template>
    <Hangs :record="record" />
    <IssueText :issue="record.issue" />
    <IssueHistory :entries="record.entries" :except="asked?.told" />
    <template #answer>
      <Answer :about="record.issue.id" :at="request.at" :label="t('projects.request.word')"
        :first="{ action: 'approveReview', label: t('projects.request.approve'), run: (text) => approveReview(record.issue, text, strict) }"
        :second="{ action: 'requestChanges', label: t('projects.request.changes'), missing: t('projects.request.changesMissing', { name: firstNameOf(request.by) }), run: (text) => requestChanges(record.issue, text, strict) }" />
    </template>
  </Pane>
</template>
