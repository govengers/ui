// A customer written down or changed, with the words of its toast.
import * as command from '../commands/customers'
import type { Customer } from '../rules/types'
import { books, freshId } from '../state/books'
import { useActs } from './acts'

export function useCustomerActs() {
  const { t, change } = useActs()
  return {
    /** Without an id it is a new one. Answers what the books hold now. */
    async saveCustomer(given: Omit<Customer, 'id'> & { id?: string }): Promise<Customer> {
      const known = given.id !== undefined && books.customers[given.id] !== undefined
      const row = { ...given, id: given.id ?? freshId('customer') }
      await change(t(`accounting.customer.${known ? 'changed' : 'added'}`, { customer: row.name.trim() }), () => command.saveCustomer(row), 'throw')
      return books.customers[row.id]!
    },
  }
}
