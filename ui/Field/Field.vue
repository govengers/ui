<script setup lang="ts">
// Field: label, hint and error around one control. Wires id, aria-describedby, aria-invalid and
// required into the control through field.ts; the control does not need to know its label.
// It also says what the browser finds wrong with the control, in our words and in this place, so that
// no form shows a bubble: when the person leaves the control, or sends the form (validity.ts).
// `group` makes it a fieldset with a legend for a set of checkboxes or radios.
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, ref, shallowRef, toRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { fieldId, fieldKey, type Room } from './field'
import { afterPress, fieldText, isControl, isDue, saidLater, validityText, type Control } from './validity'

const props = defineProps<{
  label: string
  /** What to know before filling it in. It stays when there is an error. */
  hint?: string | undefined
  /** What is wrong with it, from the server ("must not be empty" becomes a sentence) or the page; its presence marks the control invalid. */
  error?: string | undefined
  /** Worth knowing, but it stops nobody: "This number was used on 12 November." */
  warning?: string | undefined
  /** Checked, and right: "Confirmed by the register." */
  success?: string | undefined
  required?: boolean | undefined
  /** Says "optional" beside the label: for the few in a form where most are needed. */
  optional?: boolean | undefined
  /** Hide the label visually; it stays for assistive technology. */
  hideLabel?: boolean | undefined
  /** A fieldset with a legend, for a group of checkboxes or radios. */
  group?: boolean | undefined
  /** Label and hint at the start, the control or the group beside them: a list of settings. Under each other on a narrow screen. */
  row?: boolean | undefined
}>()

const { t, locale } = useI18n()
const root = ref<HTMLElement>()
const id = fieldId()
/** A legend stands in no grid, and in Safari not even floating: in a row the same is said with a role. */
const fieldset = computed(() => props.group && !props.row)
/** What the browser found, while no sentence of the page stands there. */
const found = ref('')
/** The control it was found at: a group has several. */
const wrong = shallowRef<Control>()
const message = computed(() => (props.error ? fieldText(props.error, t) : found.value))
const invalid = computed(() => message.value !== '')
/** What is said about a value that is not refused. */
const advice = computed(() => {
  if (invalid.value) return undefined
  if (props.warning) return { tone: 'warning', icon: 'triangle-exclamation-point', text: props.warning } as const
  return props.success ? { tone: 'success', icon: 'circle-check', text: props.success } as const : undefined
})
const room = ref<Room>()
const note = ref('')
const over = computed(() => (room.value ? Math.max(0, room.value.used - room.value.limit) : 0))
const tooLong = computed(() => (over.value > 0 && !invalid.value ? t('ui.fieldOver', { n: over.value }, over.value) : ''))
const number = (value: number): string => new Intl.NumberFormat(locale.value).format(value)

const describedBy = computed(() => [
  (invalid.value || advice.value) && `${id}-error`,
  note.value && `${id}-note`,
  props.hint && `${id}-hint`,
  room.value && `${id}-limit`,
].filter(Boolean).join(' ') || undefined)

provide(fieldKey, { id, label: toRef(props, 'label'), group: toRef(props, 'group'), describedBy, invalid, required: toRef(props, 'required'), room, note, judge, wrong: computed(() => (props.group && !props.error && found.value ? wrong.value : undefined)) })

/** A new sentence is a new line, which comes in and is read out. One that only keeps up with somebody who types stays where it is, and is read out when they are done. */
const line = ref(0)
const quiet = ref(false)
let typing = false
/** The form was sent and another field, before this one, has the focus: three voices at once say nothing. */
let behind = false

/** Mine, and not of a Field inside this one. */
function mine(target: EventTarget | null): target is Control {
  return isControl(target) && target.closest('.ui-field') === root.value
}
function say(control: Control): void {
  wrong.value = control
  found.value = validityText(control, t)
}
/** Once something was said it keeps up: it goes as soon as the value is right, "12 characters too many" becomes 2. What is only said to who leaves or sends goes, too. */
function recheck(): void {
  const control = wrong.value
  if (found.value) found.value = control?.isConnected && control.willValidate && !control.validity.valid && !saidLater(control) ? validityText(control, t) : ''
}

watch(message, (now, before) => {
  quiet.value = behind || (typing && before !== '')
  if (now && !quiet.value) line.value += 1
})
/** The reason stands under the control, where the edge of the screen or the foot of a table may hide it: it comes into sight, and what has the focus by now, which it moved down, stays there. */
const reason = ref<HTMLElement>()
const show = (): void => { for (const each of [reason.value, document.querySelector(':focus-visible')]) each?.scrollIntoView?.({ block: 'nearest' }) }
watch(line, () => { if (root.value?.contains(document.activeElement)) show() }, { flush: 'post' })
function onInput(): void {
  typing = true
  recheck()
  void nextTick(() => (typing = false))
}

/** Its value is the same, and wrong since another field changed: nobody will leave it, so it is said now. */
function judge(control: Control): void {
  if (mine(control) && !control.validity.valid) say(control)
  else recheck()
}

// The form was sent: the browser's bubble stays away, the first wrong control has the focus.
function refuse(event: Event): void {
  const control = event.target
  if (!mine(control)) return
  event.preventDefault()
  const controls = control.form ? [...control.form.elements] : [control]
  const first = controls.find((each) => isControl(each) && !each.validity.valid)
  // Only the one with the focus is read out; the others are, when somebody comes to them.
  quiet.value = behind = !root.value!.contains(first ?? null)
  void nextTick(() => (behind = false))
  // Of a group of radios every single one is refused.
  if (!wrong.value || !found.value || control === wrong.value) say(control)
  if (first === control) control.focus()
}
function leave(event: Event): void {
  const control = event.target
  if (!mine(control)) return
  const changed = event.type === 'change'
  quiet.value = false
  afterPress(() => {
    if (!control.isConnected || !control.willValidate || !isDue(control, changed)) return recheck()
    say(control)
    // Left by a press elsewhere. Whoever has scrolled on meanwhile is not pulled back.
    const { top, bottom } = control.getBoundingClientRect()
    if (bottom > 0 && top < window.innerHeight) void nextTick(show)
  })
}

const forget = (event: Event): void => {
  if (wrong.value?.form === event.target) found.value = ''
}
const sent = (event: Event): void => {
  if ((event.target as Element).contains(root.value!)) quiet.value = false
}
onMounted(() => {
  document.addEventListener('reset', forget)
  document.addEventListener('submit', sent, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('reset', forget)
  document.removeEventListener('submit', sent, true)
})
// The page set another value, or one was chosen from a list, which is no event of the control: whoever gave the error hears it from here (submit.ts).
onUpdated(() => {
  recheck()
  if (props.error) root.value?.dispatchEvent(new Event('ui-field-updated', { bubbles: true }))
})

/** The count for somebody who cannot see it: when typing pauses, and only near the end or past it. */
const counted = ref('')
let pause: ReturnType<typeof setTimeout> | undefined
watch(room, (now, before) => {
  clearTimeout(pause)
  if (!now || !before || now.used === before.used) return
  const left = now.limit - now.used
  pause = setTimeout(() => (counted.value = left < 0 ? t('ui.fieldOver', { n: -left }, -left) : left <= Math.max(10, now.limit * 0.1) ? t('ui.fieldLeft', { n: left }, left) : ''), 1000)
})
onBeforeUnmount(() => clearTimeout(pause))
</script>

<template>
  <component
    :is="fieldset ? 'fieldset' : 'div'"
    :role="group && !fieldset ? 'group' : undefined"
    :aria-labelledby="group && !fieldset ? `${id}-label` : undefined"
    ref="root"
    class="ui-field"
    :data-invalid="invalid || undefined"
    :data-row="row || undefined"
    :aria-describedby="group ? describedBy : undefined"
    @invalid.capture="refuse"
    @input="onInput"
    @change="leave"
    @focusout="leave"
  >
    <component :is="fieldset ? 'legend' : group ? 'span' : 'label'" :id="group && !fieldset ? `${id}-label` : undefined" :for="group ? undefined : id" class="ui-field__label" :class="{ 'ui-visually-hidden': hideLabel }">
      <span>{{ label }}</span>
      <template v-if="required">
        <span class="ui-field__mark" aria-hidden="true">*</span>
        <!-- A fieldset has no `required` that a screen reader could read out. -->
        <span v-if="group" class="ui-visually-hidden">{{ t('ui.required') }}</span>
      </template>
      <span v-else-if="optional" class="ui-field__mark ui-field__optional">{{ t('ui.optional') }}</span>
    </component>
    <div class="ui-field__body">
      <div class="ui-field__control"><slot /></div>
      <!-- Behind the control for the Tab key, beside the label for the eye. -->
      <div v-if="$slots.aside" class="ui-field__aside"><slot name="aside" /></div>
      <p v-if="message" :id="`${id}-error`" ref="reason" :key="line" class="ui-field__error" :role="quiet ? undefined : 'alert'"><Icon name="circle-exclamation-point" size="sm" class="ui-field__sign" />{{ message }}</p>
      <p v-else-if="advice" :id="`${id}-error`" :key="advice.text" class="ui-field__advice" :data-tone="advice.tone" role="status"><Icon :name="advice.icon" size="sm" class="ui-field__sign" />{{ advice.text }}</p>
      <p v-if="note" :id="`${id}-note`" :key="note" class="ui-field__note" role="status">{{ note }}</p>
      <template v-if="room">
        <span class="ui-field__room" :data-over="over > 0 || undefined" aria-hidden="true"><span v-if="tooLong">{{ tooLong }}</span><span>{{ t('ui.positionOf', { n: number(room.used), total: number(room.limit) }) }}</span></span>
        <span :id="`${id}-limit`" class="ui-visually-hidden">{{ t('ui.fieldLong', { n: number(room.limit) }) }}{{ tooLong && ` ${tooLong}` }}</span>
        <span class="ui-visually-hidden" role="status">{{ counted }}</span>
      </template>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
  </component>
</template>

<style scoped>
/* The label with what stands beside it, the control, the lines under it with the count at their end. */
.ui-field { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-content: start; column-gap: var(--ui-space-3); min-width: 0; margin: 0; padding: 0; border: 0; }
/* One grid for all of it. In a row the control and what is said about it are a column of their own. */
.ui-field__body { display: contents; }
.ui-field > *, .ui-field__body > * { grid-column: 1 / -1; }
.ui-field__label { grid-row: 1; display: block; padding: 0; margin-block-end: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
/* Muted, not red: a form with six fields to fill in is nothing bad yet. The star stays with the last word of a long label. */
.ui-field__mark { margin-inline-start: var(--ui-space-1); color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
/* The gap is at the end of the name: on a line of its own the word stands at the edge. */
.ui-field__label > :has(+ .ui-field__optional) { margin-inline-end: var(--ui-space-2); }
.ui-field__optional { display: inline-block; margin-inline-start: 0; }
/* What can be pressed is 1.5rem high; what is more than the line comes out of the gap above. */
.ui-field__aside { grid-row: 1; grid-column: 2; align-self: end; margin-block: calc(1lh - 1.5rem) var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); text-align: end; }
.ui-field__aside > :slotted(:is(a, button)) { display: inline-flex; align-items: flex-end; min-height: 1.5rem; text-align: inherit; }
/* The label keeps two fifths of the line: with large letters the link takes a second line and does not lie over it. */
.ui-field:where(:has(> .ui-field__body > :is(.ui-field__aside, .ui-field__room))) { grid-template-columns: minmax(0, 1fr) fit-content(60%); }
.ui-field:has(> .ui-field__body > .ui-field__aside) > .ui-field__label { grid-column: 1; }
@media (pointer: coarse) {
  /* A finger's height for the link; as much of it as fits comes out of the gap above. */
  .ui-field__aside { margin-block-start: calc(-1 * var(--ui-space-4)); }
  .ui-field__aside > :slotted(:is(a, button)) { min-height: var(--ui-touch-min); }
  .ui-field:has(> .ui-field__body > .ui-field__aside) > .ui-field__label { align-self: end; }
}
.ui-field__control { grid-row: 2; display: flex; flex-direction: column; min-width: 0; }
/* Who is led to a control sees its name, too: without this the browser is content with the box, and the bar at the top covers the label. A control that asks for more keeps it. */
:where(.ui-field__label:not(.ui-visually-hidden) ~ .ui-field__body > .ui-field__control) :deep(:is(input, select, textarea)) { scroll-margin-block-start: calc(var(--ui-text-sm) * var(--ui-leading) + var(--ui-space-2)); }

.ui-field__error, .ui-field__advice, .ui-field__note, .ui-field__hint { margin-block-start: var(--ui-space-1); overflow-wrap: anywhere; text-wrap: pretty; }
.ui-field__error, .ui-field__advice { grid-row: 3; }
.ui-field__note { grid-row: 4; }
.ui-field__hint { grid-row: 5; }
/* The hint of a group is about the question, not about the last answer. */
fieldset > .ui-field__hint { grid-row: 1; margin-block: calc(-1 * var(--ui-space-1)) var(--ui-space-1); }
.ui-field:has(> .ui-field__body > .ui-field__room) :is(.ui-field__error, .ui-field__advice, .ui-field__note, .ui-field__hint) { grid-column: 1; }
.ui-field__hint { color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-field__note { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
/* The icon marks the error besides the colour (WCAG 2.2 SC 1.4.1), centred on the first line. */
.ui-field__error, .ui-field__advice { display: flex; gap: var(--ui-space-1); align-items: flex-start; font-size: var(--ui-text-sm); }
.ui-field__error { color: var(--ui-danger); }
/* Quieter than an error: only the icon has the colour, the box keeps its line. */
.ui-field__advice { color: var(--ui-ink-2); }
.ui-field__advice > .ui-field__sign { color: var(--ui-success-ink); }
.ui-field__advice[data-tone="warning"] > .ui-field__sign { color: var(--ui-warning-ink); }
.ui-field__sign { margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
/* It comes out of the control it is about. */
.ui-field__error, .ui-field__advice, .ui-field__note { animation: ui-field-say var(--ui-duration-fast) var(--ui-ease-out) backwards; }
@keyframes ui-field-say { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
.ui-field__room { grid-column: 2; grid-row: 3 / span 3; align-self: start; margin-block-start: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); white-space: nowrap; }
/* How much is too much, then the count at its usual place; under each other where there is no room for both. */
.ui-field__room[data-over] { display: flex; flex-wrap: wrap; justify-content: flex-end; column-gap: var(--ui-space-2); color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
/* The sentence may break: in one piece it would leave the hint beside it a letter to a line. */
.ui-field__room[data-over] > :first-child:not(:last-child) { white-space: normal; text-align: end; }

@media (min-width: 40rem) {
  /* The page may give the labels a width of their own: 5rem for "Every", "On", "At". */
  .ui-field[data-row] { grid-template: auto 1fr / var(--ui-field-label, minmax(0, 2fr)) minmax(0, 3fr); column-gap: var(--ui-space-5); }
  .ui-field[data-row] > .ui-field__body { display: grid; grid-template-columns: minmax(0, 1fr) fit-content(60%); grid-column: 2; grid-row: 1 / -1; align-content: start; column-gap: var(--ui-space-3); }
  /* On one line with what stands in the control. */
  .ui-field[data-row] > .ui-field__label { grid-column: 1; align-self: start; margin-block-end: 0; padding-block-start: calc((var(--ui-control-h) - 1lh) / 2); }
  .ui-field[data-row] > .ui-field__hint { grid-column: 1; grid-row: 2; margin-block: 0; }
  .ui-field[data-row] .ui-field__aside { grid-column: 1 / -1; grid-row: 6; justify-self: start; margin-block: var(--ui-space-1) 0; text-align: start; }
}
/* A wide screen, but a narrow column in it: above each other again. */
@container (max-width: 25rem) {
  .ui-field[data-row] { grid-template: none / minmax(0, 1fr) auto; column-gap: var(--ui-space-3); }
  .ui-field[data-row] > .ui-field__body { display: contents; }
  .ui-field[data-row] > .ui-field__label { grid-column: 1 / -1; margin-block-end: var(--ui-space-1); padding-block-start: 0; }
  .ui-field[data-row]:has(> .ui-field__body > .ui-field__aside) > .ui-field__label { grid-column: 1; }
  .ui-field[data-row] > .ui-field__hint { grid-column: 1 / -1; grid-row: 5; margin-block: var(--ui-space-1) 0; }
  .ui-field[data-row] .ui-field__aside { grid-column: 2; grid-row: 1; justify-self: auto; margin-block: 0 var(--ui-space-1); text-align: end; }
}
</style>
