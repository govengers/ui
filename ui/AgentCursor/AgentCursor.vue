<script setup lang="ts">
// AgentCursor: drive mode made visible (D25, D27). Runs a DrivePlan through cursor.ts: a pointer
// moves to each target at human pace, a line beside it says what it does, clicks are real clicks and
// filled values are typed. A mutating click pauses on its button until the person presses it or says
// go. Any press or key outside [data-agent-ui] stops the plan. The drawing is Spotlight's.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Spotlight from '../Spotlight/Spotlight.vue'
import { goOnAt } from '../focus'
import { blocked, fill, press, pressed, spell, spelled, strike, valueOf } from '../agent/act'
import { controlOf, isSubmit, nameOf } from '../agent/control'
import { refusalText, type Failure } from '../agent/refusal'
import { findAction } from '../agent/registry'
import { came, placeOf, resolveTarget, type DrivePlan, type DriveTarget, type PlacedStep } from '../agent/types'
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
  /** For a page that does something on the way. Where nobody listens the cursor goes there itself. */
  navigate: [path: string]
}>()

const { t } = useI18n()
const router = useRouter()
const instance = getCurrentInstance()
const spotlight = ref<InstanceType<typeof Spotlight> | null>(null)
/** What it is about: it works, it asks, or it tells how it ended. It stays that while the line goes away. */
const phase = ref<'works' | 'asks' | 'done' | 'stopped' | 'failed'>('works')
const open = ref(false)
const shown = shallowRef<{ target: DriveTarget; text: string }>()
const current = ref(0)
const place = ref({ n: 1, total: 1 })
const failure = ref('')
/** The answer in the line, where nothing on the page can be pressed for it: a pause, a row. Else the button itself is the answer. */
const answer = ref<string>()
const busy = computed(() => phase.value === 'works' || phase.value === 'asks')
const running = computed(() => open.value && busy.value)
const ended = computed(() => ({ works: '', asks: '', done: t('ui.done'), stopped: t('ui.planStopped', place.value), failed: failure.value })[phase.value])

/** The plan that runs or ran last; `resume` takes it up again. */
let plan: DrivePlan | undefined
let driver: Driver | undefined
/** The button it waits at, and what the plan named it by: a word in it, its label. */
let pausedOn: readonly HTMLElement[] = []
/** It asks for something done by hand or by keys, which goes over half the page: only Escape and Stop end it then. */
let byHand = false
let release = (): void => {}
let go = (): void => {}
let farewell: ReturnType<typeof setTimeout> | undefined
/** What stood in the field when the person took over in the middle of writing. */
let left: { field: HTMLElement; value: string } | undefined
/** The press of a step, and what becomes of it, also when nobody waits for that any more. */
let sent: { step: number; answer: Promise<Failure | undefined> } | undefined
/** Taken up again while the page still answers. */
let waiting = false
/** What stood in each field once it was filled in, and whether the person has put something else in one of them. */
const filled = new Map<number, { target: DriveTarget; value: string }>()
let theirs = false
/** Ring and pointer stand at the target of this step. */
const reached = ref(false)

const effects: DriveEffects<HTMLElement> = {
  query: resolveTarget,
  blocked,
  spelled,
  spell,
  async fill(element, value, live) {
    const refusal = await fill(element, value, live)
    const step = plan?.steps[current.value]
    if (!refusal && live?.() !== false && step?.kind === 'fill') filled.set(current.value, { target: step.target, value: valueOf(element) })
    return refusal
  },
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
    reached.value = true
  },
  searching: show,
  async click(element, live) {
    await spotlight.value?.press()
    // Taken over while the pointer dipped: nothing is pressed any more.
    return live() ? told(press(element)) : undefined
  },
  async strike(element, step, live) {
    await spotlight.value?.press()
    return live() ? told(strike(element, step.keys, step.until, live, undefined, step.from)) : undefined
  },
  mark(element) {
    const was = recordOf(element)
    return now => (now === element || !element.isConnected) && recordOf(now) === was
  },
  async navigate(path) {
    if (instance?.vnode.props?.['onNavigate']) emit('navigate', path)
    else await router.push(path)
    await new Promise(resolve => requestAnimationFrame(resolve))
  },
  pause(element, step) {
    const control = controlOf(element)
    const name = nameOf(control)
    const own = step.kind === 'click' && name !== '' && control.matches('button, a[href], input, summary, [tabindex]')
    answer.value = own ? undefined : step.kind === 'click' && name !== '' && name.length <= 40 ? name : t('ui.continue')
    // Its sentence was written before: it does not know what the person has put in since.
    const says = step.kind === 'click' && changed() ? t('ui.planChanged') : step.say || t('ui.confirmStep')
    // Two sentences, also where the plan wrote the first one without its full stop.
    shown.value = { target: step.target, text: own ? `${says}${/[.!?…:]["”“»)]?$/.test(says) ? '' : '.'} ${t('ui.planPress', { name })}` : says }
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
      const moved = () => finish(async () => ({ why: 'moved', name }))
      const isIt = effects.mark(element)
      let stands = element
      // Heard before the page acts on it: only what the page says from then on is its answer.
      const onClick = (event: Event) => {
        // Another record has come under the button in this very moment: the press was not meant for that one.
        if (!isIt(stands)) {
          event.preventDefault()
          event.stopImmediatePropagation()
          return moved()
        }
        const answered = pressed(stands)
        finish(() => told(answered()))
      }
      const listenAt = (now: HTMLElement | null) => {
        for (const node of pausedOn) node.removeEventListener('click', onClick, true)
        pausedOn = now ? [now, controlOf(now)] : []
        // What is moved by keys is not done by a press: a card would open.
        if (step.kind !== 'keys') for (const node of pausedOn) node.addEventListener('click', onClick, true)
        if (now) stands = now
      }
      // The page goes on while the person thinks: the same button drawn anew is asked about still, another record is not.
      const watcher = setInterval(() => {
        if (step.kind === 'keys') {
          if (came(step.until)) finish(async () => undefined)
          return
        }
        const now = resolveTarget(step.target)
        if (!now || (now === stands && isIt(now))) return
        if (isIt(now)) listenAt(now)
        else moved()
      }, 100)
      listenAt(element)
      byHand = step.kind === 'keys'
      go = () => finish('go')
      release = () => {
        clearInterval(watcher)
        byHand = false
        listenAt(null)
        go = release = () => {}
      }
      void nextTick(() => {
        if (!own) spotlight.value?.focus()
        else if (document.hasFocus()) control.focus({ preventScroll: true })
      })
    })
  },
  bound: action => findAction(action),
}

/** The record an element belongs to: the row of a Table, an entry of a list. */
const keyOf = (element: Element): string | null => element.closest('[data-key]')?.getAttribute('data-key') ?? null

/** Which record, which action, by which name. */
const recordOf = (element: HTMLElement): string => JSON.stringify([keyOf(element), effects.inspect(element).action, nameOf(controlOf(element))])

/** Something else stands in a field now than was filled in. */
const changed = (): boolean => theirs || [...filled.values()].some(({ target, value }) => {
  const field = resolveTarget(target)
  return field !== null && valueOf(field) !== value
})

function told<T extends Failure | undefined>(answered: Promise<T>): Promise<T> {
  sent = { step: current.value, answer: answered }
  return answered
}

/** A step without a word belongs to what was said before it. */
function show(step: PlacedStep): void {
  if (shown.value?.target !== step.target) shown.value = { target: step.target, text: step.say || shown.value?.text || '' }
}

/** A person's press or key anywhere but in the agent's own controls: from now on it is theirs. */
const listener = takesOver(stop, node => node.closest('[data-agent-ui]') !== null || byHand || pausedOn.some(each => each.contains(node)))

async function start(next: DrivePlan, from: number): Promise<void> {
  driver?.stop()
  release()
  clearTimeout(farewell)
  plan = next
  left = sent = undefined
  waiting = false
  if (from === 0) {
    filled.clear()
    theirs = false
  }
  const own = createDriver(effects, {
    speed: props.speed,
    unattended: props.unattended,
    onStep(index) {
      current.value = index
      reached.value = false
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
  const field = outcome.kind === 'stopped' && at?.kind === 'fill' ? resolveTarget(at.target) : null
  left = field ? { field, value: valueOf(field) } : undefined
  if (outcome.kind !== 'done') handOver()
  // Until then the line stays as it is, and nobody is told: the dock of a phone would come between the press and its button.
  await listener.through()
  if (driver !== own) return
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
    const why = refusalText(outcome.failure, t)
    // The form says it already, right above: once is enough. Who is not looking at it hears it all.
    failure.value = 'beside' in outcome.failure && outcome.failure.beside ? t('ui.planRefused', { name: outcome.failure.name }) : why
    phase.value = 'failed'
    emit('error', why)
  }
}

/** Whoever takes over goes on at the field it was at: with the keyboard, too. */
function handOver(): void {
  const held = document.activeElement
  if (shown.value && document.hasFocus() && (held?.matches('body, dialog') || held?.closest('.ui-spotlight'))) goOnAt(resolveTarget(shown.value.target))
}

function clear(): void {
  clearTimeout(farewell)
  if (!running.value) open.value = false
}

/** The plan was taken away: its line goes, and nothing of it can be taken up again. */
function drop(): void {
  driver?.stop()
  driver = plan = undefined
  waiting = false
  release()
  listener.off()
  clearTimeout(farewell)
  open.value = false
}

async function stop(): Promise<void> {
  if (!waiting) return driver?.stop()
  const own = plan
  waiting = false
  listener.off()
  const press = listener.through()
  if (press) await press
  if (plan !== own) return
  phase.value = 'stopped'
  shown.value = undefined
  farewell = setTimeout(clear, 10_000)
  emit('stopped', current.value)
}

/**
 * Goes on at the step it was stopped at; behind it, where the person has given the field a value of their own by
 * now, emptied it too, and where the press went through after all: a second one would do it twice.
 */
async function resume(): Promise<void> {
  if (!plan || running.value) return
  const [again, at] = [plan, current.value]
  if (phase.value === 'done') return start(again, 0)
  // Told before its button is looked for: on a phone the dock lies over the page until then, and nothing under it can be reached.
  emit('step', at)
  await nextTick()
  if (plan !== again || running.value) return
  const step = again.steps[at]
  let passed = left !== undefined && left.field.isConnected && valueOf(left.field) !== left.value
  theirs ||= passed
  if (sent?.step === at) {
    clearTimeout(farewell)
    waiting = true
    shown.value = step && 'target' in step && step.target ? { target: step.target, text: t('ui.tourWaits') } : undefined
    phase.value = 'works'
    listener.on()
    const refusal = await sent.answer
    // Taken over once more, or another plan.
    if (!waiting || plan !== again) return
    waiting = false
    passed = refusal === undefined
  }
  await start(again, at + (passed ? 1 : 0))
}

watch(() => props.plan, next => {
  if (next) void start(next, 0)
  else drop()
}, { immediate: true })

onBeforeUnmount(drop)

/** The last step only shows what has come of it: there is nothing left to take over. */
const receipt = computed(() => phase.value === 'works' && reached.value && current.value === (props.plan?.steps.length ?? 0) - 1 && props.plan?.steps[current.value]?.kind === 'spotlight')

defineExpose({ stop, resume })
</script>

<template>
  <Spotlight
    ref="spotlight"
    :open="open && (shown !== undefined || !busy)"
    :target="shown?.target ?? null"
    :text="ended || shown?.text || ''"
    :missing-text="ended || t('ui.planLooking')"
    :step="busy ? place.n : undefined"
    :total="place.total"
    :acting="phase !== 'asks'"
    :pointer="busy"
    :speed="speed"
    :closable="false"
    @close="running ? stop() : clear()"
  >
    <template #actions>
      <template v-if="phase === 'done' || receipt"><Icon name="check" /></template>
      <template v-else-if="busy">
        <Button size="sm" @click="stop"><template #icon><Icon name="hand" /></template>{{ t('ui.takeOver') }}</Button>
        <Button v-if="phase === 'asks' && answer" size="sm" variant="primary" data-answer @click="go()">{{ answer }}</Button>
      </template>
      <template v-else>
        <Button size="sm" @click="resume">{{ phase === 'failed' ? t('ui.retry') : t('ui.continue') }}</Button>
        <Button size="sm" variant="ghost" :label="t('ui.close')" @click="clear"><template #icon><Icon name="x" /></template></Button>
      </template>
    </template>
  </Spotlight>
</template>
