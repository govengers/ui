<script setup lang="ts">
// A colleague asks for a review: what was wanted, what was done about it, and yes or not yet.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import IssueFacts from '../parts/IssueFacts.vue'
import IssueHistory from '../parts/IssueHistory.vue'
import IssueText from '../parts/IssueText.vue'
import type { Request } from '../rules/today'
import type { IssueRecord } from '../server/reads'
import Answer from './Answer.vue'
import Pane from './Pane.vue'

const props = defineProps<{ request: Request; record: IssueRecord }>()
const word = defineModel<string | undefined>()
const { t } = useI18n()
const { firstNameOf } = useDirectory()
const { approveReview, requestChanges } = useCommands()
/** What they wrote when they asked. */
const note = computed(() => props.record.entries.find(({ by, at, text }) => text !== undefined && by === props.request.by && at >= props.request.at))
const strict = { onFailure: 'throw' } as const
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id" :asked="{ by: request.by, at: request.at, says: t('projects.today.review', { name: firstNameOf(request.by) }), text: note?.text }">
    <template #facts><IssueFacts :issue="record.issue" :without="['status', 'assignee']" /></template>
    <IssueText :issue="record.issue" />
    <IssueHistory :entries="record.entries" :except="note?.id" />
    <template #answer>
      <Answer v-model="word" :label="t('projects.request.word')"
        :first="{ action: 'approveReview', label: t('projects.request.approve'), run: (text) => approveReview(record.issue, text, strict) }"
        :second="{ action: 'requestChanges', label: t('projects.request.changes'), missing: t('projects.request.changesMissing', { name: firstNameOf(request.by) }), run: (text) => requestChanges(record.issue, text, strict) }" />
    </template>
  </Pane>
</template>
