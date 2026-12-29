// What the visitor puts together when the proposal is not right: documents that share the amount,
// and what becomes of a rest.
import { computed, reactive, ref, watch, type Ref } from 'vue'
import { candidates, type Candidate } from '../../rules/match'
import { sum } from '../../rules/money'
import { useWords } from '../../parts/words'
import { discountFrom, discountOn } from '../../rules/posting'
import type { Line, Match, Posting } from '../../rules/types'
import { books } from '../../state/books'
import { customerOf, openBills, openInvoices, supplierOf } from '../../state/derived'
import { holds } from '../../search'

export type RestIs = 'open' | 'discount' | 'fee'
export interface Choice extends Candidate { number: string; name: string; due: string; about: string }

export function useFind(line: Ref<Line>) {
  const { money } = useWords()
  const text = ref('')
  /** What each chosen document gets of the line, in cents and without a sign. Nothing yet is null. */
  const given = reactive<Record<string, number | null>>({})
  const restIs = ref<RestIs>('open')
  const forget = (id: string): void => { delete given[id] }
  watch(() => line.value.id, () => { text.value = ''; Object.keys(given).forEach(forget); restIs.value = 'open' })

  const all = computed((): Choice[] => candidates(line.value, { invoices: openInvoices.value, bills: openBills.value }).map((candidate) => {
    const invoice = books.invoices[candidate.id]
    const bill = books.bills[candidate.id]
    return candidate.of === 'invoice'
      ? { ...candidate, number: candidate.id, name: customerOf(invoice?.customer ?? '')?.name ?? '', due: invoice?.due ?? '', about: (invoice?.lines ?? []).map((each) => each.text).join(' ') }
      : { ...candidate, number: bill?.no ?? '', name: supplierOf(bill?.supplier ?? '')?.name ?? '', due: bill?.due ?? '', about: bill?.text ?? '' }
  }))
  /** Ticked, a document gets what the others leave, and no more than is open on it. */
  const chosen = computed({
    get: () => Object.keys(given),
    set: (ids: string[]) => {
      Object.keys(given).filter((id) => !ids.includes(id)).forEach(forget)
      for (const id of ids) if (!(id in given)) given[id] = restFor(id)
    },
  })
  /** By number, name, amount or what it was for. What was chosen stays in sight while the search goes on. */
  const shown = computed(() => all.value.filter((choice) => choice.id in given || text.value === '' || holds(text.value, choice.number, choice.name, money(Math.abs(choice.open)), choice.about)))

  const items = computed(() => chosen.value.flatMap((id) => {
    const choice = all.value.find((each) => each.id === id)
    return choice === undefined || !given[id] ? [] : [{ of: choice.of, id, amount: Math.sign(line.value.amount) * given[id], open: choice.open, number: choice.number }]
  }))
  /** What of the line has no document yet; under zero when they got more than there is. */
  const missing = computed(() => line.value.amount - sum(items.value.map(({ amount }) => amount)))
  /** What this document can get at most, as the others stand. */
  function restFor(id: string): number | null {
    const open = Math.abs(all.value.find((choice) => choice.id === id)?.open ?? 0)
    const left = Math.sign(line.value.amount) * missing.value + (given[id] ?? 0)
    return left > 0 ? Math.min(open, left) : null
  }
  /** The one document that gets less than is open on it, with what remains. Of several, all stay open. */
  const short = computed(() => {
    const [first, second] = items.value.filter(({ amount, open }) => amount !== open)
    return missing.value === 0 && first && !second ? { ...first, remains: first.open - first.amount } : undefined
  })

  // What becomes of a rest is said of one document. For the next one it is asked again.
  watch(() => short.value?.id, () => { restIs.value = 'open' })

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
  return { text, given, chosen, restFor, restIs, shown, all, missing, short, match }
}
