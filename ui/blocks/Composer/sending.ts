// How a text leaves the Composer (D98): one call at a time, the text stays until the call was
// answered, and a refusal leaves it where it is with the reason under it. While somebody answers, Stop
// stands where Send was, and what is sent meanwhile waits for its turn, as it does without a connection.
// What was written in one conversation never leaves in another, and nothing leaves where nobody can write.
import { computed, onBeforeUnmount, shallowReactive, shallowRef, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from '../../changed'
import { errorText, fieldText, type Translate } from '../../submit'
import { uploading, type ComposerChip, type ComposerMessage, type ComposerSend } from './composer'
import { giveBack, keepDraft, openDraft, readDraft, type Draft } from './draft'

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

/** A message that is on its way. */
interface Flight {
  message: ComposerMessage
  /** The words as they stand in the field or among those that wait. */
  raw: string
  /** Its conversation was left, or the Composer closed: it stands nowhere any more. */
  out: boolean
}

/** Messages one after the other, as they stand in one field. */
const joined = (...texts: readonly string[]): string => texts.filter(Boolean).join('\n\n')
/** What was typed or added since. */
const without = (text: string, raw: string): string => (text === raw ? '' : text.startsWith(raw) ? text.slice(raw.length).trimStart() : text)
const others = (all: readonly ComposerChip[], { chips }: ComposerMessage): readonly ComposerChip[] => all.filter((chip) => !chips.some(({ id }) => id === chip.id))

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
  const flights = shallowReactive(new Map<string, Flight>())
  const failures = shallowReactive(new Map<string, string>())
  /** Stop was taken and the answer has not ended yet. */
  const stops = shallowReactive(new Set<string>())
  const busy = computed(() => flights.has(here()))
  const stopping = computed(() => stops.has(here()))
  const failure = computed({ get: () => failures.get(here()) ?? '', set: (why) => void failures.set(here(), why) })
  /** Sent while an answer was on its way or the connection gone, oldest first. Each goes out as it was sent. */
  const waiting = shallowRef<readonly ComposerMessage[]>([])
  /** Those of them that go out by hand only: the answer they waited for failed, or they were refused. */
  const held = shallowReactive(new Set<ComposerMessage>())
  /** The one that waited and is on its way now. */
  const leaving = shallowRef<ComposerMessage>()
  /** Pressed while a file was still on its way: the words and files of that moment go out when it is there. */
  const later = shallowRef<{ raw: string; ids: readonly string[]; stamp: unknown; by: ComposerSend | undefined }>()
  /** What stands here and is not sent, without the message that is on its way from here: that one is a draft again only when it is refused. */
  function rest(from: string): Draft {
    const flight = flights.get(from)
    const queued = flight !== undefined && waiting.value.includes(flight.message)
    return {
      text: flight && !queued ? without(text.value, flight.raw) : text.value,
      chips: flight && !queued ? others(chips.value, flight.message) : chips.value,
      waiting: waiting.value.filter((message) => message !== flight?.message),
      why: failures.get(from),
    }
  }
  /** The text that was brought back, until it was seen: nobody typed it. */
  let brought: string | undefined
  let close: (() => void) | undefined
  function open(key: string | undefined, before: string | undefined): void {
    close?.()
    close = undefined
    if (before === undefined && key === undefined) return
    const kept = key === undefined ? { text: '', chips: [], waiting: [] } : readDraft(key)
    if (before !== undefined || (text.value === '' && kept.text !== '')) text.value = brought = kept.text
    if (before !== undefined) chips.value = kept.chips
    // They were asked in what was left: the person sends them, or nobody.
    waiting.value = kept.waiting
    held.clear()
    kept.waiting.forEach((message) => held.add(message))
    later.value = undefined
    if (key === undefined) return
    if (kept.why) failures.set(key, kept.why)
    close = openDraft(key, (message, why) => {
      waiting.value = [message, ...waiting.value]
      held.add(message)
      failures.set(key, why)
    })
  }
  watch(place, (now, before) => {
    if (before !== undefined) {
      const flight = flights.get(before)
      keepDraft(before, rest(before))
      if (flight) flight.out = true
      stops.delete(before)
    }
    open(now, before)
  }, { immediate: true, flush: 'sync' })
  // Every word, also one on its way: a reload comes unasked.
  watch([text, waiting], () => {
    const key = place()
    if (key !== undefined) keepDraft(key, { text: text.value, chips: [], waiting: waiting.value })
  })
  const over = computed(() => Math.max(0, text.value.length - (limit() ?? Number.POSITIVE_INFINITY)))
  const goes = computed(() => chips.value.filter((chip) => !chip.error))
  const blank = computed(() => text.value.trim() === '' && (wordy() || goes.value.length === 0))

  /** `clear` takes it from where it stands; answers whether the message was taken. */
  async function go(message: ComposerMessage, raw: string, clear: () => void, by: ComposerSend = send): Promise<boolean> {
    const from = here()
    const flight: Flight = { message, raw, out: false }
    failures.delete(from)
    try {
      const answer = own(() => by(message))
      if (answer instanceof Promise) {
        flights.set(from, flight)
        await answer
      }
      if (!flight.out) clear()
      return true
    } catch (refused) {
      const why = reason(refused, t)
      if (!flight.out) failures.set(from, why)
      else if (from !== '') giveBack(from, message, why)
      return false
    } finally {
      if (flights.get(from) === flight) flights.delete(from)
    }
  }
  function clear(message: ComposerMessage, raw: string): void {
    text.value = without(text.value, raw)
    chips.value = others(chips.value, message)
  }

  /** `by`: another way to send, which is asked at once: it knows no waiting. */
  async function leave(raw: string, files: readonly ComposerChip[], mark: unknown, by: ComposerSend | undefined): Promise<boolean> {
    const message: ComposerMessage = { text: raw.trim(), chips: files, ...(mark === undefined ? {} : { stamp: mark }) }
    if (by === undefined && (answering() || offline())) {
      waiting.value = [...waiting.value, message]
      clear(message, raw)
      return false
    }
    return go(message, raw, () => clear(message, raw), by)
  }

  async function submit(by?: ComposerSend): Promise<boolean> {
    // Pressed already: that message goes out when its files are there, what was typed since is the next one.
    if (busy.value || later.value || closed()) return false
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
    return leave(text.value, goes.value, stamp(), by)
  }

  /** The files the press waited for are there, or one of them was refused: then it waits for the person, who knows nothing of it yet. */
  const theirs = (): readonly ComposerChip[] => chips.value.filter(({ id }) => later.value?.ids.includes(id))
  // One of them was taken away: the press was for the message with it.
  watch(() => chips.value.map(({ id }) => id).join(), () => { if (blank.value || theirs().length < (later.value?.ids.length ?? 0)) later.value = undefined }, { flush: 'sync' })
  // One message at a time: what waited may be on its way in this moment.
  watch(() => later.value !== undefined && !uploading(theirs()) && !busy.value, (there) => {
    const pressed = later.value
    if (!there || !pressed) return
    const files = theirs()
    later.value = undefined
    const lost = files.filter((chip) => chip.error)
    if (lost.length > 0) failure.value = t('ui.composerWithout', { name: new Intl.ListFormat(locale.value).format(lost.map((chip) => chip.label)) })
    else if (!closed()) void leave(pressed.raw, files, pressed.stamp, pressed.by)
  })
  watch(text, (now) => {
    if (now !== brought) failure.value = ''
    brought = undefined
    // More words are the next message; other words take the press back.
    if (later.value && !now.startsWith(later.value.raw)) later.value = undefined
  })

  /** The oldest that may go by itself, or the one that is named. A refusal keeps it, for the person to send again. */
  async function release(message = waiting.value.find((one) => !held.has(one))): Promise<boolean> {
    if (!message || busy.value || closed()) return false
    leaving.value = message
    let isDone = false
    const accepted = await go(message, message.text, () => {
      isDone = true
      waiting.value = waiting.value.filter((one) => one !== message)
    })
    leaving.value = undefined
    if (!accepted) held.add(message)
    // The page went on while it was on its way: it is out, and still stands in what was left.
    return isDone
  }
  /** Back into the field, in front of what stands there. */
  function back(messages: readonly ComposerMessage[]): void {
    const mine = messages.filter((message) => message !== leaving.value)
    waiting.value = waiting.value.filter((message) => !mine.includes(message))
    text.value = joined(...mine.map((message) => message.text), text.value)
    chips.value = [...mine.flatMap((message) => message.chips), ...chips.value]
  }
  /** To be changed: what is being written takes its place meanwhile, and waits for the person. */
  function reopen(message: ComposerMessage): void {
    if (blank.value || uploading(chips.value)) back([message])
    else {
      const draft: ComposerMessage = { text: text.value.trim(), chips: goes.value, stamp: stamp() }
      waiting.value = waiting.value.map((one) => (one === message ? draft : one))
      held.add(draft)
      text.value = message.text
      chips.value = message.chips
    }
    field.value?.focus()
  }
  function discard(message: ComposerMessage): void {
    if (message !== leaving.value) waiting.value = waiting.value.filter((one) => one !== message)
    field.value?.focus()
  }
  // A panel that closes: without a key the page gets the words and the files back.
  onBeforeUnmount(() => {
    close?.()
    const key = place()
    if (key === undefined) return waiting.value.length > 0 ? back(waiting.value) : undefined
    const flight = flights.get(key)
    keepDraft(key, { ...rest(key), chips: [] })
    if (!flight) return
    flight.out = true
    if (flight.message !== leaving.value) clear(flight.message, flight.raw)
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
    // For good: a later answer is none to what they were asked after.
    if (hold()) {
      waiting.value.forEach((message) => held.add(message))
      later.value = undefined
    } else if (!offline()) void release()
  }, { immediate: answering() })
  watch(offline, async (now) => {
    if (now) return
    while (!answering() && !offline() && await release()) if (answered || stop()) return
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

  return { busy, stopping, failure, waiting, held, leaving, later, over, blank, submit, press, halt, release, reopen, discard, takeBack: () => back(waiting.value) }
}
