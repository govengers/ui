<script setup lang="ts">
// One of the person's own issues, or one of the team that waits: what it is, and the one step that
// comes next. What it waits for stands on top, because nothing else matters until then.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSteady, useUnread } from '../../../../../ui/steady'
import { to } from '../areas'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import IssueFacts from '../parts/IssueFacts.vue'
import IssueHistory from '../parts/IssueHistory.vue'
import IssueText from '../parts/IssueText.vue'
import { nextStep } from '../parts/step'
import type { IssueRecord } from '../server/reads'
import { useWords } from '../words'
import Pane from './Pane.vue'
import { useShown } from './shown'

const props = defineProps<{ record: IssueRecord }>()
const { t } = useI18n()
const { me, nameOf } = useDirectory()
const words = useWords()
const { updateIssue } = useCommands()

const step = computed(() => {
  const { assignee, blocked } = props.record.issue
  const next = assignee !== me.value?.id || blocked ? undefined : nextStep(props.record.issue, me.value?.id)
  return next && { label: t(`projects.issue.${next.word}`), to: next.to }
})
const steady = useSteady(() => step.value?.to, { fresh: true })
const isUnread = useUnread(() => step.value?.to, { fresh: true })
const isShown = useShown()
const run = (): void => { if (step.value) void updateIssue(props.record.issue, { status: step.value.to }) }
useShortcuts(() => t('projects.nav.today'), () => (step.value && isShown() ? [{ keys: 'mod+enter', label: step.value.label, run: () => { if (!isUnread()) run() }, inFields: true }] : []))
</script>

<template>
  <Pane :title="record.issue.title" :issue="record.issue.id">
    <template #facts><IssueFacts :issue="record.issue" :without="record.issue.assignee === me?.id ? ['assignee'] : []" /></template>
    <ul v-if="record.waits.length > 0" class="waits">
      <li v-for="other in record.waits" :key="other.id">
        <Icon name="ban" size="sm" />
        <p>{{ t('projects.issue.waitsFor') }} <RouterLink :to="to('issue', { params: { id: other.id } })!">{{ other.id }} {{ other.title }}</RouterLink><br><span>{{ [nameOf(other.assignee), other.due ? t('projects.today.due', { day: words.day(other.due) }) : ''].filter(Boolean).join(', ') }}</span></p>
      </li>
    </ul>
    <IssueText v-if="record.issue.text" :issue="record.issue" />
    <p v-else class="none">{{ t('projects.issue.noText') }}</p>
    <IssueHistory :entries="record.entries" />
    <template v-if="step" #answer>
      <Button class="step" variant="primary" data-action="updateIssue" keys="mod+enter" v-bind="steady" @click="run">{{ step.label }}</Button>
    </template>
  </Pane>
</template>

<style scoped>
.waits { display: grid; gap: var(--ui-space-3); margin: 0; padding: var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); list-style: none; }
.waits > li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-3); }
.waits :first-child { margin-block-start: 0.15em; }
.waits a { color: inherit; font-weight: var(--ui-weight-semibold); }
.none { color: var(--ui-muted); }
@container pane (max-width: 36rem) { .step { width: 100%; } }
</style>
