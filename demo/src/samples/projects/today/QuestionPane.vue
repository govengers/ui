<script setup lang="ts">
// A colleague asks something: the question in full on top, what hangs on the answer, what it is about below, the
// answer at the foot.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import { useTalk } from '../issue/talk'
import Hangs from '../parts/Hangs.vue'
import IssueFacts from '../parts/IssueFacts.vue'
import IssueHistory from '../parts/IssueHistory.vue'
import IssueText from '../parts/IssueText.vue'
import { useAsked } from '../parts/asked'
import { isFor, type Request } from '../rules/today'
import type { IssueRecord } from '../server/reads'
import Answer from './Answer.vue'
import Pane from './Pane.vue'

const props = defineProps<{ request: Request; record: IssueRecord }>()
const { t } = useI18n()
const { firstNameOf } = useDirectory()
const { addComment } = useCommands()
const asked = useAsked(() => props.record, 'question')
const begun = useTalk().of(props.request.id)
/** What is written to somebody else is a word beside it, and the question stays. */
const answers = computed(() => isFor(firstNameOf(props.request.by), begun.word))
const strict = { onFailure: 'throw' } as const
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id" :asked="asked">
    <template #facts><IssueFacts :issue="record.issue" :without="['assignee']" /></template>
    <Hangs :record="record" />
    <IssueText :issue="record.issue" />
    <IssueHistory :entries="record.entries" :except="asked?.told" />
    <template #answer>
      <Answer :about="request.id" :at="answers ? request.at : undefined" :label="t('projects.request.answer', { name: firstNameOf(request.by) })"
        :first="answers ? { action: 'addComment', label: t('projects.request.answerSend'), missing: t('projects.request.answerMissing'), run: (text) => addComment(record.issue, text, { answers: asked?.told[0], ...strict }) } : { action: 'addComment', label: t('projects.request.commentSend'), run: (text) => addComment(record.issue, text, strict) }" />
    </template>
  </Pane>
</template>
