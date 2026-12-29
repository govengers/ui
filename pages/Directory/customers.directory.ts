// The per-entity part of the directory: which list, in which views, and what stands on one card. The ONE
// file a project edits per entity; Directory.vue does the rest. Texts are keys of this folder's messages.ts.
// In a project: import { live, type Customer, type CustomerStatus } from '@/api/api'
import { live, type Customer, type CustomerStatus } from '@/fake/api'
import { directoryOf, letterOf, type Entry, type Translate } from './directory'
import NewCustomer from './NewCustomer.vue'

const statuses: readonly CustomerStatus[] = ['active', 'onHold', 'churned']

/** The one thing about a customer somebody has to see before the call. */
function sign(customer: Customer, t: Translate, view?: string): Entry['sign'] {
  if (customer.status === view && view !== 'active' && !customer.late) return undefined
  const onHold = customer.status === 'onHold'
  // Somebody on hold may owe something, too, and that is mostly why: one sign says both.
  if (customer.late) return { label: t(onHold && view !== 'onHold' ? 'customers.directory.onHoldLate' : 'customers.directory.late'), variant: 'danger', to: { path: '/orders', query: { customerId: customer.id, tab: 'open' } } }
  if (onHold) return { label: t('customers.directory.status.onHold'), variant: 'warning' }
  if (customer.status === 'churned') return { label: t('customers.directory.status.churned') }
  return undefined
}

export const customers = directoryOf({
  page: 'customers.directory',
  list: live.customers,
  way: 'customers',
  sort: ['name'],
  groupOf: (customer: Customer) => letterOf(customer.name),
  views: { field: 'status', values: statuses, label: (value, t) => t(`customers.directory.status.${value}`), counts: live['customers.distinct'] },
  added: 'createdAt',
  tagged: 'tags',
  shape: 'place',
  entry: (customer: Customer, t, _locale, view) => ({
    name: customer.name,
    to: { name: 'customers.detail', params: { id: customer.id } },
    line: customer.city,
    picture: customer.picture,
    ...(customer.contact ? { person: { name: customer.contact, picture: customer.contactPicture } } : {}),
    email: customer.email,
    sign: sign(customer, t, view),
  }),
  create: { action: 'createCustomer', dialog: NewCustomer },
})
