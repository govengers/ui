// How a text leaves the Composer (D98): one call at a time, the text stays until the call was
// answered, and a refusal leaves it where it is with the reason under it. While somebody answers, Stop
// stands where Send was, and what is sent meanwhile waits for its turn, as it does without a connection.
// What was written in one conversation never leaves in another.
import { computed, ref, shallowReactive, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from '../../changed'
import { errorText, fieldText, type Translate } from '../../submit'
import { uploading, type ComposerChip, type ComposerMessage } from './composer'
import { forgetDraft, useDraft } from './draft'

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
  /** There is no connection: what is sent waits for it. */
  offline: () => boolean
  /** The most characters a message may have. */
  limit: () => number | undefined
  /** The conversation the text is written in: the key of its draft. */
  place: () => string | undefined
}

/** Why it was not sent: what the server says about the text, else what happened. */
function reason(failure: unknown, t: Translate): string {
  const fields = (failure as { fields?: Record<string, unknown> } | null)?.fields
  const text = fields?.['text'] ?? Object.values(fields ?? {})[0]
  return typeof text === 'string' ? fieldText(text, t) : errorText(failure, t)
}

export function useSending({ text, chips, field, form, send, stop, answering, hold, offline, limit, place }: SendingOptions) {
  const { t, locale } = useI18n()
  /** The conversation that is open. */
  const here = (): string => place() ?? ''
  // By conversation: another one may be opened before the answer comes, and it is no answer to that one.
  const flights = shallowReactive(new Set<string>())
  const failures = shallowReactive(new Map<string, string>())
  const busy = computed(() => flights.has(here()))
  const failure = computed({ get: () => failures.get(here()) ?? '', set: (why) => void failures.set(here(), why) })
  /** Stop was taken and the answer has not ended yet. */
  const stopping = ref(false)
  /** Sent while an answer was on its way. */
  const waiting = ref<ComposerMessage>()
  /** Pressed while a file was still on its way: goes out when that is there. */
  const later = ref(false)
  const brought = useDraft(place, text, () => waiting.value?.text)
  // After the draft was kept: what waited stands in it, and goes nowhere but back to where it was written.
  const left = new Map<string, readonly ComposerChip[]>()
  watch(place, (now = '', before) => {
    if (before !== undefined && waiting.value) left.set(before, waiting.value.chips)
    if (before !== undefined) waiting.value = undefined
    chips.value = [...left.get(now) ?? [], ...chips.value]
    left.delete(now)
    stopping.value = later.value = false
  }, { flush: 'sync' })
  const over = computed(() => Math.max(0, text.value.length - (limit() ?? Number.POSITIVE_INFINITY)))
  const goes = computed(() => chips.value.filter((chip) => !chip.error))
  const blank = computed(() => text.value.trim() === '' && goes.value.length === 0)

  /** `raw`: the words as they stand in the draft. */
  async function go(message: ComposerMessage, raw: string): Promise<boolean> {
    const from = here()
    failures.delete(from)
    try {
      const answer = own(() => send(message))
      if (answer instanceof Promise) {
        flights.add(from)
        await answer
      }
      forgetDraft(from, raw)
      return here() === from
    } catch (refused) {
      failures.set(from, reason(refused, t))
      return false
    } finally {
      flights.delete(from)
    }
  }

  function clear(message: ComposerMessage, raw: string): void {
    // What was typed or added since stays.
    text.value = text.value === raw ? '' : text.value.startsWith(raw) ? text.value.slice(raw.length).trimStart() : text.value
    chips.value = chips.value.filter((chip) => !message.chips.includes(chip))
  }

  /** The files that were refused when Send was pressed: the person saw them and leaves them behind. */
  let seen: readonly string[] = []

  /** `held`: not pressed now, but while a file was still on its way. */
  async function submit(held = false): Promise<boolean> {
    if (busy.value) return false
    const broken = chips.value.filter((chip) => chip.error)
    if (!held) seen = broken.map((chip) => chip.id)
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
    const lost = broken.filter((chip) => !seen.includes(chip.id))
    if (lost.length > 0) {
      failure.value = t('ui.composerWithout', { name: new Intl.ListFormat(locale.value).format(lost.map((chip) => chip.label)) })
      return false
    }
    const raw = text.value
    const message: ComposerMessage = { text: raw.trim(), chips: goes.value }
    if (answering() || offline()) {
      waiting.value = waiting.value ? { text: [waiting.value.text, message.text].filter(Boolean).join('\n\n'), chips: [...waiting.value.chips, ...message.chips] } : message
      clear(message, raw)
      return false
    }
    const accepted = await go(message, raw)
    if (accepted) clear(message, raw)
    return accepted
  }

  watch(() => uploading(chips.value), (running) => {
    if (!running && later.value) void submit(true)
  })
  watch(chips, () => { if (blank.value) later.value = false })
  watch(text, (now) => { if (now !== brought()) failure.value = '' })

  /** What waits goes out. A refusal keeps it. */
  async function release(): Promise<void> {
    const message = waiting.value
    if (message && !busy.value && await go(message, message.text) && waiting.value === message) waiting.value = undefined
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
    if (waiting.value && !hold() && !offline()) void release()
  })
  watch(offline, (now) => {
    if (!now && waiting.value && !hold() && !answering()) void release()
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
