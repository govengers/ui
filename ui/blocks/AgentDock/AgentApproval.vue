<script setup lang="ts">
// AgentApproval: the writes an agent message waits for, with their exact values, and one answer for
// all of them (D111), as a DecisionCard. It changes nothing itself: the push that follows the call
// moves the status. It takes no focus when it appears.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MutationTarget } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import Icon from '../../Icon/Icon.vue'
import DecisionCard from '../DecisionCard/DecisionCard.vue'
import type { Decision } from '../DecisionCard/decision'
import { titles, type AgentApproval } from './approval'

const props = defineProps<{
  /** The id of the message that asks, the call's parameter. */
  id: string
  approval: AgentApproval
  /** The call that answers, e.g. `calls.decideWrites`; none shows no buttons. */
  decide?: MutationTarget<{ id: string }, { confirm: boolean }, unknown> | undefined
}>()

const { t } = useI18n()
const connection = useLiveConnection()
const several = computed(() => props.approval.writes.length > 1)
const grave = computed(() => props.approval.writes.find((write) => write.danger === true))
const danger = computed(() => grave.value !== undefined)
/** What it is about: what cannot be undone before the rest. All of them stand in the card. */
const subject = computed(() => (several.value ? t('ui.namesMore', { names: (grave.value ?? props.approval.writes[0]!).title, n: props.approval.writes.length - 1 }) : titles(props.approval)))
/** A deletion among others is named on the Button: "Apply 2 changes" hides it. */
const act = computed(() => (several.value && !danger.value ? t('ui.applyChanges', { count: props.approval.writes.length }) : subject.value))
const answer = computed(() => (props.approval.status === 'pending' ? undefined : { by: props.approval.by, at: props.approval.decidedAt }))

/** Accepted is not decided: the push that moves the status ends the wait, also where it comes first. */
let decided = (): void => {}
watch(() => props.approval.status, () => decided())
async function send({ approved }: Decision): Promise<void> {
  if (!props.decide) return
  const push = new Promise<void>((resolve) => { decided = resolve })
  const call = connection.value.call(props.decide, { id: props.id }, { confirm: approved })
  await Promise.race([push, call.then(() => push)])
}
</script>

<template>
  <DecisionCard
    :title="approval.status === 'pending' ? `${act}?` : subject" :values="several ? undefined : approval.writes[0]?.details"
    :approve-label="act" :danger="danger" :if-approved="danger && !several ? t('ui.cannotUndo') : undefined" reason="none"
    :decide="decide && send" :action="decide?.name" :status="approval.status === 'pending' ? 'open' : approval.status" :answer="answer" :error="approval.error"
  >
    <template v-if="several" #default>
      <ul class="ui-agent-approval">
        <li v-for="(write, index) in approval.writes" :key="index">
          <p class="ui-agent-approval__title" :data-danger="write.danger || undefined">{{ write.title }}<span v-if="write.danger"><Icon name="triangle-exclamation-point" size="sm" />{{ t('ui.cannotUndo') }}</span></p>
          <dl v-if="write.details?.length">
            <div v-for="detail in write.details" :key="detail.label"><dt>{{ detail.label }}</dt><dd>{{ detail.value }}</dd></div>
          </dl>
        </li>
      </ul>
    </template>
  </DecisionCard>
</template>

<style scoped>
/* The values of all writes start on one edge. */
.ui-agent-approval { display: grid; grid-template-columns: fit-content(40%) minmax(0, 1fr); gap: var(--ui-space-1) var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
.ui-agent-approval > li, .ui-agent-approval dl, .ui-agent-approval dl > div { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: baseline; }
.ui-agent-approval > li + li { margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-border); }
.ui-agent-approval__title { display: flex; flex-wrap: wrap; justify-content: space-between; grid-column: 1 / -1; gap: 0 var(--ui-space-3); font-weight: var(--ui-weight-medium); }
.ui-agent-approval__title > span { display: inline-flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-danger); }
.ui-agent-approval dl { margin: 0; }
.ui-agent-approval dt { color: var(--ui-muted); }
/* The exact value: its own line breaks and spaces stay, a long one wraps and is never cut. */
.ui-agent-approval dd { margin: 0; white-space: pre-wrap; }
</style>
