// StatusTile mounted: what it says around the number, and where it leads.
import { expect, test } from 'bun:test'
import { h, nextTick, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import StatusTile from './StatusTile.vue'

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
const show = (props: Record<string, unknown>, slots = {}) => mount(StatusTile as Component, () => ({ label: 'Orders', value: 214, ...props }), slots).root

test('the number, what it was, and a word only when there is one', () => {
  const root = show({ compare: { value: 196, label: 'in November' }, better: 'more' })
  expect(text(root)).toBe('Orders21418 more than in November')
  expect(root.querySelector('.ui-badge')).toBeNull()
  expect(text(show({ value: 0.84, format: (value: number) => `${value * 100}%`, state: { tone: 'danger', label: 'Below 90%' } }).querySelector('.ui-badge'))).toBe('Below 90%')
})

test('with to the whole tile is one link named by its label, and it keeps its filter', () => {
  const root = show({ to: { path: '/orders', query: { tab: 'open' } } })
  const links = [...root.querySelectorAll('a')]
  expect(links.map(link => [link.getAttribute('aria-label'), link.getAttribute('href')])).toEqual([['Orders', '/orders?tab=open']])
  expect(show({}).querySelector('a')).toBeNull()
})

test('a value that is not known says why and is no zero', () => {
  expect(text(show({ value: null }))).toBe('OrdersNot known yet')
  expect(text(show({ value: null, missing: 'Only the management sees this' }))).toBe('OrdersOnly the management sees this')
  // What the number means is not said of a number that is missing.
  expect(text(show({ value: null, missing: 'This could not be loaded', note: 'Paid and shipped' }))).toBe('OrdersThis could not be loaded')
})

test('a word for the number and a note about it wait until there is one', () => {
  const state = { tone: 'danger', label: 'Below 90%' }
  expect(show({ value: null, state }).querySelector('.ui-badge')).toBeNull()
  expect(text(show({ value: null, loading: true, state, note: 'The oldest from Friday' }))).toBe('Orders')
})

test('a failed read says so and offers to try again; the last number stays with it', async () => {
  let again = 0
  const onRetry = () => { again += 1 }
  const root = show({ value: null, error: 'The orders could not be read.', state: { tone: 'danger', label: 'Late' }, onRetry })
  expect(text(root)).toBe('OrdersThe orders could not be read.RetryOrders: The orders could not be read.')
  // Said by name: five tiles may fail at once.
  expect(text(root.querySelector('.ui-status-tile__body > [role="status"]'))).toBe('Orders: The orders could not be read.')
  expect(root.querySelector('[data-action="retry"]')!.getAttribute('aria-label')).toBe('Retry: Orders')
  await new Promise(done => setTimeout(done, 5))
  root.querySelector<HTMLElement>('[data-action="retry"]')!.click()
  await nextTick()
  expect(again).toBe(1)
  expect(text(show({ error: 'Not updated since 08:52.', compare: { value: 196, label: 'in November' } }))).toBe('Orders214Not updated since 08:52.RetryOrders: Not updated since 08:52.')
})

test('while loading the line of the comparison and the course keep their places', () => {
  const root = show({ value: null, loading: true, compare: { value: 196, label: 'in November' } }, { default: () => h('i', 'course') })
  expect(root.querySelector('.ui-figure__waiting')).not.toBeNull()
  expect(root.querySelector('.ui-figure__foot')).not.toBeNull()
  expect(text(root.querySelector('.ui-status-tile__below'))).toBe('course')
})

test('a number that is there stays while it is read again', () => {
  const root = show({ loading: true, error: 'Not updated since 08:52.' })
  expect(text(root)).toBe('Orders214Not updated since 08:52.RetryOrders: Not updated since 08:52.')
  expect(root.querySelector('[data-action="retry"]')!.getAttribute('aria-busy')).toBe('true')
  expect(text(show({ value: null, loading: true, error: 'The orders could not be read.' }))).toBe('OrdersThe orders could not be read.RetryOrders: The orders could not be read.')
})

test('Retry that goes hands the focus to the link of its tile, else to the tile', async () => {
  for (const to of ['/orders', undefined]) {
    const failed = ref(true)
    const { root } = mount(StatusTile as Component, () => ({ label: 'Orders', value: 214, to, error: failed.value ? 'Not updated since 08:52.' : undefined }))
    root.querySelector<HTMLElement>('[data-action="retry"]')!.focus()
    failed.value = false
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(root.querySelector(to ? 'a' : '.ui-status-tile'))
  }
})
