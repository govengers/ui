<script setup lang="ts" generic="Answer">
// FeedbackCapture (D65): somebody says what went wrong, in one sentence, and goes back to work. On open it
// freezes what a developer needs (the last errors, failed requests, the browser) and, through the
// screenshot hook, the page before the dialog covers it. All of it is shown in words and each part can
// stay here; "as data" prints exactly what is sent. It goes over REST, so a report leaves while the
// socket is down, and without any connection it is kept and goes when there is one: outbox.ts.
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { idempotencyKey, type LivePair, type MutationTarget, type NoParameters } from '@/api/runtime'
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
import { errorText, isTemporary, useSubmit } from '../../submit'
import { buildReport, collectEnvironment, feedbackBuffer, runScreenshotHook, type FeedbackBuffer, type FeedbackReport, type FeedbackSeverity, type FeedbackSnapshot, type FeedbackType } from './feedback'
import FeedbackDetails from './FeedbackDetails.vue'
import FeedbackShot from './FeedbackShot.vue'
import { deskOf, takeFrom, type Desk, type Draft } from './drafts'
import { useOutbox } from './outbox'

const props = defineProps<{
  /** Open state (v-model). */
  modelValue?: boolean | undefined
  /** The create call, e.g. calls.createFeedback; the report is its body. */
  send: MutationTarget<NoParameters, FeedbackReport, Answer>
  /** The ring buffer; the one installFeedbackBuffer() put on the page by default. */
  buffer?: FeedbackBuffer | undefined
  /** Captures the page as a data URL (html2canvas-pro in the project); runs before the dialog opens, given up after 3 s. */
  screenshot?: (() => Promise<string | null | undefined>) | undefined
  /** The build's version, for the environment. */
  version?: string | undefined
  /** "Report this" beside an error: what it is about, and a first sentence. Read when it opens. */
  prefill?: { type?: FeedbackType | undefined; text?: string | undefined; about?: string | undefined } | undefined
  /** How the report can be asked for later, from the server's answer: "FB-214". It stands in the thank you. */
  receipt?: ((answer: Answer) => string | undefined) | undefined
  /** Open in the page flow through Dialog's inline, frozen at mount: a page that is only this. */
  inline?: boolean | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [open: boolean]; sent: [report: FeedbackReport, answer: Answer] }>()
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

/** What `prefill` wrote: as long as nobody has touched it, it is nobody's sentence, and none for the next error. */
let given = ''
/** The last report has gone: what is still to be seen while the dialog closes is no draft. */
let over = true
/** Somebody has begun a report: words, how bad it is, or a choice about what goes along. All of it is there again, as it was left. */
const begun = (): boolean => !over && (form.text !== given || form.severity !== 'medium' || technical.value !== undefined || left.value.size > 0 || leftOut.value || picture.value !== (snapshot.value?.screenshot ?? undefined))
/** One opens it and finds what one had begun: it says so, for the errors and the picture in it are of then. */
const again = ref(false)

let turn = 0
/** The last time the page was looked at: nothing goes before that is over, or it would go with the picture from before. */
let taking: Promise<void> = Promise.resolve()
const take = (): Promise<void> => (taking = freeze())
/** An empty report, with what a developer needs as it is now. */
async function freeze(): Promise<void> {
  const mine = ++turn
  capturing.value = true
  const frozen: FeedbackSnapshot = { environment: collectEnvironment(props.version), entries: (props.buffer ?? feedbackBuffer())?.entries() ?? [], screenshot: null }
  about.value = props.prefill?.about
  form.type = props.prefill?.type ?? 'bug'
  form.text = given = props.prefill?.text ?? ''
  over = false
  left.value = new Set()
  leftOut.value = false
  snapshot.value = frozen
  picture.value = undefined
  if (props.screenshot) {
    // A form in the page is there meanwhile, and the picture comes to it.
    const screenshot = await runScreenshotHook(props.screenshot)
    if (mine !== turn) return
    snapshot.value = { ...frozen, screenshot }
    picture.value = screenshot ?? undefined
    taken.value = mine
  }
  capturing.value = false
}
/** What lies aside for whoever is signed in; it comes back before something new is begun. */
let desk = deskOf(pair.value, props.send.name)
/** Set by a report that is opened from outside: it is there already when it opens. */
let back = false
function begin(): void {
  if (back) return void (back = false)
  const wanted = props.prefill?.about
  // About another error it is another report: the one that was begun waits for its turn.
  if (begun() && wanted !== undefined && wanted !== about.value) {
    desk.aside.push(draft())
    clear()
  }
  const kept = begun()
  const waiting = kept ? undefined : takeFrom(desk, { about: wanted })
  again.value = kept || waiting !== undefined
  if (waiting) restore(waiting)
  else if (!kept) void take()
}
watch(() => props.modelValue || props.inline, (now) => { if (now) begin() }, { immediate: true })
/** An empty form. */
function clear(): void {
  over = true
  given = form.text = ''
  form.severity = 'medium'
  technical.value = undefined
  again.value = false
  generation.value++
}
/** How long a dialog needs to leave the screen, in ms: it must not stand in the new picture. */
const leaving = 400
async function startOver(): Promise<void> {
  clear()
  if (props.screenshot && !props.inline) {
    capturing.value = true
    await new Promise((resolve) => setTimeout(resolve, leaving))
  }
  await take()
  await toText()
}
async function toText(): Promise<void> {
  await nextTick()
  body.value?.querySelector('textarea')?.focus()
}

const open = computed({
  get: () => Boolean(props.modelValue || props.inline) && !capturing.value && snapshot.value !== undefined,
  // It steps aside for a new picture: nobody has closed it.
  set: (value: boolean) => { if (!value && !capturing.value) emit('update:modelValue', false) },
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

const draft = (): Draft => ({ form: { ...form }, technical: technical.value, left: left.value, about: about.value, snapshot: snapshot.value!, picture: leftOut.value ? undefined : picture.value })
function restore(one: Draft): void {
  Object.assign(form, one.form)
  technical.value = one.technical
  left.value = one.left
  leftOut.value = false
  about.value = one.about
  // What was covered is the picture now: what lay under it does not come back.
  snapshot.value = { ...one.snapshot, screenshot: one.picture ?? null }
  picture.value = one.picture
  taken.value = ++turn
  capturing.value = false
  given = ''
  over = false
}
/** One that lies aside, into this form. What is begun in it makes room, and is there again the next time: two reports stay two. */
function show(one: Draft): void {
  if (busy.value) return
  const found = takeFrom(desk, one)
  if (found) {
    if (begun()) desk.aside.push(draft())
    generation.value++
    restore(found)
    again.value = true
    if (props.modelValue || props.inline) void toText()
    else back = true
  }
  emit('update:modelValue', true)
}
let gone = false
// At once, also when the page goes with the one who was signed in: what they began stays theirs.
watch(pair, (now, before, cleanup) => {
  if (before && begun()) {
    desk.aside.push(draft())
    clear()
    if (props.modelValue || props.inline) void take()
  }
  const { forms } = (desk = deskOf(now, props.send.name))
  forms.push(show)
  cleanup(() => { forms.splice(forms.indexOf(show), 1) })
}, { immediate: true, flush: 'sync' })
onBeforeUnmount(() => {
  gone = true
  // One on its way is told by its answer.
  if (begun() && snapshot.value && !busy.value) desk.aside.push(draft())
})

// ---- Sending ----
interface Letter {
  body: FeedbackReport
  /** The same for every try: a server whose answer was lost does not take one report for two. */
  key: string
  /** To open it again when the server does not want it. */
  draft: Draft
  /** Who wrote it, also when somebody else is signed in by the time it goes. */
  by: LivePair
  desk: Desk
}
/** The last one that was tried: pressed again with the same words, it is the same report. */
let tried: Letter | undefined
const deliver = ({ body: report, key, by }: Letter): Promise<Answer> => by.client.call(props.send, {}, report, { idempotencyKey: key })
function thank({ body: report, key }: Letter, answer: Answer): void {
  const number = props.receipt?.(answer)
  toast({ key: `ui:feedback:${key}`, message: number ? t('ui.feedbackSentAs', { number }) : t('ui.feedbackSent'), variant: 'success' })
  emit('sent', report, answer)
}
/** It did not go, and the dialog is closed. The server is asked again, or one says it in another way: in the form it
 *  came from, else in one that is on the page now, else in the next that opens. */
function failed(letter: Letter, error: unknown, retry: () => void): void {
  const tell = { key: `ui:feedback:${letter.key}`, message: t('ui.feedbackNotSent'), variant: 'danger' } as const
  const why = errorText(error, t)
  if (isTemporary(error)) return void toast({ ...tell, detail: why, action: { label: t('ui.retry'), run: retry } })
  const { aside, forms } = letter.desk
  aside.push(letter.draft)
  const kept = (): unknown => toast({ ...tell, detail: `${why} ${t('ui.feedbackAside')}` })
  if (forms.length === 0) return void kept()
  toast({ ...tell, detail: why, action: { label: t('ui.feedbackOpen'), run: () => { (forms.includes(show) ? show : forms.at(-1) ?? kept)(letter.draft) } } })
}
/** Written without a connection: it goes by itself as soon as there is one, for as long as the tab is open. */
const outbox = useOutbox<Letter>({ send: deliver, sent: (letter, answer) => thank(letter, answer as Answer), failed })
const shot = ref<InstanceType<typeof FeedbackShot>>()
const body = ref<HTMLElement | null>(null)
const around = ref<HTMLElement | null>(null)
/** The Button that was pressed goes: the focus is on what stands there then. */
async function leavePicture(out: boolean): Promise<void> {
  leftOut.value = out
  await nextTick()
  controlsIn(around.value!).at(-1)?.focus()
}
const submission = useSubmit(async () => {
  await taking
  // Somebody wanted something hidden, and it is not: nothing goes, and the picture says why.
  if (!leftOut.value && shot.value && !await shot.value.settled()) {
    void nextTick(() => shot.value?.focus())
    throw new DOMException('not covered', 'AbortError')
  }
  const now = report.value
  if (now === undefined || snapshot.value === undefined) return
  const same = tried !== undefined && tried.by === pair.value && JSON.stringify(tried.body) === JSON.stringify(now)
  const letter: Letter = same ? tried! : { body: now, key: idempotencyKey(), draft: draft(), by: pair.value, desk }
  // The page was left meanwhile, and what was to be hidden never came here: it waits, as it was.
  if (gone) return void desk.aside.push(letter.draft)
  tried = letter
  try {
    thank(letter, await deliver(letter))
  } catch (error) {
    if (navigator.onLine === false) {
      toast({ key: `ui:feedback:${letter.key}`, message: t('ui.feedbackKept'), detail: t('ui.feedbackKeptHint'), busy: true })
      outbox.add(letter)
    } else if (gone) failed(letter, error, () => outbox.add(letter))
    else throw error
  }
  tried = undefined
  clear()
  emit('update:modelValue', false)
  if (props.inline && !gone) begin()
})
const { busy, error, errors } = submission
/** The server's own words where it had some: only an empty field needs to be told what belongs in it. */
const missing = computed(() => (errors['text'] && form.text.trim() === '' ? t('ui.feedbackTextMissing') : errors['text']))
</script>

<template>
  <Dialog v-model="open" class="ui-feedback" :data-page="inline || undefined" :inline="inline" :title="t('ui.feedback')" :form="submission.form" :busy="busy" :error="error" :dirty="false">
    <div v-if="report && snapshot" ref="body" :key="generation" class="ui-feedback__body" :inert="busy || undefined">
      <p v-if="again" class="ui-feedback__again"><span>{{ t('ui.feedbackAgain') }}</span><Button size="sm" variant="ghost" @click="startOver">{{ t('ui.startOver') }}</Button></p>
      <SegmentedControl v-model="form.type" name="type" block :label="t('ui.feedbackType')" :options="types" />
      <Field :label="asks" :error="missing" :hint="about ? t('ui.feedbackAbout', { about }) : undefined" required>
        <Textarea v-model="form.text" name="text" :rows="4" :max-rows="10" :autofocus="!inline" />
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
      <Button :disabled="busy || (inline && !begun())" @click="inline ? startOver() : close()">{{ t(inline ? 'ui.startOver' : 'ui.cancel') }}</Button>
      <Button variant="primary" type="submit" :loading="busy" :data-action="send.name">{{ t('ui.sendReport') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.ui-feedback__body { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5, 1.25rem); }
.ui-feedback__details { display: grid; grid-template-columns: minmax(0, 1fr); }
.ui-feedback__again { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-1) var(--ui-space-3); margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
/* In the page there is nothing to close. */
.ui-feedback[data-page] :deep(.ui-dialog__close) { display: none; }
</style>
