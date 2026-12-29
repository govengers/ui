<script setup lang="ts" generic="Message extends ChatMessage">
// AgentDock: the agent's panel in the AppShell's dock slot (D25, D26). The thread is a live list read
// that MessageList draws in turns, the question in a quiet box and the answer over the whole width; the
// Composer asks, in the mode that is set. An answer with a plan can lead the person through it (Tour)
// or do it in front of them (AgentCursor). Everything here carries data-agent-ui, so that the rule
// "what the person presses stops the plan" skips it.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ListResponse, LiveTarget, MutationTarget, NoParameters } from '@/api/runtime'
import { useLiveConnection, useLiveList, useLiveStatus } from '@/api/vue'
import AgentCursor from '../../AgentCursor/AgentCursor.vue'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import type { CitationSource } from '../../Citation/citations'
import CopyButton from '../../CopyButton/CopyButton.vue'
import Icon from '../../Icon/Icon.vue'
import type { DrivePlan } from '../../agent/types'
import { rememberFocus, useKeptFocus } from '../../focus'
import { errorText } from '../../submit'
import Composer from '../Composer/Composer.vue'
import type { ComposerChip, ComposerTrigger } from '../Composer/composer'
import MessageList from '../MessageList/MessageList.vue'
import Tour from '../Tour/Tour.vue'
import AgentAnswer from './AgentAnswer.vue'
import AgentModes from './AgentModes.vue'
import AgentReplies from './AgentReplies.vue'
import AgentRunning from './AgentRunning.vue'
import { titles, type AgentApproval } from './approval'
import { useAsking, type AgentQuestion } from './asking'
import { answering, copyOf, failed, partial, sinceQuestion, streams, thinking, thread, turnOf, written, type AgentAbout, type AgentMode, type ChatMessage } from './dock'
import { useEdge } from './edge'
import { usePlans } from './plans'
import { placeOf, planSteps, runningStep, sentenceOf, type AgentStep } from './steps'

const props = defineProps<{
  /** The thread, e.g. `live.conversation`; read whole without parameters, shown oldest first. */
  conversation: LiveTarget<never, ListResponse<Message>>
  /** Which conversation it is, where the same read brings another one after `renew`: what is not sent yet and the reader's place are kept by it. */
  conversationId?: string | undefined
  /** The call that sends a message, e.g. `calls.sendMessage`; body `{ text, mode, about? }`. */
  send: MutationTarget<NoParameters, AgentQuestion, unknown>
  /** The call that stops the answer being written, e.g. `calls.cancelAnswer`; Stop replaces Send while the agent answers. */
  cancel?: MutationTarget<NoParameters, undefined, unknown> | undefined
  /** The call that runs an answer again, e.g. `calls.retryAnswer`, with the message's id; on the newest answer only. */
  retry?: MutationTarget<{ id: string }, undefined, unknown> | undefined
  /** The call that begins a new conversation, e.g. `calls.newConversation`; its Button stands in the head. */
  renew?: MutationTarget<NoParameters, undefined, unknown> | undefined
  /** The plan attached to an agent message, if any; with it the person chooses what the agent does with a question. */
  planOf?: ((message: Message) => DrivePlan | undefined) | undefined
  /** The ways the server answers in; with one or none there is nothing to choose. */
  modes?: readonly AgentMode[] | undefined
  /** What the agent did or is doing for an agent message, as sentences for the user (D110). */
  stepsOf?: ((message: Message) => AgentStep[] | undefined) | undefined
  /** What an answer rests on: `[1]` in its text is the first of them. */
  sourcesOf?: ((message: Message) => CitationSource[] | undefined) | undefined
  /** The writes an agent message waits for or waited for (D111). */
  approvalOf?: ((message: Message) => AgentApproval | undefined) | undefined
  /** The call that answers an approval, e.g. `calls.decideWrites`, with the message's id; one answer covers all writes of the message. */
  decide?: MutationTarget<{ id: string }, { confirm: boolean }, unknown> | undefined
  /** What went along with a question, shown under it: the record that was open, a file. */
  aboutOf?: ((message: Message) => readonly AgentAbout[] | undefined) | undefined
  /** Questions a new user can start with, translated by the page; the first three show while the thread is empty. */
  suggestions?: string[] | undefined
  /** Short answers to the newest answer, where the agent asked something: a press sends one as it stands. The first four show. */
  repliesOf?: ((message: Message) => readonly string[] | undefined) | undefined
  /** Signs that open a list in the composer: commands, records. */
  triggers?: readonly ComposerTrigger[] | undefined
  /** Files can go along with a question: picked, pasted or dropped they come as `files`. A text narrows them as `accept` does. */
  attach?: boolean | string | undefined
  /** Mutating actions drive mode may submit without a pause, from DESIGN.md (D27). */
  unattended?: string[] | undefined
  /** Default ui.agent. */
  title?: string | undefined
  /** What it can be asked about, over the empty thread: "Ask about customers, orders and payments." */
  hint?: string | undefined
  /** The agent's picture; a bot icon without one. */
  avatar?: string | undefined
}>()

const mode = defineModel<AgentMode>('mode', { default: 'chat' })
/** What goes along with the next question: the record that is open, a file. The person can take it away. */
const about = defineModel<readonly ComposerChip[]>('about', { default: () => [] })
const emit = defineEmits<{ navigate: [path: string]; close: []; running: [running: boolean, ended?: 'done' | 'stopped' | 'failed']; source: [source: CitationSource, message: Message]; files: [files: File[]]; retryFile: [id: string] }>()
defineSlots<{
  /** In the head, before the plus: a Menu of earlier conversations. */
  head?: () => unknown
  /** In place of AgentApproval: a DecisionCard of your own. */
  approval?: (scope: { message: Message; approval: AgentApproval }) => unknown
  /** After Copy and Try again under the newest answer: a rating. */
  foot?: (scope: { message: Message }) => unknown
}>()

const { t } = useI18n()
const list = useLiveList(props.conversation)
const connection = useLiveConnection()
const link = useLiveStatus()
const messages = computed(() => thread(list.items.value))
const newest = computed(() => messages.value.at(-1))
const heading = computed(() => props.title ?? t('ui.agent'))
const lone = (message: Message): boolean => written(message) || failed(message) || message.role === 'user' || !!props.planOf?.(message) || !!props.approvalOf?.(message) || !!props.stepsOf?.(message)?.length
/** An answer without a word yet is no row: the line of what the agent does stands for it. */
const turns = computed(() => messages.value.filter(lone).map(turnOf))

/** What the agent does right now; it stands in for Thinking, so that one status shows. */
const activity = computed(() => {
  const step = newest.value && runningStep(props.stepsOf?.(newest.value))
  return step && sentenceOf(step)
})
const thinks = computed(() => thinking(messages.value) && activity.value === undefined)
/** The newest one since the last question: one before it was said in its time, and would keep everything after it from being said. */
const asking = computed(() => sinceQuestion(messages.value).filter((message) => props.approvalOf?.(message)).at(-1))
const approval = computed(() => asking.value && props.approvalOf?.(asking.value))
/** What it waits for. What came of it the DecisionCard says itself. */
const request = computed(() => (approval.value?.status === 'pending' ? t('ui.approvalNeeded', { writes: titles(approval.value) }) : undefined))
/** An earlier write can fail while the person is at the next question: that is said, too. */
const troubles = computed(() => new Map(messages.value.flatMap((message) => {
  const one = props.approvalOf?.(message)
  return one ? [[message.id, { one, why: one.error }] as const] : []
})))
const late = ref('')
watch(troubles, (now, before) => {
  for (const [id, { one, why }] of now) if (why && id !== asking.value?.id && before.has(id) && before.get(id)!.why !== why) late.value = `${titles(one)}: ${why}`
})
/** Said once each; the answers themselves are said by the list. Between two steps it still thinks, which nobody needs to hear again. */
const status = computed(() => request.value ?? activity.value ?? (thinks.value && newest.value?.role === 'user' ? t('ui.thinking') : ''))

const { ask, stop, again, suggest, begin, starts, waiting, refused } = useAsking({
  messages: () => messages.value, connection: () => connection.value,
  send: () => props.send, cancel: () => props.cancel, retry: () => props.retry, renew: () => props.renew, mode: () => mode.value, about,
})
const instance = getCurrentInstance()
/** Whether the page does something with it: a source without an address has no Open then, a dock that cannot close no X, and a link is the browser's. */
const listens = (event: 'onSource' | 'onClose' | 'onNavigate'): boolean => instance?.vnode.props?.[event] !== undefined
const goes = listens('onNavigate') ? { navigate: (path: string) => emit('navigate', path) } : {}
const refusal = (of: string | undefined): string | undefined => (refused.value !== undefined && refused.value.of === of ? refused.value.why : undefined)

const replies = computed(() => {
  const message = newest.value
  if (!message || message.role === 'user' || streams(message) || failed(message) || approval.value?.status === 'pending') return []
  return props.repliesOf?.(message)?.slice(0, 4) ?? []
})

const composer = ref<{ focus(): void; insert(text: string): void; takeBack(): void } | null>(null)
defineExpose({
  /** Into the field: a record was put beside the next question, somebody pressed a key. */
  focus: () => composer.value?.focus(),
})
const place = computed(() => ['agent', props.conversation.path, props.conversationId].filter(Boolean).join('.'))
// Another conversation stands here now: what waits was a question to the one before, and is the person's again. A plan ends with the answer it came from, also when that one is written once more.
watch(messages, (now, before) => {
  const from = run.value && now.find((message) => message.id === run.value?.id)
  if (run.value && !(from && props.planOf?.(from))) drop()
  if (before.length > 0 && !before.some(({ id }) => now.some((message) => message.id === id))) composer.value?.takeBack()
})
function repeat(text = messages.value.filter((message) => message.role === 'user').at(-1)?.text): void {
  if (text) composer.value?.insert(text)
}

// Guide and drive, one plan at a time. The shell collapses the dock while one runs (AppShell
// dockCollapsed), so that the plan reaches the page.
const { run, running, showing, driving, start, step, asks, ended, takeOver, resume, drop } = usePlans((now, how) => emit('running', now, how))
/** Written once more, an answer takes its plan along: what runs of it ends first. */
function once(id: string): void {
  if (run.value?.id === id) drop()
  again(id)
}
const runOf = (id: string) => (run.value?.id === id ? run.value : undefined)
/** The one line that is left of the dock on a phone while a plan runs. */
const strip = computed(() => {
  if (!run.value || run.value.way === 'show') return t('ui.agentShowing')
  if (run.value.asks) return t('ui.agentWaits', placeOf(run.value.plan, run.value.index))
  return [t('ui.stepOf', placeOf(run.value.plan, run.value.index)), runningStep(planSteps(run.value.plan, run.value))?.label].filter(Boolean).join(': ')
})

const root = ref<HTMLElement | null>(null)
const { pulled, on: edge, value: separator } = useEdge(root)
/** The Button that was pressed goes with what it stood under: the focus goes on to the writing, but opens no keyboard over the answer. */
const writing = (): HTMLElement | null | undefined => (matchMedia('(pointer: coarse)').matches ? undefined : root.value?.querySelector<HTMLElement>('.ui-agent-dock__composer textarea'))
useKeptFocus(root, writing)
/** Safari gives the Button that is pressed no focus and takes it from the field: whoever pressed goes on there, too. */
function press(act: () => void): void {
  act()
  if (document.activeElement === document.body) writing()?.focus()
}

// Where the shell leaves only the strip, "Do it" goes out of sight with the thread: the focus is on the way to stop.
const stripped = ref<HTMLElement | null>(null)
watch(running, async (now) => {
  if (!now || !root.value?.contains(document.activeElement)) return
  await nextTick()
  if (stripped.value?.closest('.ui-app-shell[data-dock-collapsed][data-dock-over]')) stripped.value.querySelector('button')?.focus({ preventScroll: true })
})

// Opened by a press: the person wants to write. Closed, they are back at the Button that opens it.
const opener = document.activeElement
const pressed = navigator.userActivation?.isActive ?? (opener !== null && opener !== document.body)
const back = rememberFocus(opener)
onBeforeUnmount(() => {
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || (active !== document.body && !root.value?.contains(active))) return
  active.blur() // the shell keeps it on the page while it slides out
  void nextTick(() => {
    if (document.activeElement !== document.body) return // the dock of another conversation has taken it
    const button = document.querySelector<HTMLElement>('[data-agent-open]')
    if (button) button.focus()
    else back()
  })
})
</script>

<template>
  <section ref="root" class="ui-agent-dock" data-agent-ui :data-pulled="pulled || undefined" :aria-label="heading">
    <div class="ui-agent-dock__edge" tabindex="0" :aria-label="t('ui.agentWidth')" v-bind="separator" v-on="edge" />
    <header class="ui-agent-dock__head">
      <Avatar v-if="avatar" :name="heading" :src="avatar" size="sm" />
      <Icon v-else name="bot" class="ui-agent-dock__bot" />
      <h2 class="ui-agent-dock__title">{{ heading }}</h2>
      <slot name="head" />
      <Button v-if="renew && messages.length > 0" size="sm" variant="ghost" :label="t('ui.agentNew')" :data-action="renew.name" :loading="waiting === renew.name" @click="press(begin)"><template #icon><Icon name="plus" /></template></Button>
      <Button v-if="listens('onClose')" size="sm" variant="ghost" :label="t('ui.close')" @click="emit('close')"><template #icon><Icon name="x" /></template></Button>
    </header>
    <!-- On a phone and a tablet the shell leaves this much of the dock while a plan runs. -->
    <div v-if="running" ref="stripped" class="ui-agent-dock__strip">
      <AgentRunning :text="strip" :waits="run?.asks" />
      <Button size="sm" @click="takeOver"><template #icon><Icon name="hand" /></template>{{ run?.way === 'do' && !run.asks ? t('ui.takeOver') : t('ui.stop') }}</Button>
    </div>
    <p v-if="refusal(renew?.name)" class="ui-agent-dock__refused" role="alert">{{ refusal(renew?.name) }}</p>
    <MessageList
      class="ui-agent-dock__log" variant="turns" me="user" :place-key="place" :waits="approval?.status === 'pending' ? t('ui.approvalBelow') : undefined" :messages="turns" :author-of="(from) => ({ name: from === 'agent' ? heading : t('ui.messageYou') })" :label="t('ui.conversation')"
      :loading="list.loading.value" :error="list.error.value && errorText(list.error.value, t)" @reload="list.retry()" @leave="composer?.focus()"
    >
      <template #text="{ message: { message } }">
        <!-- On one line: the text keeps its own spaces, and those written here would be some. -->
        <template v-if="message.role === 'user'">{{ message.text }}<ul v-if="aboutOf?.(message)?.length" class="ui-agent-dock__about" role="list"><li v-for="one in aboutOf(message)" :key="one.id"><Icon :name="one.icon ?? 'link'" size="sm" /><span>{{ one.label }}</span></li></ul></template>
        <AgentAnswer
          v-else :message="message" :newest="message.id === newest?.id" :steps="stepsOf?.(message)" :sources="sourcesOf?.(message)" :approval="approvalOf?.(message)" :decide="decide" :plan="planOf?.(message)" :run="runOf(message.id)"
          :retry="retry?.name" :retrying="waiting === message.id" :refused="refusal(message.id)"
          @start="start(message.id, planOf!(message)!, $event)" @stop="takeOver" @resume="resume" @retry="press(() => once(message.id))"
          v-on="{ ...goes, ...(listens('onSource') ? { source: (source: CitationSource) => emit('source', source, message) } : {}) }"
        >
          <template v-if="$slots.approval && approvalOf?.(message)" #approval><slot name="approval" :message="message" :approval="approvalOf(message)!" /></template>
          <template v-if="$slots.foot" #foot><slot name="foot" :message="message" /></template>
        </AgentAnswer>
      </template>
      <template #actions="{ message: { message } }">
        <Button v-if="message.role === 'user'" size="sm" variant="ghost" :label="t('ui.agentReuse')" @click="repeat(message.text)"><template #icon><Icon name="pencil" /></template></Button>
        <CopyButton v-else-if="message.id !== newest?.id && written(message) && !partial(message)" :value="copyOf(message, sourcesOf?.(message))" :label="t('ui.agentCopy')" icon-only />
      </template>
      <template #empty>
        <p class="ui-agent-dock__hint">{{ hint ?? t(planOf ? 'ui.agentEmpty' : 'ui.agentEmptyAsk') }}</p>
        <AgentReplies v-if="suggestions?.length" :texts="suggestions.slice(0, 3)" :waiting="waiting" :refused="refused" @say="press(() => suggest($event))" />
      </template>
      <template #end>
        <AgentRunning v-if="thinks" class="ui-agent-dock__thinking" :text="t('ui.thinking')" :since="newest?.createdAt" />
        <AgentReplies v-else-if="replies.length > 0" class="ui-agent-dock__replies" role="group" :aria-label="t('ui.agentReplies')" :texts="replies" :waiting="waiting" :refused="refused" @say="press(() => suggest($event))" />
      </template>
    </MessageList>
    <p class="ui-visually-hidden" aria-live="polite">{{ status }}</p>
    <p class="ui-visually-hidden" aria-live="polite">{{ late }}</p>
    <Composer
      ref="composer" v-model:chips="about" class="ui-agent-dock__composer" :label="t('ui.askAgent')" :send="ask" :stamp="mode" require-text :unfolded="planOf !== undefined && mode !== 'chat'" :action="send.name" :answering="answering(messages) || starts" :stop="starts ? undefined : stop" :stop-action="cancel?.name" :hold="failed(newest) || refused !== undefined || approval?.status === 'pending'" :offline="link === 'reconnecting'"
      :triggers="triggers" :attach="attach" :draft-key="place" :autofocus="pressed" @last="repeat()" @files="emit('files', $event)" @retry="emit('retryFile', $event)"
    >
      <template v-if="planOf && modes?.length !== 0 && modes?.length !== 1" #tools><AgentModes v-model="mode" :modes="modes" /></template>
    </Composer>
    <Tour :plan="showing" @step="step" @done="ended('done')" @close="ended('stopped')" />
    <AgentCursor ref="cursor" :plan="driving" :unattended="unattended" v-on="goes" @step="step" @asks="asks" @done="ended('done')" @stopped="ended('stopped')" @error="ended('failed', $event)" />
  </section>
</template>

<style scoped src="./AgentDock.css"></style>
