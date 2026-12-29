<script setup lang="ts">
// Stepper: a form in parts (D33). The page owns which step one is on (v-model) and what is typed; the
// frame checks a step before it is left, runs what the step has to run, and finds the step a refused
// field stands in. Every step that was reached stays in the page, so going back loses nothing, and
// leaving the page asks first. Many steps stand at the side of the fields where there is room.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../ActionBar/ActionBar.vue'
import Button from '../../Button/Button.vue'
import type { Control } from '../../Field/validity'
import Icon from '../../Icon/Icon.vue'
import Steps from '../../Steps/Steps.vue'
import type { Step } from '../../Steps/steps'
import { useSteady } from '../../steady'
import { useSubmit } from '../../submit'
import { useLeaveGuard } from '../LiveForm/leaveGuard'
import LeaveSteps from './LeaveSteps.vue'
import StepReview from './StepReview.vue'
import { useElsewhere } from './elsewhere'
import { canOpen, stands, type StepItem } from './stepper'

const props = defineProps<{
  steps: readonly StepItem[]
  /** The key of the step one is on. */
  modelValue: string
  /** What the steps lead to: "New supplier". */
  label?: string | undefined
  /** The page keeps what is typed, as a draft: then leaving asks nothing. `steps`: only when a step is left, so what was typed since is asked for. */
  drafts?: boolean | 'steps' | undefined
}>()
const emit = defineEmits<{
  'update:modelValue': [key: string]
  /** The last step was left, after its `run`. */
  finish: []
  /** An optional step was passed over. */
  skip: [key: string]
}>()
defineSlots<{
  /** The fields of one step; `errors` by their `name`. It is drawn once for each step that was reached. */
  default?: (scope: { step: StepItem; index: number; errors: Readonly<Record<string, string>> }) => unknown
  /** At the start of the bar: "Save as a draft". */
  lead?: () => unknown
}>()

const { t } = useI18n()
const root = ref<HTMLFormElement | null>(null)
const index = computed(() => Math.max(0, props.steps.findIndex(({ key }) => key === props.modelValue)))
const current = computed(() => props.steps[index.value])
const last = computed(() => index.value === props.steps.length - 1)
/** Steps before the furthest one were left with Continue: a draft that is opened again counts them as done. */
const furthest = ref(index.value)
const reached = computed(() => props.steps.slice(0, furthest.value + 1))
const skipped = reactive(new Set(props.steps.filter((step) => step.skipped).map(({ key }) => key)))
/** The step one came from to correct something: from there Continue leads back. */
const from = ref<string>()

const elsewhere = useElsewhere(root, () => props.steps)

// ---- leaving the page ----
/** The steps with something in them that the page has not kept, and how often anything was changed. */
const typed = reactive(new Set<string>())
let changes = 0
function onChange(event: Event): void {
  changes += 1
  typed.add(props.modelValue)
  elsewhere.forgive(event.target as Control)
  // Who fills it in after all has not skipped it.
  if (current.value) skipped.delete(current.value.key)
}
const leave = ref<InstanceType<typeof LeaveSteps> | null>(null)
useLeaveGuard(computed(() => typed.size > 0 && props.drafts !== true), computed(() => leave.value?.ask))
// The dialog it stands in has closed and asked for itself: nothing is left that leaving could lose.
let around: HTMLDialogElement | null | undefined
const onClosed = (): void => { typed.clear() }
onMounted(() => {
  around = root.value?.closest('dialog')
  around?.addEventListener('close', onClosed)
})
onBeforeUnmount(() => around?.removeEventListener('close', onClosed))

// ---- leaving a step ----
/** Steps before this position that are not right: somebody went back from them in the middle of a change. */
const gapBefore = (position: number): string | undefined =>
  elsewhere.look(reached.value.slice(0, position).filter(({ key, locked }) => key !== props.modelValue && !locked && !skipped.has(key)))
/** A later step that was pressed in the list; Continue has none. */
let wanted: string | undefined
const { form, busy, error, errors, clear } = useSubmit(async () => {
  const step = current.value
  if (!step) return
  const target = wanted
  wanted = undefined
  const sent = changes
  try {
    const wrong = step.check?.()
    if (wrong && Object.keys(wrong).length > 0) throw Object.assign(new Error(t('ui.errorInput')), { fields: wrong })
    const gap = gapBefore(index.value)
    if (gap !== undefined) {
      from.value ??= step.key
      return emit('update:modelValue', gap)
    }
    await step.run?.()
  } catch (failure) {
    const first = elsewhere.sortOut(failure, step.key)
    if (first === undefined) throw failure
    from.value = step.key
    return emit('update:modelValue', first)
  }
  skipped.delete(step.key)
  elsewhere.settle(step.key)
  // Only this one was saved, and not what was changed while it was on its way.
  if (props.drafts === 'steps' && changes === sent) typed.delete(step.key)
  goOn(target)
})
/** The `run` of a step is on its way: for the `busy` of a Dialog around it, which must not close meanwhile. */
defineExpose({ busy })
/** To the next step that has to be corrected, back to where one came from, or on. */
function goOn(target?: string): void {
  const goal = target ?? from.value ?? props.steps[index.value + 1]?.key
  const gap = gapBefore(goal === undefined ? props.steps.length : props.steps.findIndex(({ key }) => key === goal))
  if (gap !== undefined) from.value = goal ?? props.modelValue
  const next = gap ?? (target === undefined ? props.steps.find(({ key }) => elsewhere.open(key))?.key : undefined) ?? goal
  if (next === undefined) {
    // It is on its way: what follows, another page as a rule, asks nothing.
    typed.clear()
    return emit('finish')
  }
  emit('update:modelValue', next)
}
function goBack(key: string | undefined, toReturn = false): void {
  if (key === undefined || busy.value) return
  clear()
  if (toReturn) from.value ??= props.modelValue
  emit('update:modelValue', key)
}
function open(key: string): void {
  const position = props.steps.findIndex((step) => step.key === key)
  if (position < index.value) return goBack(key, true)
  // Forward only past what is right.
  wanted = key
  root.value?.requestSubmit()
}
function skip(): void {
  const step = current.value
  if (!step || busy.value) return
  clear()
  // What was refused in it is not sent.
  elsewhere.drop(step.key)
  skipped.add(step.key)
  emit('skip', step.key)
  goOn()
}

// ---- arriving ----
const turn = ref<'next' | 'back'>()
watch([index, () => props.modelValue], async ([at, key], [before, previous]) => {
  furthest.value = Math.max(furthest.value, at)
  // A list that grows before the current step changes its number, not its content.
  if (key === previous) return
  turn.value = at > before ? 'next' : 'back'
  // There again, or past it by the list: nothing leads back any more.
  if (at >= props.steps.findIndex((step) => step.key === from.value)) from.value = undefined
  await nextTick()
  const panel = root.value?.querySelector<HTMLElement>(`[data-step="${CSS.escape(key)}"]`)
  const wrong = [...panel?.querySelectorAll<HTMLElement>('[name]') ?? []].find((control) => elsewhere.has(control))
  // The screen reader hears the name of the step, Tab reaches its first field; a refused one gets it at once.
  ;(wrong ?? panel)?.focus({ preventScroll: true })
  if (root.value && root.value.getBoundingClientRect().top < 0) root.value.scrollIntoView({ block: 'start' })
  // In a long step it may stand far below its start: with its label and the sentence under it.
  if (wrong) (wrong.closest('.ui-field') ?? wrong).scrollIntoView({ block: 'nearest' })
})

const marks = computed((): Step[] => props.steps.map((step, position) => {
  const wrong = position === index.value ? undefined : elsewhere.in(step.key)
  return {
    key: step.key, label: step.title,
    state: position === index.value ? 'current' : wrong ? 'failed' : skipped.has(step.key) ? 'skipped' : position < furthest.value ? 'done' : 'upcoming',
    text: wrong?.text ?? (step.optional && position >= index.value && !skipped.has(step.key) ? t('ui.optional') : undefined),
    open: !busy.value && canOpen(props.steps, position, index.value, furthest.value),
  }
}))
const errorsIn = (key: string): Record<string, string> => ({ ...elsewhere.errors(key), ...(key === props.modelValue ? errors : {}) })
const before = computed(() => (from.value === undefined ? props.steps[index.value - 1] : undefined))
const goesOn = computed(() => {
  const wrong = props.steps.findIndex(({ key }) => key !== props.modelValue && elsewhere.open(key))
  // What its `run` does is on the Button whenever it is done; only one that is wrong before it comes first, and nothing runs.
  if (current.value?.continueLabel && (wrong === -1 || wrong > index.value)) return current.value.continueLabel
  const origin = wrong === -1 ? props.steps.find(({ key }) => key === from.value) : undefined
  return origin ? t('ui.backTo', { step: origin.title }) : t(last.value && wrong === -1 ? 'ui.finish' : 'ui.continue')
})
const steady = useSteady(() => props.modelValue)

// ---- over the fields or at their side: by the room of the page, not of the form, which is narrower ----
const room = ref(0)
const aside = computed(() => stands(props.steps.length, room.value) === 'side')
let sizes: ResizeObserver | undefined
onMounted(() => {
  const page = root.value?.parentElement
  if (!page) return
  const measure = (): void => {
    const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(page)
    const inner = page.clientWidth - (parseFloat(paddingInlineStart) || 0) - (parseFloat(paddingInlineEnd) || 0)
    room.value = inner / parseFloat(getComputedStyle(document.documentElement).fontSize)
  }
  // At once, so that the steps never stand over the fields for one frame.
  measure()
  if (typeof ResizeObserver === 'undefined') return
  sizes = new ResizeObserver(measure)
  sizes.observe(page)
})
onBeforeUnmount(() => sizes?.disconnect())
</script>

<template>
  <form ref="root" class="ui-stepper" :data-aside="aside || undefined" v-bind="form" @input="onChange" @change="onChange">
    <Steps class="ui-stepper__steps" :steps="marks" :list="aside" :label="label ?? t('ui.stepsOf')" @go="open" />

    <div class="ui-stepper__body">
      <div class="ui-stepper__way">
        <!-- Only the one in sight takes part in the form; the others keep what was typed. -->
        <fieldset
          v-for="(step, position) in reached" :key="step.key" class="ui-stepper__panel" :class="{ 'ui-turn': step.key === modelValue }" :data-step="step.key" :data-turn="step.key === modelValue ? turn : undefined"
          :aria-label="step.title" tabindex="-1" :disabled="step.key !== modelValue" :hidden="step.key !== modelValue"
        >
          <p v-if="step.text" class="ui-stepper__text">{{ step.text }}</p>
          <StepReview v-if="step.review" :steps="steps.slice(0, position).filter(({ summary }) => summary)" :skipped="skipped" @change="(key) => goBack(key, true)" />
          <slot :step="step" :index="position" :errors="errorsIn(step.key)" />
        </fieldset>
      </div>

      <p v-if="error" class="ui-stepper__error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ error }}</p>
      <ActionBar class="ui-stepper__bar" v-bind="steady">
        <template v-if="$slots.lead" #lead><slot name="lead" /></template>
        <Button v-if="before && !before.locked" variant="ghost" :disabled="busy" @click="goBack(before.key)">{{ t('ui.back') }}</Button>
        <Button v-if="current?.optional" variant="ghost" :disabled="busy" @click="skip">{{ t('ui.skip') }}</Button>
        <Button type="submit" variant="primary" :loading="busy" :data-action="current?.action ?? (last ? undefined : 'continue')" @click="wanted = undefined">{{ goesOn }}</Button>
      </ActionBar>
    </div>
    <LeaveSteps ref="leave" />
  </form>
</template>

<style scoped>
.ui-stepper, .ui-stepper__body { display: grid; align-content: start; gap: var(--ui-space-6); min-width: 0; }
.ui-stepper { max-width: var(--ui-content-max); scroll-margin-block-start: calc(var(--ui-sticky-top, 0px) + var(--ui-space-4)); }
.ui-stepper > *, .ui-stepper__body > * { min-width: 0; }
/* The names have no room over the fields, and there is room beside them: they stay in sight there, the first on the line of the first words. */
.ui-stepper[data-aside] { grid-template-columns: 14rem minmax(0, var(--ui-content-max)); column-gap: var(--ui-space-10); max-width: none; }
.ui-stepper[data-aside] > .ui-stepper__steps { position: sticky; inset-block-start: calc(var(--ui-sticky-top, 0px) + var(--ui-space-4)); align-self: start; margin-block-start: calc(-1 * var(--ui-space-2)); }
/* The way of a step that comes in is clipped here, so that a phone page does not widen; the ring around a field, or around Change, which reaches over the edge, has room. */
.ui-stepper__way { overflow-x: clip; }
/* The margin counts only where both axes are clipped, and Chromium takes no calc() for it. */
@supports (overflow-clip-margin: 1px) { .ui-stepper__way { overflow: clip; overflow-clip-margin: var(--ui-space-4); } }
.ui-stepper__panel { display: grid; gap: var(--ui-space-5); min-width: 0; margin: 0; padding: 0; border: 0; }
.ui-stepper__panel[hidden] { display: none; }
/* Arrived by keys, the ring stands around the name of the step, which is what is heard; a frame around all of its fields would say "field". */
.ui-stepper__panel:focus { outline: none; }
.ui-stepper:has(.ui-stepper__panel:focus-visible) > .ui-stepper__steps :deep(:is([aria-current="step"], .ui-steps__here) .ui-steps__name) { outline: 2px solid var(--ui-focus); outline-offset: var(--ui-space-1); border-radius: var(--ui-radius-sm); }
.ui-stepper__text { max-width: var(--ui-measure); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ui-stepper__error { display: flex; gap: var(--ui-space-2); color: var(--ui-danger); font-size: var(--ui-text-sm); }
.ui-stepper__error > .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
</style>
