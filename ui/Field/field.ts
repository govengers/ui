// The contract between Field and the control inside it (D44), and the box every control has in common
// (field.css). Field gives the id, the texts that describe the control and whether it is wrong; the
// control takes them with useControl(), one line, whether it stands in a Field or alone.
import { computed, getCurrentInstance, inject, onMounted, onScopeDispose, onUpdated, useAttrs, watch, watchEffect, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import './field.css'
import type { Control } from './validity'

/** How much of what a control may hold is used: the Field shows "264 of 280". */
export interface Room { used: number; limit: number }

export interface FieldContext {
  id: string
  /** The words on the label, for a part of the control that needs a name: "Clear Country". */
  label: Readonly<Ref<string>>
  /** A fieldset around several controls: each has a label of its own, and none takes `id`. */
  group: Readonly<Ref<boolean | undefined>>
  describedBy: Readonly<Ref<string | undefined>>
  invalid: Readonly<Ref<boolean>>
  /** In a group with several controls: the one it is about, where the browser found it. */
  wrong?: Readonly<Ref<Control | undefined>> | undefined
  required: Readonly<Ref<boolean | undefined>>
  /** Set by the control: the Field shows it at the end of the line under it. */
  room: Ref<Room | undefined>
  /** Set by the control: what it did to the value on its own, "Rounded up to packs of 12." */
  note: Ref<string>
  /** Called by the control when its value became wrong, or right again, while nobody was in it: another field moved its limit. */
  judge: (control: Control) => void
}

export const fieldKey: InjectionKey<FieldContext> = Symbol('ui field')

let counter = 0
export function fieldId(): string {
  counter += 1
  return `ui-field-${counter}`
}

/** The surrounding Field, or nothing when the control stands alone. */
export function useField(): FieldContext | null {
  return inject(fieldKey, null)
}

export interface ControlParts {
  field: FieldContext | null
  /** For the native element, `v-bind="native"`: id, required, aria-invalid, aria-describedby and every attribute of the caller. */
  native: ComputedRef<Record<string, unknown>>
  /** For the element with the border, `v-bind="box"`: the caller's class and style, `data-invalid`. */
  box: ComputedRef<Record<string, unknown>>
  /** The name of the field for a sentence: its label, or `aria-label` without a Field; else empty. */
  name: ComputedRef<string>
}

/**
 * What a control takes from the Field around it and from its caller, for a component with
 * `inheritAttrs: false`. `describedBy`: ids of its own texts, the unit after a number.
 */
export function useControl(describedBy: () => (string | undefined)[] = () => []): ControlParts {
  const attrs = useAttrs()
  const field = useField()
  const instance = getCurrentInstance()
  /** Of several in a group only the one that is wrong. */
  const refused = computed(() => {
    const wrong = field?.wrong?.value
    return (field?.invalid.value && (!wrong || (instance?.vnode.el as Node | null)?.contains(wrong))) || flag('aria-invalid') || undefined
  })
  /** `required` in a template arrives as an empty string. */
  const flag = (name: string): boolean => attrs[name] !== undefined && attrs[name] !== null && attrs[name] !== false && attrs[name] !== 'false'
  return {
    field,
    native: computed(() => {
      const { class: _class, style: _style, ...rest } = attrs
      return {
        ...rest,
        id: field && !field.group.value ? field.id : attrs['id'],
        required: field?.required.value || flag('required') || undefined,
        'aria-invalid': refused.value,
        'aria-describedby': [...describedBy(), attrs['aria-describedby'] as string | undefined, field?.describedBy.value].filter(Boolean).join(' ') || undefined,
      }
    }),
    box: computed(() => ({ class: attrs['class'], style: attrs['style'], 'data-invalid': refused.value })),
    name: computed(() => field?.label.value ?? (attrs['aria-label'] as string | undefined) ?? ''),
  }
}

type TextControl = HTMLInputElement | HTMLTextAreaElement

/** Why a control is refused, by who says so. The browser keeps one sentence only: without this a length that is right again would take back what the page has against the same value. */
const reasons = new WeakMap<TextControl, Map<symbol, string>>()
function refuse(control: TextControl | null | undefined, who: symbol, reason: string | undefined): void {
  if (!control) return
  const all = reasons.get(control) ?? new Map<symbol, string>()
  // Nothing new: a sentence that somebody set without us stays.
  if (all.get(who) === (reason || undefined)) return
  if (reason) all.set(who, reason)
  else all.delete(who)
  reasons.set(control, all)
  control.setCustomValidity(all.values().next().value ?? '')
}

/** Controls whose reason is about a text that is still being typed. */
const unsaid = new WeakSet<Element>()
export const saidLater = (control: Element): boolean => unsaid.has(control)

/**
 * Keeps the browser's own check up to date with a rule only the control or its page knows: the Field says `reason` like any other.
 * While `later` holds, it does so only to who leaves the control or sends the form, and not with every letter.
 */
export function useRefusal(element: () => TextControl | null | undefined, reason: () => string | undefined, later?: () => boolean): void {
  const who = Symbol('rule')
  const tell = (): void => {
    const control = element()
    if (control && later) unsaid[later() ? 'add' : 'delete'](control)
    refuse(control, who, reason())
  }
  onMounted(tell)
  // At once, not with the next drawing: whoever hears of the keystroke asks the control right away. And for a
  // control that comes later, in a form that opens.
  watch([element, reason, () => later?.()], tell, { flush: 'sync' })
}

/**
 * A form was reset: the browser puts its fields back to what the markup said when they were made, which
 * is not the value of the page. `run` draws that again, after the browser and whoever listens are done.
 */
export function useReset(form: () => HTMLFormElement | null | undefined, run: () => void): void {
  const onReset = (event: Event): void => {
    // Not a microtask: after a press on a reset Button those run before the browser's own part.
    if (event.target === form()) setTimeout(run)
  }
  onMounted(() => document.addEventListener('reset', onReset))
  onScopeDispose(() => document.removeEventListener('reset', onReset))
}

/** Characters as the database and the server count them (`varchar(n)`, runes): an emoji is one, not two as in JavaScript. */
export function lengthOf(text: string): number {
  return [...text].length
}

/**
 * What the browser does not check about a text. A length somebody can see and go over: nothing is cut
 * off, the Field counts, and a text that is too long is refused with how much has to go. And three spaces
 * are nothing where something is needed (in a password they are three characters). Call what it returns in
 * the input handler, so that the control is right before anybody hears of the event. `spaces`: they count, as
 * in a password, also while it is shown and its control is one for text.
 */
export function useTextRules(element: Readonly<Ref<TextControl | null>>, limit: () => number | undefined, spaces = (): boolean => false): () => void {
  const { t } = useI18n()
  const field = useField()
  const who = Symbol('text')
  let limited = false
  function check(): void {
    const max = limit()
    const control = element.value
    if (!control) return
    const { value, required } = control
    const blank = required && value !== '' && value.trim() === '' && !spaces()
    const used = blank ? 0 : lengthOf(value)
    const over = max === undefined ? 0 : used - max
    refuse(control, who, over > 0 ? t('ui.fieldOver', { n: over }, over) : blank ? t('ui.fieldMissing') : undefined)
    if (!field || (max === undefined && !limited)) return
    limited = max !== undefined
    const { room } = field
    if (max === undefined) room.value = undefined
    // Only what is new: the Field draws again for it, and with it this control.
    else if (room.value?.used !== used || room.value.limit !== max) room.value = { used, limit: max }
  }
  watchEffect(check, { flush: 'post' })
  // The value came from the page, not from the keyboard.
  onUpdated(check)
  onScopeDispose(() => {
    if (field && limited) field.room.value = undefined
  })
  return check
}
