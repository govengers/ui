// What the visitor puts together when the proposal is not right: documents that share the amount or a
// receipt over it, and what becomes of a rest. What is begun stays with its line: whoever looks something
// up in between, or asks somebody, finds it again.
import { computed, reactive, watch, type Ref } from 'vue'
import { candidates, type Candidate } from '../../rules/match'
import { sum } from '../../rules/money'
import { useWords } from '../../parts/words'
import { billGross, discountFrom, discountOn } from '../../rules/posting'
import type { Line, Match, Posting } from '../../rules/types'
import { atReset, books } from '../../state/books'
import { customerOf, inbox, openBills, openInvoices, supplierOf } from '../../state/derived'
import { holds } from '../../search'

export type RestIs = 'open' | 'discount' | 'fee'
export interface Choice extends Omit<Candidate, 'of'> { of: Candidate['of'] | 'receipt'; number: string; name: string; date: string; about: string }

/** `given`: what each chosen document gets of the line, in cents and without a sign. Nothing yet is null. */
interface Draft { way: 'documents' | 'account' | 'transfer'; text: string; given: Record<string, number | null>; restIs: RestIs; account: string | number | null; between: string }
const drafts = new Map<string, Draft>()
atReset(() => drafts.clear())
function draftOf(id: string): Draft {
  if (!drafts.has(id)) drafts.set(id, reactive<Draft>({ way: 'documents', text: '', given: {}, restIs: 'open', account: null, between: '1730' }))
  return drafts.get(id)!
}
/** The line is reconciled: nothing is left to go on with. */
export const forgetDraft = (id: string): void => { drafts.delete(id) }

export function useFind(line: Ref<Line>) {
  const { money } = useWords()
  const draft = computed(() => draftOf(line.value.id))
  const given = computed(() => draft.value.given)

  /** Receipts first: one was paid from this account and has the amount to the cent, or it is not offered. */
  const receipts = computed((): Choice[] => inbox.value.filter((receipt) => receipt.paidBy === '1200' && -billGross(receipt) === line.value.amount)
    .map(({ id, text: number, account, date }) => ({ of: 'receipt', id, open: line.value.amount, number, name: '', date, about: account })))
  const all = computed((): Choice[] => [...receipts.value, ...candidates(line.value, { invoices: openInvoices.value, bills: openBills.value }).map((candidate): Choice => {
    const invoice = books.invoices[candidate.id]
    const bill = books.bills[candidate.id]
    return candidate.of === 'invoice'
      ? { ...candidate, number: candidate.id, name: customerOf(invoice?.customer ?? '')?.name ?? '', date: invoice?.due ?? '', about: (invoice?.lines ?? []).map((each) => each.text).join(' ') }
      : { ...candidate, number: bill?.no ?? '', name: supplierOf(bill?.supplier ?? '')?.name ?? '', date: bill?.due ?? '', about: bill?.text ?? '' }
  })])
  const isReceipt = (id: string): boolean => receipts.value.some((receipt) => receipt.id === id)
  /** Ticked, a document gets what the others leave, and no more than is open on it. A receipt is the whole line, so it stands alone. */
  const chosen = computed({
    get: () => Object.keys(given.value).filter((id) => all.value.some((choice) => choice.id === id)),
    set: (ids: string[]) => {
      const added = ids.find((id) => !(id in given.value))
      const stay = added === undefined ? ids : isReceipt(added) ? [added] : ids.filter((id) => !isReceipt(id))
      for (const id of Object.keys(given.value)) if (!stay.includes(id)) delete given.value[id]
      for (const id of stay) if (!(id in given.value)) given.value[id] = restFor(id)
    },
  })
  /** By number, name, amount or what it was for. What was chosen stays in sight while the search goes on. */
  const shown = computed(() => all.value.filter((choice) => chosen.value.includes(choice.id) || draft.value.text === '' || holds(draft.value.text, choice.number, choice.name, money(Math.abs(choice.open)), choice.about)))

  const items = computed(() => chosen.value.flatMap((id) => {
    const { of, open, number } = all.value.find((each) => each.id === id)!
    const amount = given.value[id]
    return amount ? [{ of, id, amount: Math.sign(line.value.amount) * amount, open, number }] : []
  }))
  /** What of the line has no document yet; under zero when they got more than there is. */
  const missing = computed(() => line.value.amount - sum(items.value.map(({ amount }) => amount)))
  /** What this document can get at most, as the others stand. */
  function restFor(id: string): number | null {
    const open = Math.abs(all.value.find((choice) => choice.id === id)?.open ?? 0)
    const left = Math.sign(line.value.amount) * missing.value + (given.value[id] ?? 0)
    return left > 0 ? Math.min(open, left) : null
  }
  /** The one document that gets less than is open on it, with what remains. Of several, all stay open. */
  const short = computed(() => {
    const [first, second] = items.value.filter(({ amount, open }) => amount !== open)
    return missing.value === 0 && first && !second ? { ...first, remains: first.open - first.amount } : undefined
  })
  // What becomes of a rest is said of one document. For the next one it is asked again.
  watch(() => [draft.value, short.value?.id] as const, ([now, of], [before, was]) => { if (now === before && of !== was) now.restIs = 'open' })

  function match(): Match | undefined {
    const [first] = items.value
    if (first === undefined) return undefined
    if (first.of === 'receipt') return { kind: 'receipt', id: first.id }
    const part = short.value
    const { restIs } = draft.value
    const postings: Posting[] = part === undefined || restIs === 'open' ? []
      : restIs === 'fee' ? [{ no: '4970', amount: part.remains }]
        : part.of === 'invoice' ? discountOn(books.invoices[part.id]!, part.remains) : discountFrom(books.bills[part.id]!, -part.remains)
    const takes = part !== undefined && postings.length > 0
    return {
      kind: 'items',
      items: items.value.flatMap(({ of, id, amount, open }) => (of === 'receipt' ? [] : [{ of, id, amount: takes && id === part.id ? open : amount }])),
      ...(takes ? { rest: { why: restIs === 'fee' ? 'fee' as const : 'discount' as const, of: part.id, postings } } : {}),
    }
  }
  return { draft, given, chosen, restFor, shown, all, missing, short, match }
}
