// What was counted at a machine or at the dock without a connection: it is kept, shown as not sent, and
// goes out in its order as soon as the line is back. What the plan then refuses stays with the reason,
// until the person sends it again or takes it away. The shell holds it, so it outlives the page it was
// counted on.
// Here a reload begins the day anew, for the server as well. In a project it goes into the storage of the browser,
// and each call takes a key along, so that one whose answer was lost is not booked a second time.
import { inject, provide, readonly, ref, watch, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveStatus } from '@/api/vue'
import { errorText } from '../../../../ui/submit'
import { now } from '../../../../ui/now'
import { useCommands } from './commands'
import type { Counted } from './commands/store'
import type { Op } from './data/model'

/** The calls made with the hands full and away from a desk, and what each carries. */
export interface Counts {
  reportPieces: { op: Op; good: number; scrap: number; reason: string }
  bookReceipt: { counted: Counted[]; rest: 'later' | 'close' }
}
type Name = keyof Counts
export interface Kept<N extends Name = Name> { key: number; name: N; id: string; body: Counts[N]; /** For the plural of its message. */ count: number | undefined; /** ISO; when it was counted. */ at: string; /** Why the plan did not take it. */ refused?: string | undefined }
export interface Outbox {
  /** What waits of one record, in its order. */
  of: <N extends Name>(name: N, id: string) => readonly Kept<N>[]
  /** Sends it, or keeps it while there is no connection. Rejects when the plan refuses it. */
  send: <N extends Name>(name: N, id: string, body: Counts[N], count?: number) => Promise<void>
  again: (key: number) => Promise<void>
  drop: (key: number) => void
}
const key: InjectionKey<Outbox> = Symbol('erp.outbox')

/** No answer at all, not a refusal. */
const isUnanswered = (failure: unknown): boolean => (failure as { name?: string } | null)?.name === 'NetworkError' || failure instanceof TypeError

export function provideOutbox(): void {
  const { t } = useI18n()
  const call = useCommands()
  const status = useLiveStatus()
  const kept = ref<Kept[]>([])
  let last = 0

  const post = ({ name, id, body, count }: Pick<Kept, 'name' | 'id' | 'body' | 'count'>): Promise<boolean> => call(name, { id, body, ...(count === undefined ? {} : { count }), onFailure: 'throw' })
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
    of: <N extends Name>(name: N, id: string) => shown.value.filter((each) => each.name === name && each.id === id) as unknown as Kept<N>[],
    async send(name, id, body, count) {
      const keep = (): void => { kept.value = [...kept.value, { key: ++last, name, id, body, count, at: now().toISOString() }] }
      // Without a line nobody waits for an answer that cannot come; and nothing goes past what waits already.
      if (status.value === 'reconnecting' || kept.value.some((each) => each.id === id && each.refused === undefined)) return keep()
      try {
        await post({ name, id, body, count })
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
