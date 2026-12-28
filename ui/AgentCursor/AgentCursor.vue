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
import { blocked, controlOf, fill, isSubmit, nameOf, press, spell, spelled } from '../agent/act'
import { findAction } from '../agent/registry'
import { resolveTarget, type DrivePlan, type DriveTarget, type PlacedStep } from '../agent/types'
import { createDriver, type DriveEffects, type DriveFailure, type Driver } from './cursor'
import { takesOver } from './takeover'

const props = withDefaults(defineProps<{
  plan: DrivePlan | null
  /** 1 is human pace (40 ms per character, 500 ms before a click). */
  speed?: number | undefined
  /** Mutating actions whose click may run without a pause, from DESIGN.md (D27). */
  unattended?: string[] | undefined
}>(), { speed: 1 })

const emit = defineEmits<{ step: [index: number]; done: []; stopped: [index: number]; error: [message: string]; navigate: [path: string] }>()

const { t } = useI18n()
const spotlight = ref<InstanceType<typeof Spotlight> | null>(null)
/** What it is about: it works, it asks, or it tells how it ended. */
const phase = ref<'idle' | 'works' | 'asks' | 'done' | 'stopped' | 'failed'>('idle')
const shown = shallowRef<{ target: DriveTarget; text: string }>()
const total = ref(0)
const current = ref(0)
const failure = ref('')
/** What the paused button does, in its own words. */
const answer = ref({ label: '', danger: false })
const running = computed(() => phase.value === 'works' || phase.value === 'asks')
const ended = computed(() => ({ idle: '', works: '', asks: '', done: t('ui.done'), stopped: t('ui.planStopped', { n: current.value + 1, total: total.value }), failed: failure.value })[phase.value])

/** The plan that runs or ran last; `resume` takes it up again. */
let plan: DrivePlan | undefined
let driver: Driver | undefined
let pausedOn: HTMLElement | null = null
let release = (): void => {}
let go = (): void => {}
let farewell: ReturnType<typeof setTimeout> | undefined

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
  async click(element) {
    await spotlight.value?.press()
    return press(element)
  },
  async navigate(path) {
    emit('navigate', path)
    await new Promise(resolve => requestAnimationFrame(resolve))
  },
  pause(element, step) {
    const control = controlOf(element)
    const name = nameOf(control)
    answer.value = { label: step.kind === 'click' && name !== '' && name.length <= 40 ? name : t('ui.continue'), danger: control.dataset['variant'] === 'danger' }
    shown.value = { target: step.target, text: step.say || t('ui.confirmStep') }
    phase.value = 'asks'
    return new Promise(resolve => {
      const finish = (said: 'go' | 'target') => {
        release()
        // Answered: the question does not stand there while it is done.
        shown.value = { target: step.target, text: name || t('ui.continue') }
        phase.value = 'works'
        resolve(said)
      }
      const onClick = () => finish('target')
      element.addEventListener('click', onClick)
      pausedOn = element
      go = () => finish('go')
      release = () => {
        element.removeEventListener('click', onClick)
        pausedOn = null
        go = release = () => {}
      }
      void nextTick(() => spotlight.value?.focus())
    })
  },
  bound: action => findAction(action),
}

function show(step: PlacedStep): void {
  if (shown.value?.target !== step.target) shown.value = { target: step.target, text: step.say ?? '' }
}

/** A person's press or key anywhere but in the agent's own controls: from now on it is theirs. */
const listener = takesOver(stop, node => node.closest('[data-agent-ui]') !== null || (pausedOn?.contains(node) ?? false))

async function start(next: DrivePlan, from: number): Promise<void> {
  driver?.stop()
  release()
  clearTimeout(farewell)
  plan = next
  total.value = next.steps.length
  const own = createDriver(effects, { speed: props.speed, unattended: props.unattended, onStep: index => { current.value = index; emit('step', index) } })
  driver = own
  shown.value = undefined
  phase.value = 'works'
  listener.on()
  const outcome = await own.run(next, from)
  if (driver !== own) return // a newer plan took over
  release()
  listener.off()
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
    failure.value = sentence(outcome.failure)
    phase.value = 'failed'
    emit('error', failure.value)
  }
}

/** Why it could not go on, for the person who watches. */
function sentence({ name, ...rest }: DriveFailure): string {
  const said = {
    missing: 'ui.planFailed', own: 'ui.planOwn', disabled: 'ui.planDisabled', readOnly: 'ui.planReadOnly',
    option: 'ui.planOption', unsupported: 'ui.planUnsupported', unchanged: 'ui.planUnchanged', invalid: 'ui.planInvalid',
  }[rest.why]
  return t(said, { name, value: ('value' in rest && rest.value) || '', hint: ('hint' in rest && rest.hint) || '' })
}

function clear(): void {
  clearTimeout(farewell)
  if (!running.value) phase.value = 'idle'
}

function stop(): void {
  driver?.stop()
}

/** Runs the plan again from the step it was stopped at. */
function resume(): void {
  if (plan && !running.value) void start(plan, phase.value === 'done' ? 0 : current.value)
}

watch(() => props.plan, next => {
  if (next) void start(next, 0)
  else if (running.value) stop()
  else clear() // whoever took the plan away says how it ended
}, { immediate: true })

onBeforeUnmount(() => {
  driver?.stop()
  driver = undefined
  release()
  listener.off()
  clearTimeout(farewell)
})

defineExpose({ stop, resume })
</script>

<template>
  <Spotlight
    ref="spotlight"
    :open="phase !== 'idle' && (shown !== undefined || !running)"
    :target="shown?.target ?? null"
    :text="ended || shown?.text || ''"
    :missing-text="t('ui.planLooking')"
    :step="running ? current + 1 : undefined"
    :total="total"
    :acting="phase !== 'asks'"
    :pointer="running"
    :speed="speed"
    :closable="false"
    @close="running ? stop() : clear()"
  >
    <template #actions>
      <template v-if="running">
        <Button size="sm" @click="stop"><template #icon><Icon name="hand" /></template>{{ t('ui.takeOver') }}</Button>
        <Button v-if="phase === 'asks'" size="sm" :variant="answer.danger ? 'danger' : 'primary'" @click="go()">{{ answer.label }}</Button>
      </template>
      <template v-else-if="phase === 'done'"><Icon name="check" /></template>
      <template v-else>
        <Button size="sm" @click="resume">{{ phase === 'failed' ? t('ui.retry') : t('ui.continue') }}</Button>
        <Button size="sm" variant="ghost" :label="t('ui.close')" @click="clear"><template #icon><Icon name="x" /></template></Button>
      </template>
    </template>
  </Spotlight>
</template>
