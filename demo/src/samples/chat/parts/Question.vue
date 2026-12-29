<script setup lang="ts">
// A question put to one person, with what the answer costs. It waits for the server, because it is
// money, and can be taken back until whoever asked has acted on it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DecisionCard from '../../../../../ui/blocks/DecisionCard/DecisionCard.vue'
import type { Decision as Answer, DecisionValue } from '../../../../../ui/blocks/DecisionCard/decision'
import { useAct } from '../act'
import { decideRequest, reasonId, saveReason, withdrawDecision } from '../commands/decide'
import { canWithdraw, contingencyLeft, leftAfter } from '../derive/decisions'
import { personOf } from '../derive/places'
import { state } from '../state'
import type { Message } from '../types'
import { useWords } from '../words'

const props = defineProps<{ message: Message; /** It is only looked up here: the answer is given where it was asked. */ quoted?: boolean | undefined }>()
const { t } = useI18n()
const { ask } = useAct()
const words = useWords()

const decision = computed(() => props.message.decision!)
const mine = computed(() => decision.value.of === state.me)
const values = computed<DecisionValue[]>(() => {
  const { amount, project, status, values: facts } = decision.value
  const left = leftAfter(state, decision.value)
  return [
    ...(amount === undefined ? [] : [{ label: t('chat.decision.amount'), value: words.money(amount), lead: true }]),
    ...facts,
    ...(left === undefined || project === undefined ? [] : [{ label: t('chat.decision.left'), value: words.money(left), was: status === 'open' ? words.money(contingencyLeft(state, project)) : undefined }]),
  ]
})
const answer = computed(() => {
  const { status, of, decidedAt, note } = decision.value
  if (status === 'open' || status === 'expired') return undefined
  if (status === 'withdrawn') return { by: words.who(props.message.from), reason: t('chat.decision.changed', { name: words.short(props.message.from) }) }
  return { by: mine.value ? t('chat.person.youBy') : personOf(state, of).name, at: decidedAt, reason: note }
})
/** Who can answer, where the reader cannot do it here. */
const waitsFor = computed(() => (mine.value ? (props.quoted ? t('chat.results.you') : undefined) : props.message.state === undefined ? words.who(decision.value.of) : undefined))
const id = (): string => props.message.id
const decide = ({ approved, reason }: Answer): Promise<unknown> => ask(() => decideRequest({ id: id(), status: approved ? 'approved' : 'declined', note: reason }))
/** Whoever looks something up in the channel before saying why finds it again. */
const why = computed({ get: () => state.drafts[reasonId(id())]?.text ?? '', set: (text) => void saveReason({ id: id(), text }) })
const takeBack = (): Promise<unknown> => ask(() => withdrawDecision({ id: id() }))
</script>

<template>
  <DecisionCard
    v-model:why="why" class="question" :title="decision.title" :values="values" :due="decision.until" :status="decision.status" :answer="answer"
    :approve-label="decision.amount === undefined ? t('chat.decision.approve') : t('chat.decision.approveAmount', { amount: words.money(decision.amount) })" :decline-label="t('chat.decision.decline')" :reason-label="t('chat.decision.reason', { name: words.short(message.from) })"
    :decide="mine && !quoted ? decide : undefined" :waits-for="waitsFor" :take-back="canWithdraw(state, message) && !quoted ? takeBack : undefined" action="decideRequest" take-back-action="withdrawDecision"
  />
</template>

<style scoped>
.question { max-width: 34rem; margin-block: var(--ui-space-2); }
</style>
