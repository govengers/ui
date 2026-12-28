// What a field says about a text that was typed and left and is not its value: that nothing was chosen
// for it, why the server did not find or make it, or that its answer is still on its way. Said as the
// validity of the native input, so that the Field shows it and a form with it is not sent.
import { computed, nextTick, onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRefusal } from '../Field/field'
import { errorText } from '../submit'
import type { OptionListState } from './options'

/**
 * `more`: another text that is no value yet, though the field is in use. Answers what the box has to
 * hear when it is left (`change`, `focusout`): a fast answer must not flicker in the Field as an error,
 * so the Field hears nothing before it is there. Who sends the form meanwhile is told at once.
 */
export function useLeftText(input: Readonly<Ref<HTMLInputElement | null>>, list: OptionListState, more: () => string | undefined = () => undefined): { onItsWay: Readonly<Ref<string | undefined>>; hush: (event: Event) => void } {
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
  const drop = (event: Event): void => { if (event.target === input.value?.form && (left.value || waiting.value)) list.close() }
  onMounted(() => document.addEventListener('reset', drop))
  onBeforeUnmount(() => document.removeEventListener('reset', drop))
  return { onItsWay, hush: (event) => void (onItsWay.value === undefined || event.stopPropagation()) }
}
