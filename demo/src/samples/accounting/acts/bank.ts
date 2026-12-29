// What the Bank view does with a line, each with the words of its toast. The names are the
// `data-action` of the buttons and what an agent calls.
import { ref } from 'vue'
import { toast } from '../../../../../ui/Toast/toast'
import * as command from '../commands/bank'
import { askAboutLine } from '../commands/questions'
import { useWords } from '../parts/words'
import { sum } from '../rules/money'
import type { Line, Match, Person, Tax } from '../rules/types'
import { books, isFiled, today } from '../state/books'
import { clear, orderedToday } from '../state/derived'
import { outside, readAgain, reading } from '../state/start'
import { useActs } from './acts'

const fetching = ref(false)

export function useBankActs() {
  const { t, change, run, sentence } = useActs()
  const { money, account, person, date, time } = useWords()
  const about = (line: Line): { party: string; amount: string } => ({ party: line.party, amount: money(line.amount) })
  const say = (key: string, named: Record<string, string>): string => t(`accounting.bank.done.${key}`, named)

  /** Asks the bank. What it answers was not the visitor's doing, so it is not theirs to take back. */
  async function fetchLines(): Promise<void> {
    if (fetching.value) return
    fetching.value = true
    const since = time(books.connections['bank']!.fetchedAt)
    try {
      if (reading.value === 'failed') await readAgain()
      else await outside('bankSilent')
      const n = orderedToday.value.length
      run(command.fetchLines)
      const next = Object.values(books.orders).map(({ on }) => on).filter((on) => on > today()).sort()[0]
      toast({ message: n > 0 ? t('accounting.bank.fetched', { n }, n) : next ? t('accounting.bank.fetchedNext', { time: since, date: date(next) }) : t('accounting.bank.fetchedNone', { time: since }) })
    } catch (failure) {
      toast({ message: sentence(failure), variant: 'danger', action: { label: t('ui.retry'), run: () => void fetchLines() } })
    } finally {
      fetching.value = false
    }
  }

  return {
    fetching, fetchLines,
    reconcileLine: (line: Line) => change(say('reconciled', about(line)), () => command.reconcileLine(line.id)),
    /** With another match than the proposed one; a refusal goes to the form. */
    reconcileWith: (line: Line, match: Match | undefined) => change(say('reconciled', about(line)), () => command.reconcileLine(line.id, match ?? { kind: 'items', items: [] }), 'throw'),
    /** All that are certain, or those of them that the page shows. */
    reconcileClearLines(ids: readonly string[] = clear.value.map((line) => line.id)) {
      return change(t('accounting.bank.done.reconciledMany', { n: ids.length }, ids.length), () => command.reconcileClearLines([...ids]))
    },
    unreconcileLine: (line: Line) => change(say('unreconciled', about(line)), () => command.unreconcileLine(line.id)),
    changeLineAccount: (line: Line, no: string, tax: Tax) => change(say('changed', { party: line.party, account: account(no) }), () => command.changeLineAccount(line.id, no, tax), 'throw'),
    setProposalAside: (line: Line) => change(say('aside', about(line)), () => command.setProposalAside(line.id)),
    askAboutLine: (line: Line, to: Person, text: string) => change(say('asked', { person: person(to), party: line.party }), () => askAboutLine(line.id, to, text), 'throw'),
    withdrawQuestion: (line: Line) => change(say('withdrawn', about(line)), () => command.withdrawQuestion(line.id)),
    addRule: (contains: string, no: string, tax: Tax) => change(say('rule', { contains, account: account(no) }), () => command.addRule(contains, no, tax), 'throw'),
    renewBank: () => change(say('renewed', { date: date(command.renewedUntil()) }), command.renewBank),
  }
}

/** How much of the line the chosen documents explain, and what is left. */
export const restOf = (line: Line, amounts: readonly number[]): number => line.amount - sum(amounts)
export const inFiledMonth = (line: Line): boolean => isFiled(line.date.slice(0, 7))
