// The way from a button to the server and back: runs a call, says what it did and what that did to
// the promises, offers Undo, and turns a refusal into the sentence that belongs to it.
import { useI18n } from 'vue-i18n'
import { idempotencyKey } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import { useUndo } from '../../../../ui/undo'
import { useWords, type Facts } from './words'
import { calls } from './world'
import type { Done } from './world/calls'

type Name = Exclude<keyof typeof calls, 'undo' | 'markNoticeRead' | 'markNoticeUnread' | 'markAllNoticesRead' | 'deletePhoto'>

export interface Send {
  /** The record it is about; calls without one take none. */
  id?: string
  body?: object
  /** Facts for the message that the answer does not have, and how many, for its plural. */
  facts?: Facts
  count?: number
  /** The key of its sentence where the name of the command says too little: `discardDraft`. */
  says?: string
  /** The Idempotency-Key of a call that may be sent a second time (outbox.ts). */
  once?: string
  /** What it did, before the message about it: the number of a new order is in its data. */
  onDone?: (done: Done['done']) => void
  /** `throw` for a dialog that says it at its button. Asked when it fails, so a getter can say whether the button is still there. */
  onFailure?: 'toast' | 'throw' | undefined
}

/** What this page refuses itself, said where a refusal of the server is said. */
export const refusal = (sentence: string): Error => Object.assign(new Error(sentence), { status: 409 })

/** What a call did instead of what it is named after: above the limit an order is not placed but asked for. */
const otherwise: Record<string, string> = { asked: 'askApproval', askedWhen: 'askWhen', pausedFor: 'pausedFor', shippedPart: 'shippedPart' }

/** `const send = useCommands(); await send('approvePurchase', { id })`: true when it went through. */
export function useCommands(): (name: Name, given?: Send) => Promise<boolean> {
  const { t } = useI18n()
  const { change } = useUndo()
  const words = useWords()
  const connection = useLiveConnection()

  /** The server refuses with a reason and its facts; everything else stays what it is. */
  function readable(failure: unknown): unknown {
    const { reason, ...facts } = (failure as { fields?: Record<string, string> } | null)?.fields ?? {}
    return reason === undefined ? failure : refusal(words.value.say(`erp.refused.${reason}`, facts))
  }

  /** What was done, and after it what that did to the promises. */
  function message(name: Name, { id, facts, count, says = name }: Send, { done, effect }: Done): string[] {
    const { say, list } = words.value
    /** Two orders by name, more of them as a number: it is read in passing. */
    const orders = (ids: readonly string[]): string => (ids.length > 2 ? t('erp.done.orders', { n: ids.length }) : list(ids))
    // A command of several steps has the facts of all of them; the first one is what it is about.
    const others = Object.assign({}, ...done.slice(1).reverse().map((each) => each.data)) as Facts
    const what = otherwise[done[0]?.kind ?? ''] ?? says
    const sentences = [say(`erp.done.${what}`, { ...others, ...(id === undefined ? {} : { order: id }), ...done[0]?.data, ...facts }, count)]
    if (effect.onTime.length > 0) sentences.push(effect.lateNow === 0 ? t('erp.done.allOnTime') : say('erp.done.onTime', { orders: orders(effect.onTime) }, effect.onTime.length))
    if (effect.late.length > 0) sentences.push(say('erp.done.late', { orders: orders(effect.late) }, effect.late.length))
    if (effect.runsOut.length > 0) sentences.push(say('erp.done.short', { items: list(effect.runsOut) }, effect.runsOut.length))
    return sentences
  }

  return (name, given = {}) => {
    let said: string[] = []
    /** Done again after an undo it is another call: with the first key the server would say that it has been done, and do nothing. */
    let { once } = given
    const run = connection.value.call.bind(connection.value) as unknown as (call: unknown, parameters: object, body: unknown, options: { idempotencyKey?: string }) => Promise<Done & { undo: string }>
    return change({
      // Read once the call has answered: what follows from it is the news.
      get text() {
        return said.join(' ')
      },
      async do() {
        try {
          const answer = await run(calls[name], given.id === undefined ? {} : { id: given.id }, given.body, once === undefined ? {} : { idempotencyKey: once })
          once &&= idempotencyKey()
          given.onDone?.(answer.done)
          said = message(name, given, answer)
          return answer
        } catch (failure) {
          throw readable(failure)
        }
      },
      undo({ undo }) {
        // Taken back, nothing follows from it any more.
        said = said.slice(0, 1)
        return connection.value.call(calls.undo, {}, { undo })
      },
      get onFailure() {
        return given.onFailure
      },
      failed: given.id === undefined ? undefined : t('erp.unchanged', { order: given.id }),
    })
  }
}
