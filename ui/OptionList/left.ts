// What a field says about a text that was typed and left and is not its value: that nothing was chosen
// for it, why the server did not find or make it, or that its answer is still on its way. Said as the
// validity of the native input, so that the Field shows it and a form with it is not sent.
import { computed, nextTick, onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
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
  const { left, text, waiting, offers } = list
  const onItsWay = computed(() => (waiting.value ? text.value! : more()))
  const sentence = computed(() => {
    if (onItsWay.value !== undefined) return t('ui.typedComing', { text: onItsWay.value })
    if (!left.value) return undefined
    return left.value.why ? errorText(left.value.why, t) : t(offers.value ? 'ui.typedNew' : 'ui.typedLeft', { text: left.value.text })
  })
  useRefusal(() => input.value, () => sentence.value)
  // It has become a value or not: now the field is left.
  watch(onItsWay, (now) => {
    if (now === undefined && document.activeElement !== input.value) void nextTick(() => input.value?.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
  })
  // The changes of the form were discarded: the value may be the same as before, the text is not.
  const drop = (event: Event): void => {
    if (event.target !== input.value?.form) return
    if (left.value || waiting.value) list.close()
    forget()
  }
  useReset(() => input.value?.form, () => { if (input.value) input.value.value = shown() })
  onMounted(() => document.addEventListener('reset', drop))
  onBeforeUnmount(() => document.removeEventListener('reset', drop))
  return { onItsWay, hush: (event) => void (onItsWay.value === undefined || event.stopPropagation()) }
}

/**
 * Whether a new value came from the page and not from this field: another record is shown now, and what
 * the field still waits for belongs to the one before. Call `mine` with what the field is about to emit.
 */
export function useOtherValue(values: () => readonly OptionValue[], other: () => void): { mine: (values: readonly OptionValue[]) => void } {
  /** In any order: a page may sort them. */
  const key = (list: readonly OptionValue[]): string => JSON.stringify([...list].map((value) => `${typeof value} ${value}`).sort())
  /** Told and not yet seen again: a page may need a moment to take one, and a second one goes out meanwhile. */
  let told: string[] = []
  watch(() => key(values()), (now) => {
    const at = told.indexOf(now)
    if (at < 0) other()
    told = told.slice(at + 1)
  })
  return { mine: (list) => void told.push(key(list)) }
}
