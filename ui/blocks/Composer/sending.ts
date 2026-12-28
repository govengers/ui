// How a text leaves the Composer (D98): one call at a time, the text stays until the call was
// answered, and a refusal leaves it where it is with the reason under it. While somebody answers, Stop
// stands where Send was, and what is sent meanwhile waits for its turn, as it does without a connection.
// What was written in one conversation never leaves in another, and nothing leaves where nobody can write.
import { computed, onBeforeUnmount, ref, shallowReactive, shallowRef, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from '../../changed'
import { errorText, fieldText, type Translate } from '../../submit'
import { uploading, type ComposerChip, type ComposerMessage, type ComposerSend } from './composer'
import { forgetDraft, useDraft } from './draft'

/** Milliseconds after Stop turned back into Send in which a press on that button sends nothing: the second click of a double click, or a press meant for Stop as the answer ends by itself. */
export const switchGuard = 500

export interface SendingOptions {
  text: Ref<string>
  chips: Ref<readonly ComposerChip[]>
  field: Ref<HTMLTextAreaElement | null>
  form: Ref<HTMLElement | null>
  send: ComposerSend
  /** What holds when Send is pressed, kept with the message. */
  stamp: () => unknown
  /** Files or a record alone are no message. */
  wordy: () => boolean
  /** None: there is nothing to stop. */
  stop: () => (() => unknown) | undefined
  answering: () => boolean
  /** What waits stays until the person sends it: the last answer failed. */
  hold: () => boolean
  /** There is no connection: what is sent waits for it. */
  offline: () => boolean
  /** Nobody can write here now. */
  closed: () => boolean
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

export function useSending({ text, chips, field, form, send, stamp, wordy, stop, answering, hold, offline, closed, limit, place }: SendingOptions) {
  const { t, locale } = useI18n()
  /** The conversation that is open. */
  const here = (): string => place() ?? ''
  // By conversation: another one may be opened before the answer comes, and it is no answer to that one.
  const flights = shallowReactive(new Set<string>())
  const failures = shallowReactive(new Map<string, string>())
  /** Stop was taken and the answer has not ended yet. */
  const stops = shallowReactive(new Set<string>())
  const busy = computed(() => flights.has(here()))
  const stopping = computed(() => stops.has(here()))
  const failure = computed({ get: () => failures.get(here()) ?? '', set: (why) => void failures.set(here(), why) })
  /** Sent while an answer was on its way or the connection gone, oldest first. Each goes out as it was sent. */
  const waiting = shallowRef<readonly ComposerMessage[]>([])
  /** The one that waited and is on its way now. */
  const leaving = shallowRef<ComposerMessage>()
  /** Pressed while a file was still on its way: the words and files of that moment go out when it is there. */
  const later = shallowRef<{ raw: string; ids: readonly string[]; stamp: unknown; by: ComposerSend | undefined }>()
  const words = (): string => waiting.value.map((message) => message.text).filter(Boolean).join('\n\n')
  const brought = useDraft(place, text, words)
  // After the draft was kept: what waited stands in it, and goes nowhere but back to where it was written, with its files.
  const left = new Map<string, readonly ComposerChip[]>()
  const along = (): readonly ComposerChip[] => [...waiting.value.flatMap((message) => message.chips), ...chips.value]
  watch(place, (now = '', before) => {
    if (before === undefined) return
    left.set(before, along())
    waiting.value = []
    chips.value = left.get(now) ?? []
    left.delete(now)
    stops.delete(before)
    later.value = undefined
  }, { flush: 'sync' })
  const over = computed(() => Math.max(0, text.value.length - (limit() ?? Number.POSITIVE_INFINITY)))
  const goes = computed(() => chips.value.filter((chip) => !chip.error))
  const blank = computed(() => text.value.trim() === '' && (wordy() || goes.value.length === 0))

  /** The Composer is closed: nothing of it is seen any more, the draft is what is left. */
  let gone = false
  const without = (all: readonly ComposerChip[], { chips: gone }: ComposerMessage): readonly ComposerChip[] => all.filter((chip) => !gone.some(({ id }) => id === chip.id))

  /** `raw`: the words as they stand in the draft. */
  async function go(message: ComposerMessage, raw: string, by: ComposerSend = send): Promise<boolean> {
    const from = here()
    failures.delete(from)
    try {
      const answer = own(() => by(message))
      if (answer instanceof Promise) {
        flights.add(from)
        await answer
      }
      if (here() === from && !gone) return true
      forgetDraft(from, raw)
      left.set(from, without(left.get(from) ?? [], message))
      return false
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
    chips.value = without(chips.value, message)
  }

  /** `by`: another way to send, which is asked at once: it knows no waiting. */
  async function leave(raw: string, files: readonly ComposerChip[], mark: unknown, by: ComposerSend | undefined): Promise<boolean> {
    const message: ComposerMessage = { text: raw.trim(), chips: files, ...(mark === undefined ? {} : { stamp: mark }) }
    if (by === undefined && (answering() || offline())) {
      waiting.value = [...waiting.value, message]
      clear(message, raw)
      return false
    }
    const accepted = await go(message, raw, by)
    if (accepted) clear(message, raw)
    return accepted
  }

  async function submit(by?: ComposerSend): Promise<boolean> {
    if (busy.value || closed()) return false
    if (blank.value) {
      field.value?.focus()
      return false
    }
    if (over.value > 0) {
      failure.value = t('ui.composerTooLong', { n: over.value }, over.value)
      return false
    }
    // A file that was refused before the press stays behind: the person saw it.
    if (uploading(goes.value)) {
      later.value = { raw: text.value, ids: goes.value.map(({ id }) => id), stamp: stamp(), by }
      return false
    }
    later.value = undefined
    return leave(text.value, goes.value, stamp(), by)
  }

  /** The files the press waited for are there, or one of them was refused: then it waits for the person, who knows nothing of it yet. */
  const theirs = (): readonly ComposerChip[] => chips.value.filter(({ id }) => later.value?.ids.includes(id))
  watch(() => later.value !== undefined && !uploading(theirs()), (there) => {
    const pressed = later.value
    if (!there || !pressed) return
    const files = theirs()
    later.value = undefined
    const lost = files.filter((chip) => chip.error)
    if (lost.length > 0) failure.value = t('ui.composerWithout', { name: new Intl.ListFormat(locale.value).format(lost.map((chip) => chip.label)) })
    else if (!closed()) void leave(pressed.raw, files, pressed.stamp, pressed.by)
  })
  watch(chips, () => { if (blank.value) later.value = undefined })
  watch(text, (now) => {
    if (now !== brought()) failure.value = ''
    // More words are the next message; other words take the press back.
    if (later.value && !now.startsWith(later.value.raw)) later.value = undefined
  })

  /** The oldest that waits goes out. A refusal keeps it. */
  async function release(): Promise<boolean> {
    const message = waiting.value[0]
    if (!message || busy.value || closed()) return false
    leaving.value = message
    const accepted = await go(message, message.text)
    leaving.value = undefined
    if (accepted) waiting.value = waiting.value.filter((one) => one !== message)
    return accepted
  }
  /** Back into the field, in front of what stands there. */
  function back(messages: readonly ComposerMessage[]): void {
    const mine = messages.filter((message) => message !== leaving.value)
    waiting.value = waiting.value.filter((message) => !mine.includes(message))
    text.value = [...mine.map((message) => message.text), text.value].filter(Boolean).join('\n\n')
    chips.value = [...mine.flatMap((message) => message.chips), ...chips.value]
  }
  function reopen(message: ComposerMessage): void {
    back([message])
    field.value?.focus()
  }
  function discard(message: ComposerMessage): void {
    if (message !== leaving.value) waiting.value = waiting.value.filter((one) => one !== message)
    field.value?.focus()
  }
  // A panel that closes: the draft has the words, the page gets the files back.
  onBeforeUnmount(() => {
    gone = true
    if (waiting.value.length > 0) back(waiting.value)
  })

  let endedAt = Number.NEGATIVE_INFINITY
  let pressed = false
  /** Somebody answers here: the next one goes out after the answer to this one, not behind it. */
  let answered = false
  // Runs before Stop turns into Send in the page: a focus on the button, or lost since the press, goes to the text.
  watch(answering, (now) => {
    answered ||= now
    if (now) return
    endedAt = performance.now()
    stops.delete(here())
    const active = document.activeElement
    const onButton = active instanceof HTMLButtonElement && active.dataset['composerSend'] !== undefined && form.value?.contains(active) === true
    if ((onButton && blank.value) || (pressed && (active === null || active === document.body))) field.value?.focus()
    pressed = false
    if (!hold() && !offline()) void release()
  }, { immediate: answering() })
  watch(offline, async (now) => {
    if (now) return
    while (!hold() && !answering() && !offline() && await release()) if (answered || stop()) return
  })

  async function halt(): Promise<void> {
    const call = stop()
    const from = here()
    if (!call || stops.has(from)) return
    pressed = true
    stops.add(from)
    failures.delete(from)
    try {
      await call()
      if (here() !== from || !answering()) stops.delete(from) // the end may have come first
    } catch (refused) {
      stops.delete(from)
      failures.set(from, reason(refused, t))
    }
  }

  /** A press on Send; one that was meant for Stop does nothing. */
  function press(): void {
    if (performance.now() - endedAt >= switchGuard) void submit()
  }

  return { busy, stopping, failure, waiting, leaving, later, over, blank, submit, press, halt, release, reopen, discard, takeBack: () => back(waiting.value) }
}
