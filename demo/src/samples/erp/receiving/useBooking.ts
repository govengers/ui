// The count of one delivery: what goes where, what is missing or too much, and the way to book it in.
import { computed, ref, watch, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from '../../../../../ui/Dialog/confirm'
import { unread } from '../../../../../ui/steady'
import { useSubmit } from '../../../../../ui/submit'
import { useOutbox, type Counts } from '../outbox'
import { layOut, type Laid } from '../rules/incoming'
import { round } from '../rules/plan'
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
    const laid = layOut(bins(), open.map(({ item, count: { quantity, damaged, bad, chosen, apart } }) => {
      const broken = damaged ? Math.min(bad ?? 0, quantity ?? 0) : 0
      return { item, good: round((quantity ?? 0) - broken), bad: broken, chosen, apart }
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
  const missing = computed(() => lines.value.filter((line) => (line.count.quantity ?? 0) < line.open))
  const extra = computed(() => lines.value.filter((line) => (line.count.quantity ?? 0) > line.open))

  function goTo(item: string): void {
    count.value.open = item
  }
  const closed = computed(() => missing.value.filter((line) => line.count.rest === 'close').map(({ item }) => ({ item })))
  const booking = computed((): Counts['bookReceipt'] => ({
    ...(closed.value.length > 0 ? { closed: closed.value } : {}),
    counted: lines.value.flatMap(({ item, laid }) => [...laid.good.map((put) => ({ ...put, item, damaged: false })), ...laid.bad.map((put) => ({ ...put, item, damaged: true }))]),
  }))

  const isUnsaid = ({ count: { damaged, bad, quantity } }: OpenLine): boolean => damaged && ((bad ?? 0) <= 0 || (bad ?? 0) > (quantity ?? 0))
  const ofThem = ({ name, unit, count: { quantity } }: OpenLine): string => t('erp.receive.noBad', { quantity: words.value.quantity(quantity ?? 0, unit), name })
  /** What still has to be put right, in a sentence. */
  function wrong(): string | undefined {
    const empty = lines.value.find((line) => line.count.quantity === null)
    if (empty !== undefined) { goTo(empty.item); return t('erp.receive.noNumber', { name: empty.name }) }
    // Without a number every one of them would count as good.
    const unsaid = lines.value.find(isUnsaid)
    if (unsaid !== undefined) { goTo(unsaid.item); return ofThem(unsaid) }
    if (booking.value.counted.length === 0) return t('erp.receive.nothing')
    const full = lines.value.find((line) => line.laid.over > 0)
    if (full !== undefined) { goTo(full.item); return t('erp.receive.noRoom', { quantity: words.value.quantity(full.laid.over, full.unit), name: full.name }) }
    return undefined
  }
  /** Goods that nobody ordered are kept only on purpose. */
  async function meansMore(): Promise<boolean> {
    const [line, ...others] = extra.value
    if (line === undefined) return true
    if (others.length > 0) {
      const more = words.value.list(extra.value.map((each) => `${words.value.quantity(round((each.count.quantity ?? 0) - each.open), each.unit)} ${each.name}`))
      return confirm({ title: t('erp.receive.moreItemsTitle'), text: t('erp.receive.moreItemsText', { more, order: delivery().id }), action: t('erp.receive.keepAllItems'), cancel: t('erp.receive.recount') })
    }
    const quantity = words.value.quantity(line.count.quantity ?? 0, line.unit)
    return confirm({ title: t('erp.receive.moreTitle', { quantity }), text: t('erp.receive.moreText', { more: words.value.quantity(round((line.count.quantity ?? 0) - line.open), line.unit), name: line.name, order: delivery().id }), action: t('erp.receive.keepAll', { quantity }), cancel: t('erp.receive.recount') })
  }
  const { submit, busy: sends, error, clear } = useSubmit(() => outbox.send('bookReceipt', delivery().id, booking.value))
  /** Also when it was sent from here, and this page has been left and opened again since. */
  const busy = computed(() => sends.value || outbox.isOut('bookReceipt', delivery().id))
  const stopped = ref<string>()
  watch(() => JSON.stringify(lines.value.map(({ count: { checked: _, ...line } }) => line)), () => {
    stopped.value = undefined
    // On its way it stays one booking: let go of, a second press would book the delivery twice.
    if (!busy.value) clear()
  }, { flush: 'sync' })
  /** When the button became the one of the next line, or its number another one. */
  let turned = -Infinity
  const turn = (): void => { turned = performance.now() }
  /** The one button: this line is right and on to the next, or all of it into the racks. */
  async function go(): Promise<void> {
    stopped.value = undefined
    const line = current.value
    // The second half of a double press is not about a line that nobody has looked at.
    if (line === undefined || busy.value || performance.now() - turned < unread) return
    if (line.count.quantity === null) return void (stopped.value = wrong())
    if (isUnsaid(line)) return void (stopped.value = ofThem(line))
    line.count.checked = true
    if (next.value !== undefined) {
      turn()
      return goTo(next.value.item)
    }
    const why = wrong()
    if (why !== undefined) return void (stopped.value = why)
    if (await meansMore()) await submit()
  }

  const waiting = computed(() => outbox.of('bookReceipt', delivery().id)[0])
  /** Not sent yet, or refused: the count is there again, to be put right. */
  const takeBack = (): void => { if (waiting.value !== undefined) outbox.drop(waiting.value.key) }
  const again = (): void => { if (waiting.value !== undefined) void outbox.again(waiting.value.key) }
  return { lines, current, next, missing, busy, error: computed(() => stopped.value ?? error.value), go, goTo, turn, waiting, takeBack, again }
}
export type BookingOf = ReturnType<typeof useBooking>
