// The declared actions of a view, bound to what its buttons do, for as long as the view is open. A
// refusal reaches the agent as the same sentence the visitor would read.
import { useAgentAction } from '../../../../../ui/agent/registry'
import { bankActions } from '../actions'
import { useAccountOptions } from '../parts/accounts'
import type { Line, Person } from '../rules/types'
import { need } from '../state/books'
import { useActs } from './acts'
import { useBankActs } from './bank'

type Given = Record<string, unknown>

export function offerBankActs(): void {
  const acts = useBankActs()
  const { taxFor } = useAccountOptions()
  const { worded } = useActs()
  const lineOf = ({ line }: Given): Line => worded(() => need('lines', String(line)))
  useAgentAction(bankActions.placeLine, (given) => acts.placeLine(lineOf(given)))
  useAgentAction(bankActions.placeClearLines, () => acts.placeClearLines())
  useAgentAction(bankActions.unplaceLine, (given) => acts.unplaceLine(lineOf(given)))
  useAgentAction(bankActions.changeLineAccount, (given) => acts.changeLineAccount(lineOf(given), String(given['account']), taxFor(String(given['account']), lineOf(given).amount)))
  useAgentAction(bankActions.askAboutLine, (given) => acts.askAboutLine(lineOf(given), given['to'] as Person, String(given['question'] ?? '')))
  useAgentAction(bankActions.addRule, ({ contains, account }) => acts.addRule(String(contains ?? ''), String(account), taxFor(String(account), -1)))
  useAgentAction(bankActions.fetchLines, () => acts.fetchLines())
}
