// What the dock asks of the server: a question in the mode it was asked in, the end of an answer, an answer
// once more. Try again and a starter question go out once, however often they are pressed: accepted is
// not done, so they stay busy until the thread shows what came of them. A refusal is said where it was pressed.
import { computed, shallowRef, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveConnection, MutationTarget, NoParameters } from '@/api/runtime'
import { own } from '../../changed'
import { errorText } from '../../submit'
import { uploading, type ComposerChip, type ComposerMessage } from '../Composer/composer'
import type { AgentMode, ChatMessage } from './dock'

/** `about`: the ids of the chips that go along, only when there are any. */
export interface AgentQuestion { text: string; mode: AgentMode; about?: string[] }

export interface AskingOptions {
  messages: () => readonly ChatMessage[]
  connection: () => LiveConnection
  send: () => MutationTarget<NoParameters, AgentQuestion, unknown>
  cancel: () => MutationTarget<NoParameters, undefined, unknown> | undefined
  retry: () => MutationTarget<{ id: string }, undefined, unknown> | undefined
  /** Begins a new conversation. */
  renew: () => MutationTarget<NoParameters, undefined, unknown> | undefined
  mode: () => AgentMode
  /** What goes along with the next question. */
  about: Ref<readonly ComposerChip[]>
}

export function useAsking({ messages, connection, send, cancel, retry, renew, mode, about }: AskingOptions) {
  const { t } = useI18n()

  /** A question is on its way to the server. */
  let leaves = false
  /** One that waited goes out in the mode it was asked in. */
  async function ask({ text, chips, stamp }: ComposerMessage): Promise<void> {
    leaves = true
    try {
      await connection().call(send(), {}, { text, mode: (stamp as AgentMode | undefined) ?? mode(), ...(chips.length > 0 ? { about: chips.map((chip) => chip.id) } : {}) })
    } finally {
      leaves = false
    }
  }
  const stop = computed(() => {
    const call = cancel()
    return call && (() => connection().call(call, {}, undefined))
  })

  /** The one that was pressed and has not come to anything yet: a message's id, a starter question. */
  const waiting = shallowRef<string>()
  const refused = shallowRef<{ of: string; why: string }>()
  /** What the press changes, as it was then. A push about something else, an earlier write that was done, is no answer to it. */
  let before: { look: () => string; was: string } | undefined
  watch(messages, () => {
    if (!before || before.look() === before.was) return
    before = undefined
    waiting.value = undefined
    refused.value = undefined
  })
  async function once(of: string, look: () => string, call: () => Promise<unknown>): Promise<void> {
    if (waiting.value !== undefined) return
    waiting.value = of
    refused.value = undefined
    before = { look, was: look() }
    try {
      await own(call)
    } catch (failure) {
      if (waiting.value !== of) return // the thread went on without it
      waiting.value = undefined
      refused.value = { of, why: errorText(failure, t) }
    }
  }

  function again(id: string): void {
    const call = retry()
    const look = (): string => {
      const message = messages().find((one) => one.id === id)
      return JSON.stringify([messages().at(-1)?.id, message?.text, message?.error, message?.streaming, message?.createdAt])
    }
    if (call) void once(id, look, () => connection().call(call, { id }, undefined))
  }
  const questions = (): string => String(messages().filter((message) => message.role === 'user').at(-1)?.id)
  /** A sentence that was pressed is on its way, or in the thread any moment: what is typed now waits for its answer. */
  const starts = shallowRef(false)
  watch(waiting, (now) => { if (now === undefined) starts.value = false }, { flush: 'sync' })
  /** What stands in the field goes along with it, as with a question that is typed; a file that is still on its way waits for the next one. */
  function suggest(text: string): void {
    if (leaves) return
    starts.value = waiting.value === undefined
    const chips = about.value.filter((chip) => !chip.error && !uploading([chip]))
    void once(text, questions, async () => {
      await ask({ text, chips })
      if (chips.length > 0) about.value = about.value.filter((chip) => !chips.includes(chip))
    })
  }
  /** Named by the call, which no message's id and no question is. */
  function begin(): void {
    const call = renew()
    if (call) void once(call.name, () => String(messages()[0]?.id), () => connection().call(call, {}, undefined))
  }

  return { ask, stop, again, suggest, begin, starts, waiting, refused }
}
