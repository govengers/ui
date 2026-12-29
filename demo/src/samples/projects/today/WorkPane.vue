<script setup lang="ts">
// One of the person's own issues, or one of the team that waits: what it is, and the one step that
// comes next. What it waits for stands on top, because nothing else matters until then.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSteady, useUnread } from '../../../../../ui/steady'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import Hangs from '../parts/Hangs.vue'
import IssueFacts from '../parts/IssueFacts.vue'
import IssueHistory from '../parts/IssueHistory.vue'
import IssueText from '../parts/IssueText.vue'
import { nextStep } from '../parts/step'
import type { IssueRecord } from '../server/reads'
import Pane from './Pane.vue'
import { useShown } from './shown'

const props = defineProps<{ record: IssueRecord }>()
const { t } = useI18n()
const { me } = useDirectory()
const { updateIssue } = useCommands()

const step = computed(() => {
  const { assignee, blocked } = props.record.issue
  const next = assignee !== me.value?.id || blocked ? undefined : nextStep(props.record.issue, me.value?.id)
  return next && { label: t(`projects.issue.${next.word}`), to: next.to }
})
const { isShown, arrived } = useShown()
const steady = useSteady(() => step.value?.to, { fresh: arrived() })
const isUnread = useUnread(() => step.value?.to, { fresh: arrived() })
const run = (): void => { if (step.value) void updateIssue(props.record.issue, { status: step.value.to }) }
useShortcuts(() => t('projects.nav.today'), () => (step.value && isShown() ? [{ keys: 'mod+enter', label: step.value.label, run: () => { if (!isUnread()) run() }, inFields: true }] : []))
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id">
    <template #facts><IssueFacts :issue="record.issue" :without="record.issue.assignee === me?.id ? ['assignee'] : []" /></template>
    <Hangs :record="record" />
    <IssueText v-if="record.issue.text" :issue="record.issue" />
    <p v-else class="none">{{ t('projects.issue.noText') }}</p>
    <IssueHistory :entries="record.entries" />
    <template v-if="step" #answer>
      <Button class="step" variant="primary" data-action="updateIssue" keys="mod+enter" v-bind="steady" @click="run">{{ step.label }}</Button>
    </template>
  </Pane>
</template>

<style scoped>
.none { color: var(--ui-muted); }
@container ui-pane (max-width: 36rem) { .step { width: 100%; } }
</style>
