// The dock's composer (D98): one call at a time. With a cancel call Stop replaces Send while the
// agent answers; a press as the answer ends sends nothing, and focus does not drop to the page.
import { computed, ref, useTemplateRef, watch } from 'vue'
import type { LiveConnection, MutationTarget, NoParameters } from '@/api/runtime'
import { answering, switchGuard, type AgentMode, type ChatMessage } from './dock'

export interface ComposerOptions {
  messages: () => readonly ChatMessage[]
  connection: () => LiveConnection
  send: () => MutationTarget<NoParameters, { text: string; mode: AgentMode }, unknown>
  cancel: () => MutationTarget<NoParameters, undefined, unknown> | undefined
  retry: () => MutationTarget<{ id: string }, undefined, unknown> | undefined
  mode: () => AgentMode
  /** Runs as a message goes out: the log goes to its bottom. */
  sending: () => void
  /** Runs after an accepted retry whose button had the focus: the button goes with the error. */
  retried: () => void
}

export function useComposer(options: ComposerOptions) {
  const form = useTemplateRef<HTMLFormElement>('form')
  const field = useTemplateRef<{ focus(): void }>('field')
  const draft = ref('')
  const pending = ref(false)
  /** The cancel was accepted and the answer has not ended yet: Stop stays busy, a second press sends nothing. */
  const stopping = ref(false)
  const failure = ref('')
  const stoppable = computed(() => options.cancel() !== undefined && answering(options.messages()))
  let pressed = false
  let endedAt = Number.NEGATIVE_INFINITY

  // The answer ended. Runs before the DOM turns Stop into Send, which a blank draft disables: focus on
  // the button, or lost since Stop was pressed, goes to the composer instead of the page.
  watch(stoppable, answers => {
    if (answers) return
    endedAt = performance.now()
    stopping.value = false
    const active = document.activeElement
    const onButton = active instanceof HTMLButtonElement && form.value?.contains(active) === true
    if ((onButton && draft.value.trim() === '') || (pressed && (active === null || active === document.body))) field.value?.focus()
    pressed = false
  })

  /** Runs a send or a cancel; a refusal shows in the failure line, `fields.text` first. */
  async function run(call: () => Promise<unknown>): Promise<boolean> {
    pending.value = true
    failure.value = ''
    try {
      await call()
      return true
    } catch (error) {
      const fields = (error as { fields?: Record<string, string> }).fields
      failure.value = fields?.['text'] ?? (error instanceof Error ? error.message : String(error))
      return false
    } finally {
      pending.value = false
    }
  }

  /** Sends one message; says whether it went out. */
  async function ask(message: string): Promise<boolean> {
    const text = message.trim()
    if (text === '' || pending.value || stoppable.value) return false
    options.sending()
    return run(() => options.connection().call(options.send(), {}, { text, mode: options.mode() }))
  }

  async function submit() {
    const text = draft.value
    if (await ask(text) && draft.value === text) draft.value = '' // what was typed since stays
  }

  /** The starter question on its way: busy until the thread has it, or a second press would send it again. */
  const asked = ref<string>()
  watch(() => options.messages().length, () => { asked.value = undefined })

  /** A starter question: keeps the draft, and the focus goes to the composer, since the pressed button goes with the empty thread. */
  async function suggest(text: string) {
    if (asked.value !== undefined) return
    asked.value = text
    const accepted = ask(text)
    field.value?.focus()
    if (!(await accepted)) asked.value = undefined
  }

  async function cancelAnswer() {
    const cancel = options.cancel()
    if (!cancel || pending.value || stopping.value) return
    const accepted = await run(() => options.connection().call(cancel, {}, undefined))
    stopping.value = accepted && stoppable.value // the ending push may have come first
  }

  /** Runs a failed answer again; the server's push clears the error. */
  async function retryAnswer(id: string) {
    const retry = options.retry()
    if (!retry || pending.value) return
    const origin = document.activeElement
    const accepted = await run(() => options.connection().call(retry, { id }, undefined))
    const active = document.activeElement
    if (accepted && (active === origin || active === null || active === document.body)) options.retried()
  }

  /** The button: Stop while the agent answers, else Send, which a press within switchGuard of the end does not submit. */
  function onAction(event: MouseEvent) {
    if (stoppable.value) {
      pressed = true
      void cancelAnswer()
    } else if (performance.now() - endedAt < switchGuard) event.preventDefault()
  }

  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
    event.preventDefault()
    void submit()
  }

  return { draft, pending, stopping, failure, stoppable, asked, submit, suggest, retryAnswer, onAction, onKey }
}
