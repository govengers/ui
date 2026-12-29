<script setup lang="ts">
// DecisionCard: something one person has to decide: the question, the exact values, who asks and until
// when, and under each answer what follows from it. The answer takes the place of the Buttons.
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import RadioGroup from '../../RadioGroup/RadioGroup.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { doneAt, dueIn } from '../../due'
import { formatAge } from '../../format'
import { useNow } from '../../now'
import { useSteady } from '../../steady'
import { useSubmit } from '../../submit'
import DecisionAbout from './DecisionAbout.vue'
import DecisionChosen from './DecisionChosen.vue'
import type { Decision, DecisionAnswer, DecisionChoice, DecisionPerson, DecisionStatus, DecisionValue } from './decision'

const props = withDefaults(defineProps<{
  /** The question, or the act as an order: "Order the pane by express?" */
  title: string
  /** Why it is asked, in a sentence or two. */
  text?: string | undefined
  values?: readonly DecisionValue[] | undefined
  /** Who asks. */
  by?: string | DecisionPerson | undefined
  /** ISO time. */
  askedAt?: string | undefined
  /** Until when: a date, or an ISO time. */
  due?: string | undefined
  /** On the Buttons: the act and its object, "Approve 1,840.00 EUR". */
  approveLabel?: string | undefined
  declineLabel?: string | undefined
  /** What the answer was, in the words of its Button: "Ordered by express". Without it "Approved", "Declined". */
  approvedAs?: string | undefined
  declinedAs?: string | undefined
  /** What follows from each answer, in words. */
  ifApproved?: string | undefined
  ifDeclined?: string | undefined
  /** Several answers instead of yes: one is chosen, then sent. */
  choices?: readonly DecisionChoice[] | undefined
  /** It cannot be undone: the Button is red, and asks once more unless there is a `takeBack`. */
  danger?: boolean | undefined
  /** Whether Decline asks why. */
  reason?: 'none' | 'optional' | 'required' | undefined
  /** The question it asks then. */
  reasonLabel?: string | undefined
  /** Answers to it that are often given; a press writes one into the field. */
  reasons?: readonly string[] | undefined
  /** Sends the answer; rejects when it was not taken. Without it the reader cannot decide. */
  decide?: ((decision: Decision) => Promise<unknown>) | undefined
  /** `data-action` of the Buttons that send: the name of the call. */
  action?: string | undefined
  /** The same of the one that refuses, where that is another call. */
  declineAction?: string | undefined
  /** Who can decide, when the reader cannot. */
  waitsFor?: string | undefined
  status?: DecisionStatus | undefined
  answer?: DecisionAnswer | undefined
  /** Why what was approved did not work. */
  error?: string | undefined
  /** Takes the answer back, for as long as that is possible. */
  takeBack?: (() => Promise<unknown>) | undefined
  /** `data-action` of its Button: the name of that call. */
  takeBackAction?: string | undefined
  /** No frame of its own: in a pane, a Dialog or a Card. */
  bare?: boolean | undefined
  /** With `bare` in a pane that scrolls: what one can do stays at its lower edge. */
  stays?: boolean | undefined
}>(), { reason: 'optional', status: 'open' })
const slots = defineSlots<{
  /** In place of the values: a table, a list to tick, a comparison. */
  default?: () => unknown
  /** After the Buttons, far from them: ask about it, open the record. */
  extra?: () => unknown
}>()

const { t, locale } = useI18n()
const id = useId()
const root = ref<HTMLElement | null>(null)
const outcome = ref<HTMLElement | null>(null)
const now = useNow()

const asker = computed(() => (typeof props.by === 'string' ? { name: props.by } : props.by))
const until = computed(() => (props.due ? dueIn(props.due, locale.value, now.value) : undefined))

/** The answer that was taken, until the page says it itself. */
const taken = shallowRef<Decision & { at: string }>()
const state = computed<DecisionStatus>(() => (props.status !== 'open' ? props.status : taken.value ? (taken.value.approved ? 'approved' : 'declined') : 'open'))
const given = computed<DecisionAnswer>(() => props.answer ?? taken.value ?? {})
/** Decided before it was shown here: what it was about is folded away. */
const early = ref(props.status !== 'open')
const past = computed(() => early.value && state.value !== 'open')
const about = computed(() => props.text !== undefined || (props.values?.length ?? 0) > 0 || slots.default !== undefined)

// ---- answering ----
const refusing = ref(false)
/** What cannot be undone was pressed once, and this is what it said: the second press, at another place, does it. */
const sure = ref<string>()
/** Why not, as far as it is written: a page whose card goes away with its pane keeps it. */
const why = defineModel<string>('why', { default: '' })
let typed = ''
function write(text: string): void { typed = text; why.value = text }
const linesOf = (text: string): string[] => text.split('\n').map((line) => line.trim())
/** One that is often given is a line of its own under what was written; pressed again, that line goes and nothing else. */
function toggle(often: string): void {
  if (linesOf(why.value).includes(often)) write(why.value.split('\n').filter((line) => line.trim() !== often).join('\n').trimEnd())
  else write([why.value.trimEnd(), often].filter(Boolean).join('\n'))
}
const chosen = ref<string | null>(null)
/** Which answer was pressed. */
const sends = ref<'approve' | 'decline'>()
/** Counts the questions that stood here: an answer that arrives late belongs to its own. */
let question = 0
const { form, submit, busy, error: failure, errors, clear } = useSubmit(async () => {
  if (refusing.value) sends.value = 'decline'
  const reason = why.value.trim()
  // The browser takes a few spaces for a reason.
  if (sends.value === 'decline' && props.reason === 'required' && reason === '') throw Object.assign(new Error('no reason'), { fields: { reason: t('ui.fieldMissing') } })
  const decision: Decision = sends.value === 'decline'
    ? { approved: false, ...(reason ? { reason } : {}) }
    : { approved: true, ...(chosen.value === null ? {} : { choice: chosen.value }) }
  const asked = question
  try { await props.decide?.(decision) } catch (failure) {
    if (asked === question) throw failure
  }
  if (asked !== question) return
  taken.value = { ...decision, at: new Date().toISOString() }
  write('')
  stepBack()
})
function stepBack(): void {
  refusing.value = false
  sure.value = undefined
}
/** What is said at the answers to choose from: none was chosen, or the one that was is gone. */
const unchosen = ref<'ui.fieldChoose' | 'ui.choiceGone'>()
watch([() => props.title, () => props.status], ([title, status], [before, was]) => {
  // The page says that it was answered, not always which answer it was: what was sent here stays until it does.
  if (title !== before || !taken.value || status !== (taken.value.approved ? 'approved' : 'declined')) taken.value = undefined
  if (title === before) return
  question += 1
  // Another decision in the same place: nothing that was written for the last one goes out with this one.
  if (status === was) early.value = status !== 'open'
  stepBack()
  unchosen.value = undefined
  // A page that keeps it may have put that of the new one there by now.
  if (why.value === typed) write('')
  chosen.value = null
  clear()
})
// What can no longer be chosen is not chosen either.
const offered = computed(() => props.choices?.some(({ key }) => key === chosen.value) ?? false)
watch(offered, (now) => {
  if (now || chosen.value === null) return
  chosen.value = null
  if (state.value === 'open') unchosen.value = 'ui.choiceGone'
})
/** What the second press would do. Is it something else than the first press was for, one starts from the first again. */
const subject = computed(() => JSON.stringify([props.values, props.approveLabel, props.ifApproved, chosen.value]))
watch([subject, busy], async () => {
  if (busy.value || sure.value === undefined || sure.value === subject.value) return
  const held = root.value?.contains(document.activeElement) ?? false
  sure.value = undefined
  if (!held) return
  await nextTick()
  root.value?.querySelector<HTMLElement>(unchosen.value ? 'input[type="radio"]' : '[data-answer="approve"]')?.focus()
}, { flush: 'post' })
/** As high as it was while it waited: the answer moves nothing that stands under the card. Who scrolls on moves everything anyway: 0 from then on. */
const height = ref<number>()
function keepHeight(): void {
  if (!refusing.value && sure.value === undefined) height.value = root.value?.offsetHeight
}
function letGo(): void {
  window.removeEventListener('scroll', letGo, true)
  if (height.value) height.value = 0
}
onBeforeUnmount(letGo)
function send(answer: 'approve' | 'decline'): void {
  if (busy.value) return
  keepHeight()
  sends.value = answer
  void submit()
}
async function approve(): Promise<void> {
  unchosen.value = props.choices !== undefined && !offered.value ? 'ui.fieldChoose' : undefined
  if (unchosen.value) return root.value?.querySelector<HTMLElement>('input[type="radio"]')?.focus()
  if (!props.danger || props.takeBack || sure.value !== undefined) return send('approve')
  clear()
  keepHeight()
  sure.value = subject.value
  await nextTick()
  root.value?.querySelector<HTMLElement>('[data-answer="back"]')?.focus()
}
async function decline(): Promise<void> {
  clear()
  if (props.reason === 'none') return send('decline')
  keepHeight()
  refusing.value = true
  await nextTick()
  root.value?.querySelector('textarea')?.focus()
}
async function goBack(to: 'approve' | 'decline'): Promise<void> {
  stepBack()
  clear()
  await nextTick()
  root.value?.querySelector<HTMLElement>(`[data-answer="${to}"]`)?.focus()
}
const back = useSubmit(async () => {
  await props.takeBack?.()
  taken.value = undefined
})

/** The Buttons are gone with the answer: a focus they held goes on to the line that says it, a reader elsewhere keeps theirs. */
watch(state, async (after, before) => {
  window[after === 'open' ? 'removeEventListener' : 'addEventListener']('scroll', letGo, true)
  const held = document.activeElement === document.body || (root.value?.contains(document.activeElement) ?? false)
  const pressed = sends.value !== undefined || before !== 'open'
  sends.value = undefined
  await nextTick()
  if (!held || !pressed) return
  if (after === 'open') root.value?.querySelector<HTMLElement>('[data-answer]')?.focus()
  else outcome.value?.focus({ preventScroll: true })
})
/** A press is meant for the amount that was read: one that has just changed counts as something new. */
const steady = useSteady(() => JSON.stringify([state.value, refusing.value, sure.value !== undefined, props.values, props.approveLabel]))
/** The answers themselves, pressed for the keys of a page where one decision follows the other: they do nothing where the Button would not. */
const press = (answer: 'approve' | 'decline') => (): void => root.value?.querySelector<HTMLElement>(`.ui-decision-card__answers [data-answer="${answer}"]`)?.click()
defineExpose({ approve: press('approve'), decline: press('decline') })

/** Which of several answers it was. */
const picked = computed(() => (state.value === 'approved' ? props.choices?.find(({ key }) => key === given.value.choice) : undefined))
/** The answer in its own words, before who gave it and when. */
const named = computed(() => picked.value?.label ?? (state.value === 'approved' ? props.approvedAs : state.value === 'declined' ? props.declinedAs : undefined))
const result = computed(() => {
  const { by, at } = given.value
  const answered = named.value !== undefined && (by ? t('ui.answeredBy', { by }) : t('ui.answered'))
  const words = {
    open: '',
    approved: answered || (by ? t('ui.approvedBy', { by }) : t('ui.approved')),
    declined: answered || (by ? t('ui.declinedBy', { by }) : t('ui.declined')),
    expired: t('ui.decisionExpired'),
    withdrawn: by ? t('ui.withdrawnBy', { by }) : t('ui.withdrawn'),
  }[state.value]
  return at ? `${words}, ${doneAt(at, locale.value, now.value)}` : words
})
/** What follows from the answer that was just given: that is what one wants to know now. A choice still says it itself. */
const then = computed(() => {
  if (past.value || props.error) return undefined
  if (state.value === 'declined') return props.ifDeclined
  return state.value === 'approved' && !picked.value ? props.ifApproved : undefined
})
/** All of it at once, for who hears it. */
const heard = computed(() => (past.value || state.value === 'open' ? '' : [named.value, result.value, props.error].filter(Boolean).join('. ')))
const signs = { open: 'clock', approved: 'check', declined: 'x', expired: 'clock', withdrawn: 'undo-2' } as const
const options = computed(() => props.choices?.map(({ key, label, description }) => ({ value: key, label, ...(description ? { description } : {}) })) ?? [])
</script>

<template>
  <div ref="root" class="ui-decision-card" role="group" :aria-labelledby="`${id}-title`" :data-state="state" :data-bare="bare || undefined" :data-stays="stays || undefined" :data-past="past || undefined" :data-held="(state !== 'open' && !past && height !== undefined) || undefined" :style="{ minHeight: state === 'open' || past || !height ? undefined : `${height}px` }">
    <header class="ui-decision-card__head">
      <p :id="`${id}-title`" class="ui-decision-card__title">{{ title }}</p>
      <div v-if="!past && (asker || until)" class="ui-decision-card__facts">
        <span v-if="asker" class="ui-decision-card__asker"><Avatar :name="asker.name" :src="asker.src" size="sm" aria-hidden="true" />{{ askedAt ? t('ui.asksWhen', { by: asker.name, when: formatAge(askedAt, locale, now) }) : t('ui.asks', { by: asker.name }) }}</span>
        <span v-if="until && state === 'open'" class="ui-decision-card__due" :data-state="until.state"><Icon name="clock" size="sm" />{{ t(until.state === 'late' ? 'ui.answerWasDue' : 'ui.answerDue', { when: until.text }) }}</span>
      </div>
    </header>
    <DecisionAbout v-if="!past && about" :text="text" :values="values"><template v-if="$slots.default" #default><slot /></template></DecisionAbout>

    <!-- One place for all of it: what one can do, and then what was done. -->
    <div class="ui-decision-card__foot" v-bind="steady">
      <div v-if="state !== 'open'" key="outcome" class="ui-decision-card__outcome">
        <DecisionChosen v-if="picked && choices && !past" :choices="choices" :chosen="picked.key" />
        <p ref="outcome" class="ui-decision-card__result" tabindex="-1"><Icon :name="named ? 'check' : signs[state]" size="sm" /><span><template v-if="named"><span :class="{ 'ui-visually-hidden': picked && !past }">{{ named }}</span><span class="ui-visually-hidden">. </span></template><span :class="{ 'ui-decision-card__who': named && (past || !picked) }">{{ result }}</span></span></p>
        <Button v-if="takeBack && (state === 'approved' || state === 'declined')" size="sm" variant="ghost" :data-action="takeBackAction" :loading="back.busy.value" @click="back.submit">{{ t('ui.takeBack') }}</Button>
        <p v-if="given.reason" class="ui-decision-card__given">{{ given.reason }}</p>
        <p v-if="then" class="ui-decision-card__given" data-then>{{ then }}</p>
        <p v-if="error || back.error.value" class="ui-decision-card__error" :role="back.error.value ? 'alert' : undefined"><Icon name="circle-exclamation-point" size="sm" />{{ back.error.value || error }}</p>
      </div>
      <form v-else-if="refusing && decide" key="reason" class="ui-decision-card__reason" v-bind="form" @submit.stop>
        <Field :label="reasonLabel ?? t('ui.whyNot')" :required="reason === 'required'" :error="errors['reason']"><Textarea :model-value="why" name="reason" :rows="2" @update:model-value="write" /></Field>
        <div v-if="reasons?.length" class="ui-decision-card__often" role="group" :aria-label="reasonLabel ?? t('ui.whyNot')">
          <Button v-for="each in reasons" :key="each" size="sm" :aria-pressed="linesOf(why).includes(each)" @click="toggle(each)">{{ each }}</Button>
        </div>
        <p v-if="failure" class="ui-decision-card__error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ failure }}</p>
        <p v-if="ifDeclined" class="ui-decision-card__then">{{ ifDeclined }}</p>
        <div class="ui-decision-card__actions">
          <Button type="submit" variant="primary" :data-action="declineAction ?? action" :loading="busy">{{ declineLabel ?? t('ui.decline') }}</Button>
          <Button variant="ghost" :disabled="busy" @click="goBack('decline')">{{ t('ui.back') }}</Button>
        </div>
      </form>
      <!-- Back is where the red Button was: two quick presses change nothing. -->
      <div v-else-if="sure !== undefined && decide" key="sure" class="ui-decision-card__reason">
        <p :id="`${id}-sure`" class="ui-decision-card__then" data-danger>{{ ifApproved ?? t('ui.cannotUndo') }}</p>
        <p v-if="failure" class="ui-decision-card__error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ failure }}</p>
        <div class="ui-decision-card__actions">
          <Button data-answer="back" :disabled="busy" :aria-describedby="`${id}-sure`" @click="goBack('approve')">{{ t('ui.back') }}</Button>
          <Button data-answer="approve" variant="danger" :data-action="action" :loading="busy" :aria-describedby="`${id}-sure`" @click="approve">{{ approveLabel ?? t('ui.approve') }}</Button>
        </div>
      </div>
      <div v-else-if="decide" key="answers" class="ui-decision-card__open">
        <Field v-if="choices" group hide-label :label="title" :error="unchosen && t(unchosen)"><RadioGroup v-model="chosen" :options="options" :name="`${id}-choice`" @update:model-value="unchosen = undefined" /></Field>
        <p v-if="failure" class="ui-decision-card__error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ failure }}</p>
        <div class="ui-decision-card__answers">
          <div class="ui-decision-card__answer">
            <Button data-answer="approve" :variant="danger ? 'danger' : 'primary'" :data-action="danger && !takeBack ? undefined : action" :loading="busy && sends === 'approve'" :disabled="busy && sends === 'decline'" :aria-describedby="ifApproved ? `${id}-yes` : undefined" @click="approve">{{ approveLabel ?? t(choices ? 'ui.sendAnswer' : 'ui.approve') }}</Button>
            <p v-if="ifApproved" :id="`${id}-yes`" class="ui-decision-card__then" :data-danger="danger || undefined">{{ ifApproved }}</p>
          </div>
          <div v-if="!choices || declineLabel" class="ui-decision-card__answer">
            <Button data-answer="decline" :data-action="reason === 'none' ? declineAction ?? action : undefined" :loading="busy && sends === 'decline'" :disabled="busy && sends === 'approve'" :aria-describedby="ifDeclined ? `${id}-no` : undefined" @click="decline">{{ declineLabel ?? t('ui.decline') }}</Button>
            <p v-if="ifDeclined" :id="`${id}-no`" class="ui-decision-card__then">{{ ifDeclined }}</p>
          </div>
          <div v-if="$slots.extra" class="ui-decision-card__extra"><slot name="extra" /></div>
        </div>
      </div>
      <p v-else-if="waitsFor" key="waits" class="ui-decision-card__waits">{{ t('ui.routeWaits', { who: waitsFor }) }}</p>
    </div>
    <DecisionAbout v-if="past && about" past :text="text" :values="values"><template v-if="$slots.default" #default><slot /></template></DecisionAbout>
    <p class="ui-visually-hidden" role="status">{{ heard }}</p>
  </div>
</template>

<style scoped src="./DecisionCard.css"></style>
