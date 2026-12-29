// What was counted at a machine or at the dock without a connection: it is kept, shown as not sent, and
// goes out in its order as soon as the line is back. What the plan then refuses stays with the reason,
// until the person sends it again or takes it away. The shell holds it, so it outlives the page it was
// counted on. Each of them has a key of its own from the first try on: one whose answer was lost goes out
// again and counts once.
// Here a reload begins the day anew, for the server as well. In a project it goes into the storage of the browser.
import { inject, onScopeDispose, provide, readonly, ref, watch, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { idempotencyKey } from '@/api/runtime'
import { useLiveStatus } from '@/api/vue'
import { errorText } from '../../../../ui/submit'
import { now } from '../../../../ui/now'
import { useCommands } from './commands'
import type { Counted } from './commands/store'
import type { Op } from './data/model'

/** The calls made with the hands full and away from a desk, and what each carries. */
export interface Counts {
  reportPieces: { op: Op; good: number; scrap: number; reason: string }
  bookReceipt: { counted: Counted[]; /** What of it is missing and does not come any more. */ closed?: { item: string }[] }
}
type Name = keyof Counts
export interface Kept<N extends Name = Name> {
  key: number; name: N; id: string; body: Counts[N]
  /** For the plural of its message. */
  count: number | undefined
  /** ISO; when it was counted. */
  at: string
  /** The same for every try: the server books it once. */
  once: string
  /** It went out and nobody answered: it may have arrived, so it is sent again and never taken back. */
  out: boolean
  /** Why the plan did not take it. */
  refused?: string | undefined
}
export interface Outbox {
  /** What waits of one record, in its order. */
  of: <N extends Name>(name: N, id: string) => readonly Kept<N>[]
  /** Sends it, or keeps it while there is no connection. Rejects when the plan refuses it; once the page it was sent from is left nobody hears that, and it is kept with the reason. */
  send: <N extends Name>(name: N, id: string, body: Counts[N], count?: number) => Promise<void>
  /** Something of this record is on its way, sent from here or from a page that was left since: a second one waits for its answer. */
  isOut: (name: Name, id: string) => boolean
  /** Now, and not only when the line is back or the next try is due. */
  again: (key: number) => Promise<void>
  /** Takes it back, unless it may have arrived already. */
  drop: (key: number) => void
}
/** What the shell holds; `isHere`: whether the page that sends is still there to say a refusal. */
interface Held extends Omit<Outbox, 'send'> { send: <N extends Name>(name: N, id: string, body: Counts[N], count: number | undefined, isHere: () => boolean) => Promise<void> }
const key: InjectionKey<Held> = Symbol('erp.outbox')

/** No answer at all, not a refusal. */
const isUnanswered = (failure: unknown): boolean => (failure as { name?: string } | null)?.name === 'NetworkError' || failure instanceof TypeError
/** While the line is there and nobody answers: the first try again after that many ms, each next one after twice as long. */
const [soonest, latest] = [2_000, 30_000]

export function provideOutbox(): void {
  const { t } = useI18n()
  const call = useCommands()
  const status = useLiveStatus()
  const kept = ref<Kept[]>([])
  const flying = ref<string[]>([])
  let last = 0

  /** `at`: what is sent later was counted then all the same. */
  const post = ({ name, id, body, count, once, at }: Pick<Kept, 'name' | 'id' | 'body' | 'count' | 'once'> & { at?: string }): Promise<boolean> => call(name, { id, body: { ...body, ...(at === undefined ? {} : { at }) }, once, ...(count === undefined ? {} : { count }), onFailure: 'throw' })
  const set = (which: number, change: Partial<Kept>): void => { kept.value = kept.value.map((each) => (each.key === which ? { ...each, ...change } : each)) }
  const remove = (gone: number): void => { kept.value = kept.value.filter((each) => each.key !== gone) }

  let sending = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let pause = soonest
  /** The line is there and nobody answered: once more in a while. Without a line its return sends it. */
  function later(): void {
    clearTimeout(timer)
    if (status.value === 'reconnecting') return
    timer = setTimeout(() => void sendAll(), pause)
    pause = Math.min(latest, pause * 2)
  }
  onScopeDispose(() => clearTimeout(timer))
  /** One after the other: the second is counted from where the first ends. */
  async function sendAll(): Promise<void> {
    if (sending) return
    clearTimeout(timer)
    sending = true
    try {
      for (let next = kept.value.find((each) => each.refused === undefined); next !== undefined; next = kept.value.find((each) => each.refused === undefined)) {
        const { key: sent } = next
        set(sent, { out: true })
        try {
          await post(next)
          remove(sent)
          pause = soonest
        } catch (failure) {
          if (isUnanswered(failure)) return later()
          set(sent, { out: false, refused: errorText(failure, t) })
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
    async send(name, id, body, count, isHere) {
      const [once, at] = [idempotencyKey(), now().toISOString()]
      const keep = (out: boolean, refused?: string): void => { kept.value = [...kept.value, { key: ++last, name, id, body, count, at, once, out, refused }] }
      // Without a line nobody waits for an answer that cannot come; and nothing goes past what waits already.
      if (status.value === 'reconnecting' || kept.value.some((each) => each.id === id && each.refused === undefined)) return keep(false)
      const out = `${name} ${id}`
      if (flying.value.includes(out)) return
      flying.value = [...flying.value, out]
      try {
        await post({ name, id, body, count, once })
      } catch (failure) {
        if (isUnanswered(failure)) {
          keep(true)
          return later()
        }
        if (isHere()) throw failure
        keep(false, errorText(failure, t))
      } finally {
        flying.value = flying.value.filter((each) => each !== out)
      }
    },
    isOut: (name, id) => flying.value.includes(`${name} ${id}`),
    async again(which) {
      // What was refused was heard and is another try; what nobody answered stays the same one.
      const { refused } = kept.value.find((each) => each.key === which) ?? {}
      set(which, refused === undefined ? {} : { refused: undefined, once: idempotencyKey() })
      await sendAll()
    },
    drop(which) {
      if (kept.value.some((each) => each.key === which && !each.out)) remove(which)
    },
  })
}
export function useOutbox(): Outbox {
  const held = inject(key)!
  let isHere = true
  onScopeDispose(() => { isHere = false })
  return { ...held, send: (name, id, body, count) => held.send(name, id, body, count, () => isHere) }
}
