// What was counted at a machine without a connection: it is kept, shown as not sent, and goes out in its
// order as soon as the line is back. What the plan then refuses stays with the reason, until the person
// sends it again or takes it away. The shell holds it, so it outlives the page it was counted on.
import { computed, inject, provide, readonly, ref, watch, type ComputedRef, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveStatus } from '@/api/vue'
import { errorText } from '../../../../ui/submit'
import { now } from '../../../../ui/now'
import { useCommands } from './commands'
import type { Op } from './data/model'

export interface Count { order: string; op: Op; good: number; scrap: number; reason: string }
export interface Kept extends Count { key: number; /** ISO; when it was counted. */ at: string; /** Why the plan did not take it. */ refused?: string | undefined }
export interface Outbox {
  of: ComputedRef<(order: string) => readonly Kept[]>
  /** Sends it, or keeps it while there is no connection. Rejects when the plan refuses it. */
  report: (count: Count) => Promise<void>
  again: (key: number) => Promise<void>
  drop: (key: number) => void
}
const key: InjectionKey<Outbox> = Symbol('erp.outbox')

/** No answer at all, not a refusal. */
const isUnanswered = (failure: unknown): boolean => (failure as { name?: string } | null)?.name === 'NetworkError' || failure instanceof TypeError

export function provideOutbox(): void {
  const { t } = useI18n()
  const send = useCommands()
  const status = useLiveStatus()
  const kept = ref<Kept[]>([])
  let last = 0

  const post = ({ order, good, scrap, reason }: Count): Promise<boolean> => send('reportPieces', { id: order, body: { good, scrap, reason }, count: scrap, onFailure: 'throw' })
  const drop = (gone: number): void => { kept.value = kept.value.filter((each) => each.key !== gone) }

  let sending = false
  /** One after the other: the second is counted from where the first ends. */
  async function sendAll(): Promise<void> {
    if (sending) return
    sending = true
    try {
      for (let next = kept.value.find((each) => each.refused === undefined); next !== undefined; next = kept.value.find((each) => each.refused === undefined)) {
        const { key: sent } = next
        try {
          await post(next)
          drop(sent)
        } catch (failure) {
          if (isUnanswered(failure)) return
          kept.value = kept.value.map((each) => (each.key === sent ? { ...each, refused: errorText(failure, t) } : each))
        }
      }
    } finally {
      sending = false
    }
  }
  watch(status, (is) => { if (is === 'open') void sendAll() })

  const shown = readonly(kept)
  provide(key, {
    of: computed(() => (order: string) => shown.value.filter((each) => each.order === order)),
    async report(count) {
      const keep = (): void => { kept.value = [...kept.value, { ...count, key: ++last, at: now().toISOString() }] }
      // Without a line nobody waits for an answer that cannot come; and nothing goes past what waits already.
      if (status.value === 'reconnecting' || kept.value.some((each) => each.order === count.order && each.refused === undefined)) return keep()
      try {
        await post(count)
      } catch (failure) {
        if (!isUnanswered(failure)) throw failure
        keep()
      }
    },
    async again(which) {
      kept.value = kept.value.map((each) => (each.key === which ? { ...each, refused: undefined } : each))
      await sendAll()
    },
    drop,
  })
}
export const useOutbox = (): Outbox => inject(key)!
