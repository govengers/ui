<script setup lang="ts">
// AgentCursor: drive mode made visible (D25, D27). Runs a DrivePlan through cursor.ts: a pointer
// moves to each target at human pace, a line beside it says what it does, clicks are real clicks and
// filled values are typed. A mutating click pauses on its button until the person presses it or says
// go. Any press or key outside [data-agent-ui] stops the plan. The drawing is Spotlight's.
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Spotlight from '../Spotlight/Spotlight.vue'
import { goOnAt } from '../focus'
import { blocked, fill, press, pressed, spell, spelled, valueOf } from '../agent/act'
import { controlOf, isSubmit, nameOf } from '../agent/control'
import { refusalText } from '../agent/refusal'
import { findAction } from '../agent/registry'
import { placeOf, resolveTarget, type DrivePlan, type DriveTarget, type PlacedStep } from '../agent/types'
import { createDriver, type DriveEffects, type Driver } from './cursor'
import { takesOver } from './takeover'

const props = withDefaults(defineProps<{
  plan: DrivePlan | null
  /** 1 is human pace (40 ms per character, 500 ms before a click, and what a step says can be read before the next). */
  speed?: number | undefined
  /** Mutating actions whose click may run without a pause, from DESIGN.md (D27). */
  unattended?: string[] | undefined
}>(), { speed: 1 })

const emit = defineEmits<{
  step: [index: number]
  /** It waits for the person at this step; false: they answered. */
  asks: [waiting: boolean]
  done: []
  stopped: [index: number]
  error: [message: string]
  navigate: [path: string]
}>()

const { t } = useI18n()
const spotlight = ref<InstanceType<typeof Spotlight> | null>(null)
/** What it is about: it works, it asks, or it tells how it ended. It stays that while the line goes away. */
const phase = ref<'works' | 'asks' | 'done' | 'stopped' | 'failed'>('works')
const open = ref(false)
const shown = shallowRef<{ target: DriveTarget; text: string }>()
const current = ref(0)
const place = ref({ n: 1, total: 1 })
const failure = ref('')
/** What the paused button does, in its own words. Where that button is filled itself this one is not: one leads. */
const answer = ref<{ label: string; variant: 'primary' | 'secondary' }>({ label: '', variant: 'primary' })
const busy = computed(() => phase.value === 'works' || phase.value === 'asks')
const running = computed(() => open.value && busy.value)
const ended = computed(() => ({ works: '', asks: '', done: t('ui.done'), stopped: t('ui.planStopped', place.value), failed: failure.value })[phase.value])

/** The plan that runs or ran last; `resume` takes it up again. */
let plan: DrivePlan | undefined
let driver: Driver | undefined
let pausedOn: HTMLElement | null = null
let release = (): void => {}
let go = (): void => {}
let farewell: ReturnType<typeof setTimeout> | undefined
/** What stood in the field when the person took over in the middle of writing. */
let left: string | undefined

const effects: DriveEffects<HTMLElement> = {
  query: resolveTarget,
  blocked,
  spelled,
  spell,
  fill,
  inspect(element) {
    // A click on a label is a click on its control.
    const control = controlOf(element)
    return {
      action: control.closest('[data-action]')?.getAttribute('data-action') ?? undefined,
      submits: isSubmit(control) && control.form !== null,
      own: control.closest('[data-agent-ui]') !== null,
    }
  },
  sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
  async point(_, step) {
    show(step)
    await nextTick()
    await spotlight.value?.arrived()
  },
  searching: show,
  async click(element, live) {
    await spotlight.value?.press()
    // Taken over while the pointer dipped: nothing is pressed any more.
    return live() ? press(element) : undefined
  },
  same: (before, now) => !before.isConnected && keyOf(before) === keyOf(now) && nameOf(controlOf(before)) === nameOf(controlOf(now)),
  async navigate(path) {
    emit('navigate', path)
    await new Promise(resolve => requestAnimationFrame(resolve))
  },
  pause(element, step) {
    const control = controlOf(element)
    const name = nameOf(control)
    const presses = step.kind === 'click'
    const filled = presses && ['primary', 'danger'].includes(control.dataset['variant'] ?? '')
    answer.value = { label: presses && name !== '' && name.length <= 40 ? name : t('ui.continue'), variant: filled ? 'secondary' : 'primary' }
    shown.value = { target: step.target, text: step.say || t('ui.confirmStep') }
    phase.value = 'asks'
    emit('asks', true)
    return new Promise(resolve => {
      const finish = (said: Parameters<typeof resolve>[0]) => {
        release()
        emit('asks', false)
        // Answered: the question does not stand there while it is done.
        shown.value = { target: step.target, text: name || t('ui.continue') }
        phase.value = 'works'
        resolve(said)
      }
      // Heard before the page acts on it: only what the page says from then on is its answer.
      const onClick = () => finish(pressed(element))
      element.addEventListener('click', onClick, true)
      pausedOn = element
      go = () => finish('go')
      release = () => {
        element.removeEventListener('click', onClick, true)
        pausedOn = null
        go = release = () => {}
      }
      void nextTick(() => spotlight.value?.focus())
    })
  },
  bound: action => findAction(action),
}

/** The record an element belongs to: the row of a Table, an entry of a list. */
const keyOf = (element: Element): string | null => element.closest('[data-key]')?.getAttribute('data-key') ?? null

/** A step without a word belongs to what was said before it. */
function show(step: PlacedStep): void {
  if (shown.value?.target !== step.target) shown.value = { target: step.target, text: step.say || shown.value?.text || '' }
}

/** A person's press or key anywhere but in the agent's own controls: from now on it is theirs. */
const listener = takesOver(stop, node => node.closest('[data-agent-ui]') !== null || (pausedOn?.contains(node) ?? false))

async function start(next: DrivePlan, from: number): Promise<void> {
  driver?.stop()
  release()
  clearTimeout(farewell)
  plan = next
  left = undefined
  const own = createDriver(effects, {
    speed: props.speed,
    unattended: props.unattended,
    onStep(index) {
      current.value = index
      place.value = placeOf(next, index)
      emit('step', index)
    },
  })
  driver = own
  shown.value = undefined
  phase.value = 'works'
  open.value = true
  listener.on()
  const outcome = await own.run(next, from)
  if (driver !== own) return // a newer plan took over
  release()
  listener.off()
  const at = next.steps[current.value]
  if (outcome.kind === 'stopped' && at?.kind === 'fill') left = written(at.target)
  if (outcome.kind !== 'done') handOver()
  // What went wrong is said where it went wrong.
  if (outcome.kind !== 'error' || outcome.failure.why === 'missing') shown.value = undefined
  if (outcome.kind === 'done') {
    phase.value = 'done'
    farewell = setTimeout(clear, 1200)
    emit('done')
  } else if (outcome.kind === 'stopped') {
    phase.value = 'stopped'
    farewell = setTimeout(clear, 10_000)
    emit('stopped', outcome.step)
  } else {
    failure.value = refusalText(outcome.failure, t)
    phase.value = 'failed'
    emit('error', failure.value)
  }
}

/** Whoever takes over goes on at the field it was at: with the keyboard, too. */
function handOver(): void {
  const held = document.activeElement
  if (shown.value && document.hasFocus() && (held?.matches('body, dialog') || held?.closest('.ui-spotlight'))) goOnAt(resolveTarget(shown.value.target))
}

const written = (target: DriveTarget): string | undefined => {
  const field = resolveTarget(target)
  return field ? valueOf(field) : undefined
}

function clear(): void {
  clearTimeout(farewell)
  if (!running.value) open.value = false
}

/** The plan was taken away: its line goes, and nothing of it can be taken up again. */
function drop(): void {
  driver?.stop()
  driver = plan = undefined
  release()
  listener.off()
  clearTimeout(farewell)
  open.value = false
}

function stop(): void {
  driver?.stop()
}

/** Goes on at the step it was stopped at; behind it, where the person has filled in something of their own by now. */
function resume(): void {
  if (!plan || running.value) return
  const step = plan.steps[current.value]
  const now = step?.kind === 'fill' && left !== undefined ? written(step.target) : left
  const theirs = now !== left && now !== undefined && now !== ''
  void start(plan, phase.value === 'done' ? 0 : current.value + (theirs ? 1 : 0))
}

watch(() => props.plan, next => {
  if (next) void start(next, 0)
  else drop()
}, { immediate: true })

onBeforeUnmount(drop)

defineExpose({ stop, resume })
</script>

<template>
  <Spotlight
    ref="spotlight"
    :open="open && (shown !== undefined || !busy)"
    :target="shown?.target ?? null"
    :text="ended || shown?.text || ''"
    :missing-text="t('ui.planLooking')"
    :step="busy ? place.n : undefined"
    :total="place.total"
    :acting="phase !== 'asks'"
    :pointer="busy"
    :speed="speed"
    :closable="false"
    @close="running ? stop() : clear()"
  >
    <template #actions>
      <template v-if="busy">
        <Button size="sm" @click="stop"><template #icon><Icon name="hand" /></template>{{ t('ui.takeOver') }}</Button>
        <Button v-if="phase === 'asks'" size="sm" :variant="answer.variant" data-answer @click="go()">{{ answer.label }}</Button>
      </template>
      <template v-else-if="phase === 'done'"><Icon name="check" /></template>
      <template v-else>
        <Button size="sm" @click="resume">{{ phase === 'failed' ? t('ui.retry') : t('ui.continue') }}</Button>
        <Button size="sm" variant="ghost" :label="t('ui.close')" @click="clear"><template #icon><Icon name="x" /></template></Button>
      </template>
    </template>
  </Spotlight>
</template>
