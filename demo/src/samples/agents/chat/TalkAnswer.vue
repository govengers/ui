<script setup lang="ts">
// What an agent answered: its steps, the text with its sources, the document it wrote,
// a request it leads to, and where to go on from here.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import type { CitationSource } from '../../../../../ui/Citation/citations'
import FileTile from '../../../../../ui/FileTile/FileTile.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import AgentAnswer from '../../../../../ui/blocks/AgentDock/AgentAnswer.vue'
import AgentReplies from '../../../../../ui/blocks/AgentDock/AgentReplies.vue'
import { useAct } from '../act'
import { paused } from '../marks'
import type { Thread } from '../model'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { sendOf } from '../rules/chat'
import { plainOf } from '../rules/documents'
import { find } from '../rules/tables'
import { questionsOf } from '../rules/tests'
import { useStore } from '../store'
import { answerOf, isUnderWay, sourcesOf, stepsOf, type Line } from './lines'
import KeepQuestion from './KeepQuestion.vue'
import SentNote from './SentNote.vue'
import type { Opened } from './useChat'
import Verdict from './Verdict.vue'
import { useWays } from './ways'

const props = defineProps<{ line: Line; thread: Thread; /** What is open beside the conversation. */ opened?: Opened | undefined; /** Somebody else asked: it can be read, not gone on with. */ reading: boolean }>()
const emit = defineEmits<{ /** One of the ready answers went out, and with it the button that was pressed. */ said: [] }>()
const { t } = useI18n()
const router = useRouter()
const { state } = useStore()
const { act } = useAct()
const { toDocument, toSource } = useWays()
const { time } = useWords()

const message = computed(() => props.line.message)
const answer = computed(() => answerOf(props.line))
const sources = computed(() => sourcesOf(state.value, props.line))
const document = computed(() => (isUnderWay(props.line) && message.value.version === null ? undefined : find(state.value, 'docs', message.value.opens)))
/** Another version has taken its place: what counts is the last one, this one is only a way back to it. */
const replaced = computed(() => (document.value ? message.value.version! < document.value.versions.at(-1)!.n : false))
const isOpen = computed(() => props.opened?.kind === 'document' && props.opened.id === document.value?.id && props.opened.version.n === message.value.version)
/** That a yes is asked for in there is said on the card: on a phone it is another screen. */
const detail = computed(() => {
  if (!document.value) return undefined
  const card = t('agents.chat.document.card', { n: message.value.version, time: time(document.value.versions[(message.value.version ?? 1) - 1]!.at) })
  return document.value.kind === 'notice' && !props.reading && sendOf(state.value, document.value.id) === undefined ? t('agents.chat.document.open', { card }) : card
})
const request = computed(() => find(state.value, 'requests', message.value.request))
/** What has become of it stands where it was asked for: under the document, while that is open beside. */
const isToldBeside = computed(() => request.value?.body.kind === 'send' && props.opened?.id === request.value.body.document)
const goesOn = computed(() => props.line.newest && !props.reading)
const stopped = computed(() => props.line.now === 'stopped')

const open = (source: CitationSource): void => { void router.push(toSource(message.value.id, message.value.cites[sources.value.indexOf(source)]!)) }
/** An agent that is tested with questions can learn from this one. */
const questions = computed(() => questionsOf(state.value, message.value.from))
const kept = computed(() => state.value.cases.find((each) => each.from === message.value.id))
const question = computed(() => plainOf(find(state.value, 'messages', message.value.after)?.text ?? props.thread.title))
const keeping = ref(false)
/** What was not taken, beside the sentence that was pressed. */
const refused = ref<{ of: string; why: string }>()
async function say(text: string): Promise<void> {
  const why = await act('sendMessage', { thread: props.thread.id, text })
  refused.value = why === null ? undefined : { of: text, why: why.text }
  if (why === null) emit('said')
}
const problem = ref<string>()
async function again(): Promise<void> { problem.value = (await act('retryAnswer', { message: message.value.id }))?.text }
</script>

<template>
  <div class="answer">
    <AgentAnswer
      :message="answer" :steps="stepsOf(line)" :sources="sources" :newest="goesOn" :retry="stopped || request ? undefined : 'retryAnswer'" :refused="problem"
      @retry="again" @source="open" @navigate="router.push($event)"
    >
      <p v-if="stopped" class="aside"><Icon name="circle-stop" size="sm" /><span>{{ t(line.text === '' ? 'agents.chat.stoppedEarly' : 'agents.chat.stopped') }}</span><Button v-if="goesOn" size="sm" data-action="retryAnswer" @click="again">{{ t('ui.retry') }}</Button></p>
      <p v-if="line.pausedSince !== undefined" class="aside"><StateMark :mark="paused" word /></p>
      <RouterLink v-if="document && replaced" class="former" :to="toDocument(document.id, message.version!)" :aria-current="isOpen || undefined"><Icon name="file-text" size="sm" />{{ t('agents.chat.document.version', { n: message.version }) }}</RouterLink>
      <FileTile
        v-else-if="document" class="document" :name="document.title" type="text/markdown" :to="toDocument(document.id, message.version ?? undefined)" :current="isOpen"
        :detail="detail"
      />
      <SentNote v-if="request && !isToldBeside" :request="request" />
      <template v-if="!request" #foot><Verdict :message="message" /></template>
    </AgentAnswer>
    <div v-if="message.why" class="aside why">
      <span>{{ t('agents.chat.rate.said', { why: message.why }) }}</span>
      <RouterLink v-if="kept" :to="linkTo('tests.detail', { id: kept.set }, { case: String(kept.n) })!">{{ t('agents.chat.keep.kept', { n: kept.n }) }}</RouterLink>
      <Button v-else-if="questions" size="sm" @click="keeping = true">{{ t('agents.chat.keep.title') }}</Button>
      <KeepQuestion v-if="questions" v-model="keeping" :message="message.id" :question="question" />
    </div>
    <AgentReplies v-if="goesOn && line.now === 'done' && message.next.length > 0" class="next" :texts="message.next" :refused="refused" @say="say" />
  </div>
</template>

<style scoped>
.answer { display: grid; gap: var(--ui-space-3); }
.aside { display: flex; align-items: flex-start; gap: var(--ui-space-2); margin: 0; color: var(--ui-ink-2); }
.aside > .ui-icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-muted); }
/* One line with a button in it. */
.aside:has(button) { align-items: center; }
.aside:has(button) > .ui-icon { margin-block-start: 0; }
/* What was said, and under it what can be made of it where both have no room beside each other. */
.why { flex-wrap: wrap; align-items: center; }
.document { max-inline-size: 26rem; }
.former { display: inline-flex; align-items: center; justify-self: start; gap: var(--ui-space-2); min-block-size: var(--ui-touch-floor); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.former > .ui-icon { color: var(--ui-muted); }
.former[aria-current] { color: var(--ui-ink); }
</style>
