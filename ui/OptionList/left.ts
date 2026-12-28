// What a field says about a text that was typed and left and is not its value: that nothing was chosen
// for it, why the server did not find or make it, or that its answer is still on its way. Said as the
// validity of the native input, so that the Field shows it and a form with it is not sent.
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRefusal, useReset } from '../Field/field'
import { errorText } from '../submit'
import type { OptionListState, OptionValue } from './options'

/**
 * `more`: another text that is no value yet, though the field is in use. Answers what the box has to
 * hear when it is left (`change`, `focusout`): a fast answer must not flicker in the Field as an error,
 * so the Field hears nothing before it is there. Who sends the form meanwhile is told at once.
 * `forget`: the changes of the form were discarded, and with them all that is not a value yet.
 */
export function useLeftText(input: Readonly<Ref<HTMLInputElement | null>>, list: OptionListState, shown: () => string, more: () => string | undefined = () => undefined, forget: () => void = () => undefined): { onItsWay: Readonly<Ref<string | undefined>>; hush: (event: Event) => void } {
  const { t } = useI18n()
  const { left, text, waiting, offers, open, typed } = list
  const onItsWay = computed(() => (waiting.value ? text.value! : more()))
  const sentence = computed(() => {
    if (onItsWay.value !== undefined) return t('ui.typedComing', { text: onItsWay.value })
    if (left.value?.why) return errorText(left.value.why, t)
    // Also while it is typed: whoever sends the form with a key sends the old value. The Field says it when the field is left.
    const unnamed = left.value?.text ?? typed.value
    return unnamed === undefined ? undefined : t(offers.value ? 'ui.typedNew' : 'ui.typedLeft', { text: unnamed })
  })
  // A text that was left stays said; one that is typed or on its way is not wrong yet.
  useRefusal(() => input.value, () => sentence.value, () => left.value === null)
  // It has become a value or not: now the field is left.
  watch(onItsWay, (now) => {
    if (now === undefined && document.activeElement !== input.value) void nextTick(() => input.value?.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
  })
  // The changes of the form were discarded: the value may be the same as before, the text is not.
  const drop = (event: Event): void => {
    if (event.target !== input.value?.form) return
    if (left.value || waiting.value || open.value) list.close()
    forget()
  }
  useReset(() => input.value?.form, () => { if (input.value) input.value.value = shown() })
  onMounted(() => document.addEventListener('reset', drop))
  onBeforeUnmount(() => document.removeEventListener('reset', drop))
  return { onItsWay, hush: (event) => void (onItsWay.value === undefined || event.stopPropagation()) }
}

/**
 * What the text of a field is after a key, or after what the list made of it: a comma it has taken as the end
 * of a word is no letter. Spaces alone are nothing typed, and `required` must not take them for a value.
 */
export function typeInto(list: OptionListState, event: Event): void {
  const field = event.target as HTMLInputElement
  if (field.value.trim() === '') field.value = ''
  list.type(field.value)
  const now = list.text.value ?? ''
  if (field.value !== now) field.value = now
}

/** Escape in the foot of an open list: back into the text, and the list is closed. */
export function fromFooter(list: OptionListState, input: HTMLInputElement | null, event: KeyboardEvent): void {
  if (!list.open.value || event.defaultPrevented || !(event.target as Element).closest('.ui-option-list__footer')) return
  event.preventDefault()
  event.stopPropagation()
  input?.focus()
  list.close()
}

/**
 * Whether a new value came from the page and not from this field: another record is shown now, and what
 * the field still waits for belongs to the one before. Call `mine` with what the field is about to emit.
 * `latest` is what the field has told in this moment and the page has not handed back yet: two answers at
 * once both count.
 */
export function useOtherValue(values: () => readonly OptionValue[], other: () => void): { mine: (values: readonly OptionValue[]) => void; latest: () => readonly OptionValue[] } {
  /** In any order: a page may sort them. */
  const key = (list: readonly OptionValue[]): string => JSON.stringify([...list].map((value) => `${typeof value} ${value}`).sort())
  /** Told and not yet seen again: a page may need a moment to take one, and a second one goes out meanwhile. */
  let told: string[] = []
  const now = shallowRef<readonly OptionValue[]>()
  watch(() => key(values()), (seen) => {
    const at = told.indexOf(seen)
    if (at < 0) other()
    told = told.slice(at + 1)
  })
  return {
    mine(list) {
      told.push(key(list))
      now.value = list
      // By then the page has handed it back, or it keeps its own.
      void nextTick(() => { if (now.value === list) now.value = undefined })
    },
    latest: () => now.value ?? values(),
  }
}
