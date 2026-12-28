// The chart of accounts as a choice, and the tax code that goes with an account when no document says
// another: income brings its output tax, a payment without a document claims no input tax.
import { computed } from 'vue'
import type { ComboboxOption } from '../../../../../ui/Combobox/combobox'
import type { Tax } from '../rules/types'
import { accounts } from '../seed'
import { accountOf } from '../state/derived'
import { useWords } from './words'

export function useAccountOptions() {
  const { account } = useWords()
  return {
    /** Every account a person books on; the two that only the opening uses are left out. */
    options: computed((): ComboboxOption[] => accounts.filter(({ no }) => no !== '9000' && no !== '1200').map(({ no }) => ({ value: no, label: account(no) }))),
    taxFor: (no: string, amount: number): Tax => {
      const tax = accountOf(no)?.tax
      return amount > 0 && (tax === 'U19' || tax === 'U7' || tax === 'IGL') ? tax : 'none'
    },
  }
}
