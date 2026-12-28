<script setup lang="ts">
// AgentApproval: the writes an agent message waits for, with their exact values, and one answer for
// all of them (D111). It changes nothing itself: the push that follows the call moves the status. It
// takes no focus when it appears; after a press the focus goes to the line that says the decision.
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MutationTarget } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatAge } from '../../format'
import type { AgentApproval } from './approval'

const props = defineProps<{
  /** The id of the message that asks, the call's parameter. */
  id: string
  approval: AgentApproval
  /** The call that answers, e.g. `calls.decideWrites`; none shows no buttons. */
  decide?: MutationTarget<{ id: string }, { confirm: boolean }, unknown> | undefined
}>()

const { t, locale } = useI18n()
const connection = useLiveConnection()
const uid = useId()
const root = ref<HTMLElement | null>(null)
const decided = ref<HTMLElement | null>(null)
/** The pressed answer, from the press until the status moves or the call is refused. */
const answer = ref<'approve' | 'decline'>()
const failure = ref('')
const danger = computed(() => props.approval.writes.some(write => write.danger === true))
const outcome = computed(() => {
  if (props.approval.status === 'declined') return t('ui.declined')
  return props.approval.by ? t('ui.approvedBy', { by: props.approval.by }) : t('ui.approved')
})

async function press(confirm: boolean) {
  if (!props.decide || answer.value) return
  answer.value = confirm ? 'approve' : 'decline'
  failure.value = ''
  try {
    await connection.value.call(props.decide, { id: props.id }, { confirm })
  } catch (error) {
    if (props.approval.status !== 'pending') return // the decision came first; it says more than a late refusal
    answer.value = undefined
    failure.value = error instanceof Error ? error.message : String(error)
  }
}

watch(() => props.approval.status, async () => {
  const pressed = answer.value !== undefined
  answer.value = undefined
  failure.value = ''
  await nextTick()
  // Only a focus the vanished button held moves; a reader who went on stays where they are.
  const active = document.activeElement
  if (pressed && (active === null || active === document.body || root.value?.contains(active))) decided.value?.focus()
})
</script>

<template>
  <div ref="root" class="ui-agent-approval" role="group" :aria-labelledby="approval.writes.map((_, index) => `${uid}-${index}`).join(' ')" :data-state="approval.status">
    <p v-if="approval.status !== 'pending'" ref="decided" class="ui-agent-approval__decided" tabindex="-1">
      <Icon :name="approval.status === 'approved' ? 'check' : 'x'" />
      <span>{{ outcome }}<template v-if="approval.decidedAt">, <time :datetime="approval.decidedAt">{{ formatAge(approval.decidedAt, locale) }}</time></template></span>
    </p>
    <template v-for="(write, index) in approval.writes" :key="index">
      <component :is="approval.status === 'pending' ? 'div' : 'details'" v-if="write.details?.length" class="ui-agent-approval__write">
        <component :is="approval.status === 'pending' ? 'p' : 'summary'" :id="`${uid}-${index}`" class="ui-agent-approval__title">{{ write.title }}</component>
        <dl class="ui-agent-approval__details">
          <template v-for="detail in write.details" :key="detail.label"><dt>{{ detail.label }}</dt><dd>{{ detail.value }}</dd></template>
        </dl>
      </component>
      <p v-else :id="`${uid}-${index}`" class="ui-agent-approval__title">{{ write.title }}</p>
    </template>
    <p v-if="approval.error" class="ui-agent-approval__error">{{ approval.error }}</p>
    <p v-if="failure" class="ui-agent-approval__error" role="alert">{{ failure }}</p>
    <div v-if="approval.status === 'pending' && decide" class="ui-agent-approval__actions">
      <!-- Two answers to one call: only Approve carries its name, so the name points at one control (D23). -->
      <Button size="sm" :loading="answer === 'decline'" :disabled="answer === 'approve'" @click="press(false)">{{ t('ui.decline') }}</Button>
      <Button size="sm" :variant="danger ? 'danger' : 'primary'" :data-action="decide.name" :loading="answer === 'approve'" :disabled="answer === 'decline'" @click="press(true)">{{ t('ui.approve') }}</Button>
    </div>
  </div>
</template>

<style scoped>
.ui-agent-approval { display: flex; flex-direction: column; gap: var(--ui-space-2); padding: var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-card); background: var(--ui-surface); color: var(--ui-ink); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-agent-approval__title { font-weight: var(--ui-weight-semibold); }
summary.ui-agent-approval__title { font-weight: var(--ui-weight-medium); cursor: pointer; }
.ui-agent-approval__details { display: grid; grid-template-columns: fit-content(40%) 1fr; gap: var(--ui-space-1) var(--ui-space-3); margin: var(--ui-space-2) 0 0; }
.ui-agent-approval__details dt { color: var(--ui-muted); }
/* The exact value: its own line breaks and spaces stay, a long one wraps and is never cut. */
.ui-agent-approval__details dd { min-width: 0; margin: 0; white-space: pre-wrap; }
.ui-agent-approval__decided { display: flex; gap: var(--ui-space-2); color: var(--ui-ink-2); }
.ui-agent-approval__decided > .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-md, 1.25rem)) / 2); }
.ui-agent-approval__error { color: var(--ui-danger); }
.ui-agent-approval__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--ui-space-2); }
@media (pointer: coarse) {
  summary.ui-agent-approval__title { padding-block: calc((var(--ui-touch-min) - 1lh) / 2); }
}
</style>
