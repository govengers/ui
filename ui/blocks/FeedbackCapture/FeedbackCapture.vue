<script setup lang="ts">
// FeedbackCapture (D65): somebody says what went wrong, in one sentence, and goes back to work. On open it
// freezes what a developer needs (the last errors, failed requests, the browser) and, through the
// screenshot hook, the page before the dialog covers it. All of it is shown in words and each part can
// stay here; "as data" prints exactly what is sent. It goes over REST, so a report leaves while the
// socket is down, and without any connection it is kept and goes when there is one.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MutationTarget, NoParameters } from '@/api/runtime'
import { useLivePair } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Disclosure from '../../Disclosure/Disclosure.vue'
import Field from '../../Field/Field.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { toast } from '../../Toast/toast'
import { controlsIn } from '../../focus'
import { useSubmit } from '../../submit'
import { buildReport, collectEnvironment, feedbackBuffer, runScreenshotHook, type FeedbackBuffer, type FeedbackReport, type FeedbackSeverity, type FeedbackSnapshot, type FeedbackType } from './feedback'
import FeedbackDetails from './FeedbackDetails.vue'
import FeedbackShot from './FeedbackShot.vue'

const props = defineProps<{
  /** Open state (v-model). */
  modelValue?: boolean | undefined
  /** The create call, e.g. calls.createFeedback; the report is its body. */
  send: MutationTarget<NoParameters, FeedbackReport, unknown>
  /** The ring buffer; the one installFeedbackBuffer() put on the page by default. */
  buffer?: FeedbackBuffer | undefined
  /** Captures the page as a data URL (html2canvas-pro in the project); runs before the dialog opens, given up after 3 s. */
  screenshot?: (() => Promise<string | null | undefined>) | undefined
  /** The build's version, for the environment. */
  version?: string | undefined
  /** "Report this" beside an error: what it is about, and a first sentence. Read when it opens. */
  prefill?: { type?: FeedbackType | undefined; text?: string | undefined; about?: string | undefined } | undefined
  /** How the report can be asked for later, from the server's answer: "FB-214". It stands in the thank you. */
  receipt?: ((answer: unknown) => string | undefined) | undefined
  /** Open in the page flow through Dialog's inline, frozen at mount; docs and previews only. */
  inline?: boolean | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [open: boolean]; sent: [report: FeedbackReport, answer: unknown] }>()
const { t } = useI18n()
const pair = useLivePair()

const form = reactive<{ type: FeedbackType; text: string; severity: FeedbackSeverity }>({ type: 'bug', text: '', severity: 'medium' })
/** For an idea or a question nobody needs to see an error log; who wants to can add it. */
const technical = ref<boolean>()
const withDetails = computed({ get: () => technical.value ?? form.type === 'bug', set: (on: boolean) => { technical.value = on } })
const left = ref<ReadonlySet<number>>(new Set())
const about = ref<string>()
const snapshot = shallowRef<FeedbackSnapshot>()
/** The picture with what was covered, and whether it stays here. Left out and added again it is as black as it was. */
const picture = ref<string>()
const leftOut = ref(false)
/** Which picture it is: with another one nothing is covered. Two pictures of a page may be the same text. */
const taken = ref(0)
const capturing = ref(false)
/** A new form for a new report: a field that was used and emptied would open red. */
const generation = ref(0)

const types = computed(() => (['bug', 'idea', 'question'] as const).map((value) => ({ value, label: t({ bug: 'ui.feedbackBug', idea: 'ui.feedbackIdea', question: 'ui.feedbackQuestion' }[value]) })))
const severities = computed(() => (['low', 'medium', 'high', 'critical'] as const).map((value) => ({ value, label: t(`ui.severity${value[0]!.toUpperCase()}${value.slice(1)}`) })))
const asks = computed(() => t({ bug: 'ui.feedbackBugText', idea: 'ui.feedbackIdeaText', question: 'ui.feedbackQuestionText' }[form.type]))

let turn = 0
watch(() => props.modelValue || props.inline, async (now) => {
  if (!now) return
  const mine = ++turn
  capturing.value = true
  const frozen: FeedbackSnapshot = { environment: collectEnvironment(props.version), entries: (props.buffer ?? feedbackBuffer())?.entries() ?? [], screenshot: null }
  if (props.screenshot) frozen.screenshot = await runScreenshotHook(props.screenshot)
  if (mine !== turn) return
  snapshot.value = frozen
  picture.value = frozen.screenshot ?? undefined
  taken.value = mine
  leftOut.value = false
  left.value = new Set()
  about.value = props.prefill?.about
  if (props.prefill?.type) form.type = props.prefill.type
  // A sentence that was begun and not sent wins: it is the person's own.
  if (props.prefill?.text && form.text === '') form.text = props.prefill.text
  capturing.value = false
}, { immediate: true })

const open = computed({
  get: () => Boolean(props.modelValue || props.inline) && !capturing.value && snapshot.value !== undefined,
  set: (value: boolean) => { if (!value) emit('update:modelValue', false) },
})
defineExpose({ capturing })
const report = computed(() => (snapshot.value ? buildReport(form, { ...snapshot.value, screenshot: (leftOut.value ? undefined : picture.value) ?? null }, { technical: withDetails.value, screenshot: true, left: left.value }, about.value) : undefined))

const counted = computed(() => {
  const entries = snapshot.value?.entries.filter((_, index) => !left.value.has(index)) ?? []
  const requests = entries.filter(({ kind }) => kind === 'request').length
  const messages = entries.length - requests
  return [left.value.has(-1) ? undefined : t('ui.feedbackBrowser'), messages > 0 ? t('ui.feedbackMessages', { n: messages }, messages) : undefined, requests > 0 ? t('ui.feedbackRequests', { n: requests }, requests) : undefined].filter(Boolean).join(', ')
})
function leave(index: number, out: boolean): void {
  const next = new Set(left.value)
  if (out) next.add(index)
  else next.delete(index)
  left.value = next
}

// ---- Sending ----
/** Written without a connection: it goes by itself as soon as there is one, for as long as the page is open. */
const kept = shallowRef<FeedbackReport[]>([])
const call = (body: FeedbackReport): Promise<unknown> => pair.value.client.call(props.send, {}, body)
function thank(body: FeedbackReport, answer: unknown): void {
  const number = props.receipt?.(answer)
  toast({ message: number ? t('ui.feedbackSentAs', { number }) : t('ui.feedbackSent'), variant: 'success' })
  emit('sent', body, answer)
}
function finish(): void {
  form.text = ''
  form.severity = 'medium'
  technical.value = undefined
  emit('update:modelValue', false)
  generation.value++
}
const shot = ref<InstanceType<typeof FeedbackShot>>()
const around = ref<HTMLElement | null>(null)
/** The Button that was pressed goes: the focus is on what stands there then. */
async function leavePicture(out: boolean): Promise<void> {
  leftOut.value = out
  await nextTick()
  controlsIn(around.value!).at(-1)?.focus()
}
const submission = useSubmit(async () => {
  await shot.value?.settled()
  const body = report.value
  if (body === undefined) return
  try {
    thank(body, await call(body))
  } catch (error) {
    if (navigator.onLine !== false) throw error
    kept.value = [...kept.value, body]
    toast({ key: 'ui:feedback', message: t('ui.feedbackKept'), detail: t('ui.feedbackKeptHint'), busy: true })
  }
  finish()
})
const { busy, error, errors } = submission

async function flush(): Promise<void> {
  const waiting = kept.value
  kept.value = []
  for (const body of waiting) {
    try {
      const answer = await call(body)
      const number = props.receipt?.(answer)
      toast({ key: 'ui:feedback', message: number ? t('ui.feedbackSentAs', { number }) : t('ui.feedbackSent'), variant: 'success' })
      emit('sent', body, answer)
    } catch {
      kept.value = [...kept.value, body]
    }
  }
}
/** The tab is about to go, and with it a report that waits: the browser asks. */
function onLeave(event: BeforeUnloadEvent): void {
  event.preventDefault()
}
watch(() => kept.value.length > 0, (waits) => window[waits ? 'addEventListener' : 'removeEventListener']('beforeunload', onLeave as EventListener))
onMounted(() => window.addEventListener('online', flush))
onBeforeUnmount(() => {
  window.removeEventListener('online', flush)
  window.removeEventListener('beforeunload', onLeave as EventListener)
})
</script>

<template>
  <Dialog v-model="open" class="ui-feedback" :inline="inline" :title="t('ui.feedback')" :form="submission.form" :busy="busy" :error="error" :dirty="false">
    <div v-if="report && snapshot" :key="generation" class="ui-feedback__body">
      <SegmentedControl v-model="form.type" name="type" block :label="t('ui.feedbackType')" :options="types" />
      <Field :label="asks" :error="errors['text'] ? t('ui.feedbackTextMissing') : undefined" :hint="about ? t('ui.feedbackAbout', { about }) : undefined" required>
        <Textarea v-model="form.text" name="text" :rows="4" :max-rows="10" autofocus />
      </Field>
      <Transition name="ui-swap">
        <Field v-if="form.type === 'bug'" group :label="t('ui.severity')">
          <SegmentedControl v-model="form.severity" name="severity" block :options="severities" />
        </Field>
      </Transition>
      <div v-if="picture && snapshot.screenshot" ref="around">
        <FeedbackShot v-show="!leftOut" ref="shot" :key="taken" :source="snapshot.screenshot" :covered="picture" @cover="(now) => { picture = now }" @remove="leavePicture(true)" />
        <Button v-if="leftOut" variant="ghost" size="sm" @click="leavePicture(false)">{{ t('ui.shotAgain') }}</Button>
      </div>
      <div class="ui-feedback__details">
        <Checkbox v-model="withDetails" name="technical" :label="t('ui.includeTechnical')" :description="withDetails ? t('ui.feedbackCarries', { what: counted || t('ui.feedbackNothing') }) : t('ui.includeTechnicalHint')" />
        <Disclosure v-if="withDetails" quiet :label="t('ui.lookAtIt')"><FeedbackDetails :snapshot="snapshot" :report="report" :left="left" @leave="leave" /></Disclosure>
      </div>
    </div>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ t('ui.cancel') }}</Button>
      <Button variant="primary" type="submit" :loading="busy" :data-action="send.name">{{ t('ui.sendReport') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.ui-feedback__body { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5, 1.25rem); }
.ui-feedback__details { display: grid; grid-template-columns: minmax(0, 1fr); }
</style>
