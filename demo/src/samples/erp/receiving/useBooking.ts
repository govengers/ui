// The count of one delivery: what goes where, what is missing or too much, and the way to book it in.
import { computed, ref, watch, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from '../../../../../ui/Dialog/confirm'
import { useSubmit } from '../../../../../ui/submit'
import { useOutbox, type Counts } from '../outbox'
import { layOut, type Laid } from '../rules/incoming'
import { round, sum } from '../rules/plan'
import type { Held } from '../rules/stock'
import { useWords } from '../words'
import type { Delivery, DeliveryLine } from '../world/incoming'
import { countOf, useCounts, type Count, type LineCount } from './counts'

export interface OpenLine extends DeliveryLine { count: LineCount; laid: Laid }

export function useBooking(delivery: () => Delivery, bins: () => readonly Held[]) {
  const { t } = useI18n()
  const words = useWords()
  const confirm = useConfirm()
  const outbox = useOutbox()
  const store = useCounts()

  watch(delivery, (now) => { countOf(store, now) }, { immediate: true, flush: 'sync' })
  const count: ComputedRef<Count> = computed(() => store.counts[delivery().id]!)
  const lines = computed((): OpenLine[] => {
    const open = delivery().lines.filter((line) => line.open > 0).map((line) => ({ ...line, count: count.value.lines[line.item]! }))
    const laid = layOut(bins(), open.map(({ item, count: { quantity, damaged, bad, chosen, blocked } }) => {
      const apart = damaged ? Math.min(bad ?? 0, quantity ?? 0) : 0
      return { item, good: round((quantity ?? 0) - apart), bad: apart, chosen, blocked }
    }))
    return open.map((line, index) => ({ ...line, laid: laid[index]! }))
  })
  const current = computed(() => lines.value.find((line) => line.item === count.value.open) ?? lines.value[0])
  /** The line to look at after this one; undefined once every line was looked at, or this is the last. */
  const next = computed(() => {
    const all = lines.value
    const at = all.findIndex((line) => line.item === current.value?.item)
    return [...all.slice(at + 1), ...all.slice(0, Math.max(0, at))].find((line) => !line.count.checked)
  })
  /** Of all lines together, in words: "300 pcs"; nothing where they are measured in different ways. */
  const inAll = (of: (line: OpenLine) => number): string | undefined => {
    const units = new Set(lines.value.map((line) => line.unit))
    return units.size === 1 ? words.value.quantity(sum(lines.value, of), [...units][0]!) : undefined
  }
  const missing = computed(() => lines.value.filter((line) => (line.count.quantity ?? 0) < line.open))
  const extra = computed(() => lines.value.filter((line) => (line.count.quantity ?? 0) > line.open))

  function goTo(item: string): void {
    count.value.open = item
  }
  const booking = computed((): Counts['bookReceipt'] => ({
    rest: missing.value.length > 0 ? count.value.rest : 'close',
    counted: lines.value.flatMap(({ item, laid }) => [...laid.good.map((put) => ({ ...put, item, damaged: false })), ...laid.bad.map((put) => ({ ...put, item, damaged: true }))]),
  }))

  /** What still has to be put right, in a sentence. */
  function wrong(): string | undefined {
    const empty = lines.value.find((line) => line.count.quantity === null)
    if (empty !== undefined) { goTo(empty.item); return t('erp.receive.noNumber', { name: empty.name }) }
    if (booking.value.counted.length === 0) return t('erp.receive.nothing')
    const full = lines.value.find((line) => line.laid.over > 0)
    if (full !== undefined) { goTo(full.item); return t('erp.receive.noRoom', { quantity: words.value.quantity(full.laid.over, full.unit), name: full.name }) }
    return undefined
  }
  /** Goods that nobody ordered are kept only on purpose. */
  async function meansMore(): Promise<boolean> {
    const line = extra.value[0]
    if (line === undefined) return true
    const quantity = words.value.quantity(line.count.quantity ?? 0, line.unit)
    return confirm({ title: t('erp.receive.moreTitle', { quantity }), text: t('erp.receive.moreText', { more: words.value.quantity(round((line.count.quantity ?? 0) - line.open), line.unit), name: line.name, order: delivery().id }), action: t('erp.receive.keepAll', { quantity }), cancel: t('erp.receive.recount') })
  }
  const { submit, busy, error, clear } = useSubmit(() => outbox.send('bookReceipt', delivery().id, booking.value))
  const stopped = ref<string>()
  watch(() => JSON.stringify([count.value.rest, lines.value.map(({ count: { checked: _, ...line } }) => line)]), () => { stopped.value = undefined; clear() }, { flush: 'sync' })
  /** The one button: this line is right and on to the next, or all of it into the racks. */
  async function go(): Promise<void> {
    stopped.value = undefined
    const line = current.value
    if (line === undefined || busy.value) return
    if (line.count.quantity === null) return void (stopped.value = wrong())
    line.count.checked = true
    if (next.value !== undefined) return goTo(next.value.item)
    const why = wrong()
    if (why !== undefined) return void (stopped.value = why)
    if (await meansMore()) await submit()
  }

  const waiting = computed(() => outbox.of('bookReceipt', delivery().id)[0])
  /** Not sent yet, or refused: the count is there again, to be put right. */
  const takeBack = (): void => { if (waiting.value !== undefined) outbox.drop(waiting.value.key) }
  return { count, lines, current, next, inAll, missing, busy, error: computed(() => stopped.value ?? error.value), go, goTo, waiting, takeBack }
}
export type BookingOf = ReturnType<typeof useBooking>
