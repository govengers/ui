<script setup lang="ts">
// One request, whatever it is about, in one frame: who asks, for what, until when; what to look at; why
// it is asked at all and what was done before; and the decision, always in reach.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { useAct, type Refused } from '../act'
import AgentMark from '../parts/AgentMark.vue'
import TurnBar from '../parts/TurnBar.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { amountOf, isPending, wordsOf, type DeskRow, workedFrom } from '../rules/desk'
import type { Request } from '../model'
import { kept } from '../rules/fares'
import { find } from '../rules/tables'
import { useStore } from '../store'
import AccountBody from './bodies/AccountBody.vue'
import DifferenceBody from './bodies/DifferenceBody.vue'
import PaymentsBody from './bodies/PaymentsBody.vue'
import QuestionBody from './bodies/QuestionBody.vue'
import RestartBody from './bodies/RestartBody.vue'
import ReviewBody from './bodies/ReviewBody.vue'
import ScanBody from './bodies/ScanBody.vue'
import SendBody from './bodies/SendBody.vue'
import AskBox from './AskBox.vue'
import AskButton from './AskButton.vue'
import { noOf, offersOf } from './answers'
import ChangeRule from './ChangeRule.vue'
import DecidedLine from './DecidedLine.vue'
import { useDraft } from './drafts'
import DecisionBar from './DecisionBar.vue'
import MailSheet from './MailSheet.vue'

/** `decided`: this one is done, the next one may come. A prop, not an emit: by then the list may show another
 *  request already, and what is unmounted emits nothing. */
const props = defineProps<{ row: DeskRow & { request: Request }; /** It is the only pane on the screen. */ single: boolean; onDecided: (request: Request) => void }>()
const { t } = useI18n()
const { act, busy } = useAct()
const { state } = useStore()
const { euro, when } = useWords()

const bodies = { payments: PaymentsBody, difference: DifferenceBody, account: AccountBody, question: QuestionBody, review: ReviewBody, scan: ScanBody, restart: RestartBody, send: SendBody }
const request = computed(() => props.row.request)
const closed = computed(() => !isPending(request.value))
const amount = computed(() => amountOf(request.value))
const draft = useDraft(() => request.value.id)
const text = computed({ get: () => draft.value.text, set: (next) => { draft.value.text = next } })
const error = ref<Refused | null>(null)
/** What was pressed and is on its way: an answer, lines of the refunds, the call. It turns there, and nowhere else. */
const pending = ref<ReadonlySet<string>>(new Set())
async function press(what: string, answer: () => Promise<Refused | null>): Promise<Refused | null> {
  pending.value = new Set([...pending.value, what])
  const refused = await answer()
  pending.value = new Set([...pending.value].filter((each) => each !== what))
  return refused
}
let deciding = false
const mailing = ref(false)
const asking = ref(false)
const pane = useTemplateRef<HTMLElement>('pane')
watch(() => request.value.id, () => { error.value = null; mailing.value = false; asking.value = false })
watch(text, () => { error.value = null })

async function decide(answer: string, given: { reason?: string; text?: string } = {}): Promise<void> {
  // The first answer is still on its way: it counts once. A tick that is comes first, and the answer after it.
  if (deciding) return
  deciding = true
  const { onDecided, row: { request: decided } } = props
  const { body } = decided
  error.value = await press(answer, () => act('decideRequest', { request: decided.id, answer, text: text.value, ...(body.kind === 'payments' ? { lines: kept(body.lines).map(({ id }) => id) } : {}), ...given }))
  deciding = false
  if (error.value === null) {
    mailing.value = false
    draft.value.open = null
    return onDecided(decided)
  }
  await lead(error.value)
}
/** Nothing to ask a server for: the booking that is still open is there. */
function look(booking: string): Promise<void> {
  error.value = { text: t('agents.refused.line', { booking }), at: booking }
  return lead(error.value)
}
/** To what settles it: a line of the table, or a field by its name. */
async function lead({ at }: Refused): Promise<void> {
  await nextTick()
  if (at !== undefined) pane.value?.closest('[data-pane]')?.querySelector<HTMLElement>(`#line-${CSS.escape(at)}, [name="${CSS.escape(at)}"]`)?.focus()
}
async function choose(line: string, pay: boolean): Promise<void> {
  error.value = await press(`${pay ? 'pay' : 'leave'}-${line}`, () => act('setRefundLine', { request: request.value.id, line, pay }))
  await nextTick()
  // The button that was pressed is gone: on to the next open line, else to the place the line went to, where one more press takes it back.
  if (document.activeElement === document.body) pane.value?.querySelector<HTMLElement>(`.first button, [name="pay-${CSS.escape(line)}"]`)?.focus()
}
const call = async (): Promise<void> => { error.value = await press('call', () => act('callSupplier', { request: request.value.id })) }
/** What only some of the bodies ask for. */
const more = computed(() => ({
  ...(request.value.body.kind === 'question' ? { answer: request.value.answer } : {}),
  ...(['question', 'payments', 'account'].includes(request.value.body.kind) ? { pending: pending.value } : {}),
}))
</script>

<template>
  <PaneHead :title="row.agent.name" :subtitle="single ? when(request.askedAt) : t('agents.desk.askedOn', { time: when(request.askedAt) })" :level="single ? 1 : 2">
    <template #lead><AgentMark :agent="row.agent" framed /></template>
    <template #actions>
      <AskButton v-if="!closed" :single="single" @click="asking = true" />
      <Button size="sm" :to="linkTo('runs.detail', { id: row.run.id })!">{{ t('agents.desk.openRun') }}</Button>
    </template>
  </PaneHead>
  <article ref="pane" class="request" :data-request="request.id" :data-run="request.run" :aria-label="wordsOf(request, request.title)">
    <header>
      <h2 class="title">{{ wordsOf(request, request.title) }}</h2>
      <p class="lead">
        <strong v-if="amount !== null" class="amount">{{ euro(amount) }}</strong>
        <span>{{ request.lead }}</span>
      </p>
      <TurnBar v-if="!closed" :agent="row.agent.name" :from="workedFrom(row.run, request)" :asked="request.askedAt" :due="request.due" />
      <p v-else class="decided"><DecidedLine :request="request" /></p>
    </header>

    <div class="body">
      <component :is="bodies[request.body.kind]" v-model:text="text" :body="(request.body as never)" :closed="closed" :error="error" v-bind="more" @choose="choose" @call="call" @decide="(answer: string) => decide(answer)" />
      <aside>
        <section>
          <h3>{{ t('agents.desk.why') }}</h3>
          <p>{{ request.rule }}</p>
          <ChangeRule :request="request" :agent="row.agent" />
        </section>
        <section><h3>{{ t('agents.desk.did') }}</h3><p>{{ request.did }}</p></section>
        <section v-if="request.cites.length > 0">
          <h3>{{ t('agents.desk.sources') }}</h3>
          <blockquote v-for="cite in request.cites" :key="cite.n">{{ cite.quote }}<footer>{{ find(state, 'sources', cite.source)?.name }}</footer></blockquote>
        </section>
      </aside>
    </div>
    <AskBox v-if="asking" :run="row.run" :agent="row.agent" @close="asking = false" />
  </article>
  <!-- A question is answered where it stands: then there is no foot. -->
  <PaneFoot v-if="!closed && (noOf(request) || offersOf(request, euro).length > 0)"><DecisionBar :request="request" :pending="pending" :error="error" @decide="decide" @look="look" @mail="mailing = true" /></PaneFoot>
  <MailSheet v-if="request.body.kind === 'scan'" v-model="mailing" :mail="request.body.mail" :haulier="request.body.haulier" :busy="busy" :error="error" @send="(mail) => decide('mail', { text: mail })" />
</template>

<style scoped>
.request { container-type: inline-size; padding-block-end: var(--ui-space-6); }
.title { margin: 0; font-family: var(--ui-font-display); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); line-height: var(--ui-leading-tight); text-wrap: balance; }
.lead { margin: var(--ui-space-2) 0 var(--ui-space-5); display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-3); color: var(--ui-ink-2); }
.amount { font-family: var(--ui-font-figures); font-size: var(--ui-text-lg); color: var(--ui-ink); }
.decided { margin: 0; color: var(--ui-ink-2); }
.body { margin-block-start: var(--ui-space-6); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-8); }
aside { display: grid; align-content: start; gap: var(--ui-space-5); font-size: var(--ui-text-sm); }
aside h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
aside p { margin: 0; color: var(--ui-ink-2); max-inline-size: var(--ui-measure); }
blockquote { margin: 0; color: var(--ui-ink-2); max-inline-size: var(--ui-measure); }
blockquote + blockquote { margin-block-start: var(--ui-space-3); }
blockquote footer { color: var(--ui-muted); }
@container (min-width: 52rem) { .body { grid-template-columns: minmax(0, 1fr) 15rem; } }
</style>
