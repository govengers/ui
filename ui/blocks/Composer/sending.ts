// How a text leaves the Composer (D98): one call at a time, the text stays until the call was
// answered, and a refusal leaves it where it is with the reason under it. While somebody answers, Stop
// stands where Send was, and what is sent meanwhile waits for its turn.
import { computed, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from '../../changed'
import { errorText, fieldText, type Translate } from '../../submit'
import { uploading, type ComposerChip, type ComposerMessage } from './composer'

/** Milliseconds after Stop turned back into Send in which a press on that button sends nothing: the second click of a double click, or a press meant for Stop as the answer ends by itself. */
export const switchGuard = 500

export interface SendingOptions {
  text: Ref<string>
  chips: Ref<readonly ComposerChip[]>
  field: Ref<HTMLTextAreaElement | null>
  form: Ref<HTMLElement | null>
  send: (message: ComposerMessage) => unknown
  /** None: there is nothing to stop. */
  stop: () => (() => unknown) | undefined
  answering: () => boolean
  /** What waits stays until the person sends it: the last answer failed. */
  hold: () => boolean
  /** The most characters a message may have. */
  limit: () => number | undefined
}

/** Why it was not sent: what the server says about the text, else what happened. */
function reason(failure: unknown, t: Translate): string {
  const fields = (failure as { fields?: Record<string, unknown> } | null)?.fields
  const text = fields?.['text'] ?? Object.values(fields ?? {})[0]
  return typeof text === 'string' ? fieldText(text, t) : errorText(failure, t)
}

export function useSending({ text, chips, field, form, send, stop, answering, hold, limit }: SendingOptions) {
  const { t } = useI18n()
  const busy = ref(false)
  /** Stop was taken and the answer has not ended yet. */
  const stopping = ref(false)
  const failure = ref('')
  /** Sent while an answer was on its way. */
  const waiting = ref<ComposerMessage>()
  /** Pressed while a file was still on its way: goes out when that is there. */
  const later = ref(false)
  const over = computed(() => Math.max(0, text.value.length - (limit() ?? Number.POSITIVE_INFINITY)))
  const blank = computed(() => text.value.trim() === '' && chips.value.length === 0)

  async function go(message: ComposerMessage): Promise<boolean> {
    failure.value = ''
    try {
      const answer = own(() => send(message))
      if (answer instanceof Promise) {
        busy.value = true
        await answer
      }
      return true
    } catch (refused) {
      failure.value = reason(refused, t)
      return false
    } finally {
      busy.value = false
    }
  }

  function clear(message: ComposerMessage, raw: string): void {
    // What was typed or added since stays.
    text.value = text.value === raw ? '' : text.value.startsWith(raw) ? text.value.slice(raw.length).trimStart() : text.value
    chips.value = chips.value.filter((chip) => !message.chips.includes(chip))
  }

  async function submit(): Promise<boolean> {
    if (busy.value) return false
    if (blank.value) {
      field.value?.focus()
      return false
    }
    if (over.value > 0) {
      failure.value = t('ui.composerTooLong', { n: over.value }, over.value)
      return false
    }
    if (uploading(chips.value)) {
      later.value = true
      return false
    }
    later.value = false
    const raw = text.value
    const message: ComposerMessage = { text: raw.trim(), chips: chips.value.filter((chip) => !chip.error) }
    if (answering()) {
      waiting.value = waiting.value ? { text: [waiting.value.text, message.text].filter(Boolean).join('\n\n'), chips: [...waiting.value.chips, ...message.chips] } : message
      clear(message, raw)
      return false
    }
    const accepted = await go(message)
    if (accepted) clear(message, raw)
    return accepted
  }

  watch(() => uploading(chips.value), (running) => {
    if (!running && later.value) void submit()
  })
  watch(chips, () => { if (blank.value) later.value = false })
  watch(text, () => { failure.value = '' })

  /** What waits goes out. A refusal keeps it. */
  async function release(): Promise<void> {
    const message = waiting.value
    if (message && !busy.value && await go(message)) waiting.value = undefined
  }
  /** Back into the field, in front of what stands there. */
  function reopen(): void {
    const message = waiting.value
    if (!message) return
    waiting.value = undefined
    text.value = [message.text, text.value].filter(Boolean).join('\n\n')
    chips.value = [...message.chips, ...chips.value]
    field.value?.focus()
  }

  let endedAt = Number.NEGATIVE_INFINITY
  let pressed = false
  // Runs before Stop turns into Send in the page: a focus on the button, or lost since the press, goes to the text.
  watch(answering, (now) => {
    if (now) return
    endedAt = performance.now()
    stopping.value = false
    const active = document.activeElement
    const onButton = active instanceof HTMLButtonElement && active.dataset['composerSend'] !== undefined && form.value?.contains(active) === true
    if ((onButton && blank.value) || (pressed && (active === null || active === document.body))) field.value?.focus()
    pressed = false
    if (waiting.value && !hold()) void release()
  })

  async function halt(): Promise<void> {
    const call = stop()
    if (!call || stopping.value) return
    pressed = true
    stopping.value = true
    failure.value = ''
    try {
      await call()
      stopping.value = answering() // the end may have come first
    } catch (refused) {
      stopping.value = false
      failure.value = reason(refused, t)
    }
  }

  /** A press on Send; one that was meant for Stop does nothing. */
  function press(): void {
    if (performance.now() - endedAt >= switchGuard) void submit()
  }

  return { busy, stopping, failure, waiting, later, over, blank, submit, press, halt, release, reopen }
}
