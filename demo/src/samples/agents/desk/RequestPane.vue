<script setup lang="ts">
// One request, whatever it is about, in one frame: who asks, for what, until when; what to look at; why
// it is asked at all and what was done before; and the decision, always in reach.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useAct, type Refused } from '../act'
import AgentMark from '../parts/AgentMark.vue'
import StateMark from '../parts/StateMark.vue'
import TurnBar from '../parts/TurnBar.vue'
import { useWords } from '../parts/words'
import { requestMarks } from '../marks'
import { linkTo } from '../routes'
import { amountOf, isPending, wordsOf, type DeskRow, workedFrom } from '../rules/desk'
import type { Request } from '../model'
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
import DecisionBar from './DecisionBar.vue'
import MailSheet from './MailSheet.vue'

/** `decided`: this one is done, the next one may come. A prop, not an emit: by then the list may show another
 *  request already, and what is unmounted emits nothing. */
const props = defineProps<{ row: DeskRow & { request: Request }; heading: 'h1' | 'h2'; onDecided: (request: Request) => void }>()
const { t } = useI18n()
const route = useRoute()
const { act, busy } = useAct()
const { state } = useStore()
const { euro, when, due, isUrgent, name } = useWords()

const bodies = { payments: PaymentsBody, difference: DifferenceBody, account: AccountBody, question: QuestionBody, review: ReviewBody, scan: ScanBody, restart: RestartBody, send: SendBody }
const request = computed(() => props.row.request)
const closed = computed(() => !isPending(request.value))
const amount = computed(() => amountOf(request.value))
const text = ref('')
const error = ref<Refused | null>(null)
const mailing = ref(false)
const asking = ref(false)
const pane = useTemplateRef<HTMLElement>('pane')
watch(() => request.value.id, () => { text.value = ''; error.value = null; mailing.value = false; asking.value = false })
watch(text, () => { error.value = null })

async function decide(answer: string, given: { reason?: string; text?: string } = {}): Promise<void> {
  const { onDecided, row: { request: decided } } = props
  error.value = await act('decideRequest', { request: decided.id, answer, text: text.value, ...given })
  if (error.value === null) {
    mailing.value = false
    return onDecided(decided)
  }
  // To what settles it: a line of the table, or a field by its name.
  const { at } = error.value
  await nextTick()
  if (at !== undefined) pane.value?.querySelector<HTMLElement>(`#line-${CSS.escape(at)}, [name="${CSS.escape(at)}"]`)?.focus()
}
async function choose(line: string, pay: boolean): Promise<void> {
  error.value = await act('setRefundLine', { request: request.value.id, line, pay })
}
const openRun = computed(() => linkTo('runs.detail', { id: props.row.run.id }))
const change = computed(() => linkTo('agents.detail', { id: props.row.agent.id }, { tool: request.value.tool ?? '' }))
</script>

<template>
  <article ref="pane" class="request" :data-request="request.id" :aria-label="wordsOf(request, request.title)">
    <div class="scroll" tabindex="-1">
      <header>
        <div class="who">
          <AgentMark :agent="row.agent" framed />
          <div><strong>{{ row.agent.name }}</strong><span class="muted">{{ t('agents.desk.askedOn', { time: when(request.askedAt) }) }}</span></div>
          <Button v-if="!closed" class="to-ask" variant="ghost" :label="t('agents.desk.act.ask')" @click="asking = true"><template #icon><Icon name="message-square" /></template></Button>
          <Button v-if="openRun" class="open" size="sm" :to="openRun">{{ t('agents.desk.openRun') }}</Button>
        </div>
        <component :is="heading" class="title">{{ wordsOf(request, request.title) }}</component>
        <p class="lead">
          <strong v-if="amount !== null" class="amount">{{ euro(amount) }}</strong>
          <span>{{ request.lead }}</span>
        </p>
        <TurnBar v-if="!closed" :agent="row.agent.name" :from="workedFrom(row.run, request)" :asked="request.askedAt" :due="request.due" />
        <p v-else class="decided">
          <StateMark :mark="requestMarks[request.state]" />
          {{ t(`agents.desk.decided.${request.state}`, { name: name(request.decidedBy), time: when(request.decidedAt!) }) }}
          <template v-if="request.reason">{{ t('agents.desk.decided.reason', { reason: request.reason }) }}</template>
        </p>
      </header>

      <div class="body">
        <component :is="bodies[request.body.kind]" v-model:text="text" :body="(request.body as never)" :closed="closed" :error="error" @choose="choose" @decide="(answer: string) => decide(answer)" />
        <aside>
          <section>
            <h3>{{ t('agents.desk.why') }}</h3>
            <p>{{ request.rule }}</p>
            <Button v-if="change" variant="ghost" size="sm" :to="change">{{ t('agents.desk.change') }}</Button>
          </section>
          <section><h3>{{ t('agents.desk.did') }}</h3><p>{{ request.did }}</p></section>
          <section v-if="request.cites.length > 0">
            <h3>{{ t('agents.desk.sources') }}</h3>
            <blockquote v-for="cite in request.cites" :key="cite.n">{{ cite.quote }}<footer>{{ find(state, 'sources', cite.source)?.name }}</footer></blockquote>
          </section>
        </aside>
      </div>
      <AskBox v-if="asking" :run="row.run" :agent="row.agent" @close="asking = false" />
    </div>
    <DecisionBar v-if="!closed" :request="request" :busy="busy" :error="error" @decide="decide" @mail="mailing = true" @ask="asking = true" />
    <MailSheet v-if="request.body.kind === 'scan'" v-model="mailing" :mail="request.body.mail" :haulier="request.body.haulier" :busy="busy" :error="error" @send="(mail) => decide('mail', { text: mail })" />
  </article>
</template>

<style scoped>
.request { display: flex; flex-direction: column; min-block-size: 0; block-size: 100%; container-type: inline-size; }
.scroll { flex: 1; min-block-size: 0; overflow: auto; overscroll-behavior: contain; padding: var(--ui-space-6) var(--desk-gutter); outline: none; }
.who { display: flex; align-items: center; gap: var(--ui-space-3); font-size: var(--ui-text-sm); }
.who > div { display: grid; flex: 1 1 auto; min-inline-size: 0; }
@container (max-width: 22rem) { .who > .mark { display: none; } }
.open { margin-inline-start: auto; }
/* In the bar where there is room for it, here on a phone. */
.to-ask { display: none; }
@container (max-width: 34rem) { .to-ask { display: inline-flex; margin-inline-start: auto; } .to-ask + .open { margin-inline-start: 0; } }
.muted { color: var(--ui-muted); }
.title { margin: var(--ui-space-4) 0 0; font-family: var(--ui-font-display); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); line-height: var(--ui-leading-tight); text-wrap: balance; }
.lead { margin: var(--ui-space-2) 0 var(--ui-space-5); display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-3); color: var(--ui-ink-2); }
.amount { font-family: var(--ui-font-figures); font-size: var(--ui-text-lg); color: var(--ui-ink); }
.decided { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); margin: 0; color: var(--ui-ink-2); }
.body { margin-block-start: var(--ui-space-6); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-8); }
aside { display: grid; align-content: start; gap: var(--ui-space-5); font-size: var(--ui-text-sm); }
aside h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
aside p { margin: 0; color: var(--ui-ink-2); max-inline-size: var(--ui-measure); }
aside .ui-button { margin: var(--ui-space-1) 0 0 calc(-1 * var(--ui-space-2)); }
blockquote { margin: 0; color: var(--ui-ink-2); max-inline-size: var(--ui-measure); }
blockquote + blockquote { margin-block-start: var(--ui-space-3); }
blockquote footer { color: var(--ui-muted); }
@container (min-width: 52rem) { .body { grid-template-columns: minmax(0, 1fr) 15rem; } }
</style>
