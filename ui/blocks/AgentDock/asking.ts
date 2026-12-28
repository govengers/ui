// What the dock asks of the server: a question in the mode that is set, the end of an answer, an answer
// once more. Try again and a starter question go out once, however often they are pressed: accepted is
// not done, so they stay busy until the thread has something new. A refusal is said where it was pressed.
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveConnection, MutationTarget, NoParameters } from '@/api/runtime'
import { own } from '../../changed'
import { errorText } from '../../submit'
import type { ComposerMessage } from '../Composer/composer'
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
}

export function useAsking({ messages, connection, send, cancel, retry, renew, mode }: AskingOptions) {
  const { t } = useI18n()

  function ask({ text, chips }: ComposerMessage): Promise<unknown> {
    return connection().call(send(), {}, { text, mode: mode(), ...(chips.length > 0 ? { about: chips.map((chip) => chip.id) } : {}) })
  }
  const stop = computed(() => {
    const call = cancel()
    return call && (() => connection().call(call, {}, undefined))
  })

  /** The one that was pressed and has not come to anything yet: a message's id, a starter question. */
  const waiting = shallowRef<string>()
  const refused = shallowRef<{ of: string; why: string }>()
  watch(messages, () => {
    waiting.value = undefined
    refused.value = undefined
  })
  async function once(of: string, call: () => Promise<unknown>): Promise<void> {
    if (waiting.value !== undefined) return
    waiting.value = of
    refused.value = undefined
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
    if (call) void once(id, () => connection().call(call, { id }, undefined))
  }
  function suggest(text: string): void {
    void once(text, () => ask({ text, chips: [] }))
  }
  /** Named by the call, which no message's id and no question is. */
  function begin(): void {
    const call = renew()
    if (call) void once(call.name, () => connection().call(call, {}, undefined))
  }

  return { ask, stop, again, suggest, begin, waiting, refused }
}
