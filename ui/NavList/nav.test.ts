import { expect, test } from 'bun:test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { countText, currentOf, type NavItem } from './nav'

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/orders/:id', name: 'order', component: {} }, { path: '/:any(.*)*', component: {} }] })
const home: NavItem = { label: 'Overview', to: '/' }
const customers: NavItem = { label: 'Customers', to: '/customers' }
const imports: NavItem = { label: 'Imports', to: '/customers/imports' }
const timeline: NavItem = { label: 'Timeline', to: '/timeline' }
const project: NavItem = { label: 'Pilot build', to: { path: '/timeline', query: { project: 'pilot' } } }
const items = [home, customers, imports, timeline, project]
const at = (address: string, from: readonly NavItem[] = items) => {
  const found = currentOf(from, router.resolve(address), router)
  return found && `${found.item.label}${found.exact ? '' : ' above'}`
}

test('a record keeps its area, the longest path above it wins', () => {
  expect(at('/customers')).toBe('Customers')
  expect(at('/customers/cus-069')).toBe('Customers above')
  expect(at('/customers/imports/12')).toBe('Imports above')
  expect(at('/customers/')).toBe('Customers above')
})

test('a path that only begins the same is another place, and "/" is above nothing but itself', () => {
  expect(at('/customers-archive')).toBeUndefined()
  expect(at('/')).toBe('Overview')
  expect(at('/reports')).toBeUndefined()
})

test('an entry with a query wants its values in the address, and goes before the one without', () => {
  expect(at('/timeline')).toBe('Timeline')
  expect(at('/timeline?project=pilot&zoom=week')).toBe('Pilot build')
  expect(at('/timeline?project=other')).toBe('Timeline')
})

test('a value that is not in the address is not an empty one; one that stands there twice wants both', () => {
  const views: NavItem[] = [{ label: 'All', to: '/list' }, { label: 'Without a tag', to: '/list?tag=' }, { label: 'Two', to: '/list?tag=a&tag=b' }]
  expect([at('/list', views), at('/list?tag', views), at('/list?tag=a', views), at('/list?tag=a&tag=b', views)]).toEqual(['All', 'Without a tag', 'All', 'Two'])
})

test('match names paths that lie elsewhere; a named route works as a target', () => {
  const orders: NavItem = { label: 'Orders', to: '/orders', match: ['/so', '/returns'] }
  expect(at('/so/10298', [home, orders])).toBe('Orders above')
  expect(at('/returns', [home, orders])).toBe('Orders above')
  expect(at('/orders/7', [{ label: 'My order', to: { name: 'order', params: { id: 7 } } }])).toBe('My order')
})

test('a large count says that much waits, not how much', () => {
  expect([7, 999, 1000].map(count => countText(count))).toEqual(['7', '999', '999+'])
  expect(countText(100, 99)).toBe('99+')
})

test('sections of one page: an entry with a hash is current for its own alone', () => {
  const sections: NavItem[] = [{ label: 'Company', to: '/settings#company' }, { label: 'People', to: '/settings#people' }]
  expect(at('/settings#people', sections)).toBe('People')
  expect(at('/settings', sections)).toBeUndefined()
  expect(at('/settings#people', [{ label: 'Settings', to: '/settings' }, ...sections])).toBe('People')
  expect(at('/settings#printers', [{ label: 'Settings', to: '/settings' }, ...sections])).toBe('Settings')
})
