// The chart of accounts as a choice, and the tax code that goes with an account when no document says
// another: income brings its output tax, a payment without a document claims no input tax.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ListOption } from '../../../../../ui/listbox'
import { isOfItems, isOfTax } from '../rules/ledger'
import { resultGroups } from '../rules/result'
import type { Tax } from '../rules/types'
import { accounts } from '../seed'
import { accountOf } from '../state/derived'
import { useWords } from './words'

/** `near`: an account whose neighbours are the likely choice, for example the one it is on now. */
export function useAccountOptions(near: () => string | undefined = () => undefined) {
  const { t } = useI18n()
  const { account } = useWords()
  return {
    /** Every account a person books on, by group: the neighbours first, then income and costs. Not the bank and the one of the opening, not the two that are sums of invoices and bills, and none that a tax code writes on. */
    options: computed((): ListOption[] => {
      const groups = [...new Set([accountOf(near() ?? '')?.group, ...resultGroups, ...accounts.map(({ group }) => group)])]
      return groups.flatMap((group) => accounts.filter((each) => each.group === group && each.no !== '9000' && each.no !== '1200' && !isOfItems(each.no) && !isOfTax(each.no)).map(({ no }) => ({ value: no, label: account(no), group: t(`accounting.reports.group.${group}`) })))
    }),
    taxFor: (no: string, amount: number): Tax => {
      const tax = accountOf(no)?.tax
      return amount > 0 && (tax === 'U19' || tax === 'U7' || tax === 'IGL') ? tax : 'none'
    },
  }
}
