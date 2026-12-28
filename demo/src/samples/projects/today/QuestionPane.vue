<script setup lang="ts">
// A colleague asks something: the question in full on top, what it is about below, the answer at the foot.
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
const { addComment } = useCommands()
const question = computed(() => props.record.entries.find((entry) => entry.at === props.request.at && entry.text !== undefined))
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id" :asked="{ by: request.by, at: request.at, says: t('projects.today.question', { name: firstNameOf(request.by) }), text: question?.text }">
    <template #facts><IssueFacts :issue="record.issue" :without="['assignee']" /></template>
    <IssueText :issue="record.issue" />
    <IssueHistory :entries="record.entries" :except="question?.id" />
    <template #answer>
      <Answer v-model="word" :label="t('projects.request.answer', { name: firstNameOf(request.by) })"
        :first="{ action: 'addComment', label: t('projects.request.answerSend'), missing: t('projects.request.answerMissing'), run: (text) => addComment(record.issue, text, { onFailure: 'throw' }) }" />
    </template>
  </Pane>
</template>
