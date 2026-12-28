// What the visitor puts together when the proposal is not right: documents that share the amount,
// and what becomes of a rest.
import { computed, ref, watch, type Ref } from 'vue'
import { candidates, type Candidate } from '../../rules/match'
import { sum } from '../../rules/money'
import { discountFrom, discountOn } from '../../rules/posting'
import type { Line, Match, Posting } from '../../rules/types'
import { books } from '../../state/books'
import { customerOf, openBills, openInvoices, supplierOf } from '../../state/derived'
import { holds } from '../../search'

export type RestIs = 'open' | 'discount' | 'fee'
export interface Choice extends Candidate { number: string; name: string; due: string }

export function useFind(line: Ref<Line>) {
  const text = ref('')
  const chosen = ref<string[]>([])
  const restIs = ref<RestIs>('open')
  watch(() => line.value.id, () => { text.value = ''; chosen.value = []; restIs.value = 'open' })

  const all = computed((): Choice[] => candidates(line.value, { invoices: openInvoices.value, bills: openBills.value }).map((candidate) => {
    const invoice = books.invoices[candidate.id]
    const bill = books.bills[candidate.id]
    return candidate.of === 'invoice'
      ? { ...candidate, number: candidate.id, name: customerOf(invoice?.customer ?? '')?.name ?? '', due: invoice?.due ?? '' }
      : { ...candidate, number: bill?.no ?? '', name: supplierOf(bill?.supplier ?? '')?.name ?? '', due: bill?.due ?? '' }
  }))
  /** What was chosen stays in sight while the search goes on. */
  const shown = computed(() => all.value.filter((choice) => chosen.value.includes(choice.id) || text.value === '' || holds(text.value, choice.number, choice.name)))

  /** The amount is dealt out in the order of choosing; the last document may get less than is open on it. */
  const items = computed(() => {
    let left = line.value.amount
    return chosen.value.flatMap((id) => {
      const choice = all.value.find((each) => each.id === id)
      if (choice === undefined) return []
      const amount = Math.abs(choice.open) > Math.abs(left) ? left : choice.open
      left -= amount
      return [{ of: choice.of, id, amount, open: choice.open, number: choice.number }]
    })
  })
  /** What of the line has no document yet. */
  const missing = computed(() => line.value.amount - sum(items.value.map(({ amount }) => amount)))
  /** The document that gets less than is open on it, with what remains. */
  const short = computed(() => {
    const last = items.value.find(({ amount, open }) => amount !== open)
    return last && { ...last, remains: last.open - last.amount }
  })

  function match(): Match | undefined {
    const part = short.value
    if (items.value.length === 0) return undefined
    const postings: Posting[] = part === undefined || restIs.value === 'open' ? []
      : restIs.value === 'fee' ? [{ no: '4970', amount: part.remains }]
        : part.of === 'invoice' ? discountOn(books.invoices[part.id]!, part.remains) : discountFrom(books.bills[part.id]!, -part.remains)
    return {
      kind: 'items',
      items: items.value.map(({ of, id, amount, open }) => ({ of, id, amount: postings.length > 0 && id === part?.id ? open : amount })),
      ...(postings.length > 0 ? { rest: { why: restIs.value === 'fee' ? 'fee' as const : 'discount' as const, postings } } : {}),
    }
  }
  return { text, chosen, restIs, shown, all, items, missing, short, match }
}
