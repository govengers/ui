<script setup lang="ts">
// WorkflowStatus: where a record stands on its way (D33), and what may happen to it next. The live
// item's push moves `current`; the block holds no state of its own. What takes the place of a pressed
// Button is deaf for a moment, so a second press never runs the next transition.
import { computed, onScopeDispose, ref, shallowReactive, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Steps from '../../Steps/Steps.vue'
import { doneAt } from '../../due'
import { useNow } from '../../now'
import { useSteady } from '../../steady'
import { useSubmit } from '../../submit'
import { useUndo, type Undo } from '../../undo'
import WorkflowAsk from './WorkflowAsk.vue'
import { asks, blocked, isSame, sentBack, trackOf, type WorkflowEntry, type WorkflowState, type WorkflowTransition } from './workflow'

const props = defineProps<{
  /** In the order a record goes through them. */
  states: readonly WorkflowState[]
  current: string
  /** What may happen now; the page computes it from the record and its permissions. */
  transitions: readonly WorkflowTransition[]
  /** The states the record had, oldest first: the date and the person under each. */
  history?: readonly WorkflowEntry[] | undefined
  /** What it is the status of: "Status of SO-10418". */
  label?: string | undefined
  /** Only where it stands, in the row of a table. */
  compact?: boolean | undefined
}>()
const emit = defineEmits<{
  /** The call went through; the push of the live item moves `current`. */
  transitioned: [state: string]
}>()

const { t, locale } = useI18n()
const connection = useLiveConnection()
const now = useNow()
/** Only a transition with `undo` needs the history of the application. */
let history: Undo | undefined
try { history = useUndo() } catch { history = undefined }

const id = useId()
const root = ref<HTMLElement | null>(null)
const steps = ref<InstanceType<typeof Steps> | null>(null)
const ask = ref<InstanceType<typeof WorkflowAsk> | null>(null)

const last = (state: string): WorkflowEntry | undefined => props.history?.filter((entry) => entry.state === state).at(-1)
const name = computed(() => props.label ?? t('ui.statusOf'))
const track = computed(() => trackOf(props.states, props.current, props.history).map((step) => {
  const entry = step.state === 'done' || step.state === 'current' ? last(step.key) : undefined
  if (!entry) return step
  const when = doneAt(entry.at, locale.value, now.value, true)
  if (step.state !== 'current') return { ...step, text: [when, entry.by].filter(Boolean).join('\n') }
  return { ...step, text: [t('ui.sinceWhen', { when }), said.value ? undefined : entry.by].filter(Boolean).join('\n') }
}))
/** Who brought it here and what they said, where that is more than a step on the way. */
const said = computed(() => {
  const here = last(props.current)
  const back = here !== undefined && here === sentBack(props.states, props.history)
  if (!here || (!here.text && !back)) return undefined
  return { who: back ? (here.by ? t('ui.routeBack', { by: here.by }) : t('ui.sentBack')) : here.by, text: here.text }
})

const primary = computed(() => props.transitions.find((transition) => !transition.danger && !blocked(transition)))
/** In the order of the page, and what ends the way at the far end. */
const ordered = computed(() => [...props.transitions.filter(({ danger }) => !danger), ...props.transitions.filter(({ danger }) => danger)])
const waits = (transition: WorkflowTransition): string => accepted.value === transition.to ? t('ui.statusAccepted') : transition.why ?? (transition.who ? t('ui.routeWaits', { who: transition.who }) : '')

// ---- one transition at a time, from the press until the record has moved ----
const running = shallowRef<WorkflowTransition>()
/** Accepted is not moved yet: the push comes a moment later, and until then the same Button would send it again. */
let arrived = (): void => {}
let timer: ReturnType<typeof setTimeout> | undefined
const waiting = ref(false)
/** How it was offered when it was pressed. */
let asOffered: { to: string; what: string } | undefined
/** The names, the record and whether it is possible of what one can press: a list that is only built anew with every push says nothing new. */
const whatOf = (transitions: readonly WorkflowTransition[]): string => JSON.stringify(transitions.map((transition) => [transition.to, transition.label, transition.params, blocked(transition)]))
const whatOfOne = (key: string): string => whatOf(props.transitions.filter(({ to }) => to === key))
/** Where the record is on its way to by a call that went through, when nothing was heard of it for three seconds: the others are free again, this one is not sent twice. */
const accepted = ref<string>()
function wait(to: string): void {
  asOffered = { to, what: whatOfOne(to) }
  const rest = (): void => {
    clearTimeout(timer)
    waiting.value = false
    running.value = undefined
  }
  waiting.value = true
  timer = setTimeout(() => {
    rest()
    if (to !== props.current) accepted.value = to
  }, 3000)
  arrived = () => {
    rest()
    accepted.value = asOffered = undefined
  }
}
const closed = (transition: WorkflowTransition): boolean => blocked(transition) || accepted.value === transition.to
onScopeDispose(() => clearTimeout(timer))

/** Was it moved here, by a Button, by Undo or by its keys: then the focus goes along. */
let moved = false
const ours = (move: () => unknown) => async (): Promise<unknown> => {
  moved = true
  try { return await move() } catch (failure) {
    moved = false
    throw failure
  }
}

let latest: { to: string; seen: boolean } | undefined
async function perform(transition: WorkflowTransition, reason?: string): Promise<void> {
  const { call, params, body, undo } = transition
  if (!call) return
  const from = props.current
  const run = ours(() => connection.value.call(call, params ?? {}, typeof body === 'function' ? body(reason) : body))
  running.value = transition
  // It can be taken back until the record has left the state it was brought to.
  const stay = shallowReactive({ to: transition.to, seen: false })
  /** Also when it went past that state so fast that it was never seen there. */
  const over = (): boolean => props.current !== stay.to && (stay.seen || props.current !== from)
  latest = stay
  const again = (): Promise<unknown> => {
    stay.seen = false
    return run()
  }
  try {
    if (undo && history) await history.change({ text: transition.done ?? transition.label, do: again, undo: (answer) => takeBack(() => undo(answer)), over, onFailure: 'throw' })
    else await run()
  } catch (failure) {
    running.value = undefined
    throw failure
  }
  // Another record stands here by now: this one's answer is none of its business.
  if (!isSame(transition, props.transitions)) running.value = undefined
  else if (props.current === from) wait(transition.to)
  else running.value = undefined
  emit('transitioned', transition.to)
}
/** While it is being taken back, nothing else is asked or sent about it. */
const reversing = ref(false)
async function takeBack(undo: () => unknown): Promise<void> {
  ask.value?.close()
  reversing.value = true
  try { await ours(undo)() } finally { reversing.value = false }
  arrived()
}
let pressed: WorkflowTransition | undefined
const { submit, busy, error, clear } = useSubmit(async () => { if (pressed) await perform(pressed) })
const away = computed(() => busy.value || waiting.value || reversing.value)
async function press(transition: WorkflowTransition): Promise<void> {
  if (away.value) return
  clear()
  if (asks(transition, history !== undefined)) return ask.value?.ask(transition)
  pressed = transition
  await submit()
}

/**
 * The pressed Button is gone with its state: the focus it held goes to the state the record has now. While
 * the question is still leaving, the page cannot take it, and the dialog gives it back somewhere else.
 */
let landing = false
function land(): void {
  if (landing) void steps.value?.focus()
  landing = false
}
const news = ref('')
const offered = computed(() => whatOf(props.transitions))
// Only what became of the pressed one counts: another Button that comes or goes does not say that it arrived.
watch(offered, () => { if (asOffered && whatOfOne(asOffered.to) !== asOffered.what) arrived() })
watch(() => props.transitions, (transitions) => ask.value?.refresh(transitions))
watch(() => props.current, (key) => {
  if (latest?.to === key) latest.seen = true
  const mine = moved
  moved = false
  arrived()
  clear()
  landing = mine && ask.value?.stands === true
  ask.value?.close()
  news.value = `${name.value}: ${props.states.find((state) => state.key === key)?.label ?? key}`
  const active = document.activeElement
  if (mine && (active === null || active === document.body || root.value?.contains(active))) void steps.value?.focus()
})
const steady = useSteady(() => props.current + offered.value)
</script>

<template>
  <div ref="root" class="ui-workflow-status" :data-current="current">
    <Steps ref="steps" :steps="track" :label="name" :compact="compact" />
    <template v-if="!compact">
      <p v-if="said" class="ui-workflow-status__said"><strong v-if="said.who">{{ said.who }}{{ said.text ? ':' : '' }}</strong>{{ said.who && said.text ? ' ' : '' }}{{ said.text }}</p>
      <div v-if="ordered.length > 0" class="ui-workflow-status__actions" v-bind="steady">
        <div v-for="transition in ordered" :key="transition.to" class="ui-workflow-status__action" :data-danger="transition.danger || undefined">
          <Button
            :variant="transition.danger ? 'danger-quiet' : transition === primary ? 'primary' : 'secondary'" :loading="running?.to === transition.to && away" :disabled="away || closed(transition)"
            :data-action="asks(transition, history !== undefined) ? undefined : transition.call?.name" :data-transition="transition.to"
            :aria-describedby="closed(transition) ? `${id}-${transition.to}` : undefined" @click="press(transition)"
          >{{ transition.label }}</Button>
          <p v-if="closed(transition)" :id="`${id}-${transition.to}`" class="ui-workflow-status__waits">{{ waits(transition) }}</p>
        </div>
      </div>
      <p v-if="error" class="ui-workflow-status__error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ error }}</p>
      <p class="ui-visually-hidden" role="status">{{ news }}</p>
      <WorkflowAsk ref="ask" :perform="perform" @closed="land" />
    </template>
  </div>
</template>

<style scoped>
.ui-workflow-status { display: grid; gap: var(--ui-space-4); min-width: 0; color: var(--ui-ink); font-size: var(--ui-text-sm); }
.ui-workflow-status > * { min-width: 0; }
.ui-workflow-status__said { max-width: var(--ui-measure); color: var(--ui-ink-2); white-space: pre-line; overflow-wrap: anywhere; text-wrap: pretty; }
.ui-workflow-status__said > strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.ui-workflow-status__actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); }
.ui-workflow-status__action { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-3); min-width: 0; }
/* What ends the way stands apart, at the far end. */
.ui-workflow-status__action[data-danger] { margin-inline-start: auto; }
.ui-workflow-status__waits { color: var(--ui-muted); }
.ui-workflow-status__error { display: flex; gap: var(--ui-space-2); color: var(--ui-danger); }
.ui-workflow-status__error > .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
</style>
