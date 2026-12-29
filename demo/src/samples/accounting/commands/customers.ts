// Who gets invoices. A customer who moves changes no paper that is out: an invoice keeps the address of
// its day (`Invoice.to`).
import type { Customer } from '../rules/types'
import { books, Refused, write, type Back } from '../state/books'

/** A new one, or one that is known under this id. A second one of the same name is refused. */
export function saveCustomer(row: Customer): Back {
  const name = row.name.trim()
  if (name === '') throw new Refused('noName')
  const known = Object.values(books.customers).find((other) => other.id !== row.id && other.name.toLowerCase() === name.toLowerCase())
  if (known) throw new Refused('customerKnown', { customer: known.name })
  return write((to) => to.put('customers', { ...row, name }))
}
