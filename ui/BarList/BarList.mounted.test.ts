// BarList mounted: sorted, with the shares of a whole, bars that never lie, and a word for nothing.
import { expect, test } from 'bun:test'
import { nextTick, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import BarList from './BarList.vue'

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
function show(props: Record<string, unknown>) {
  const view = mount(BarList as Component, () => ({ label: 'Orders by customer', items: [], ...props }))
  const rows = () => [...view.root.querySelectorAll<HTMLElement>('li')]
  return { ...view, rows, names: () => rows().map(row => text(row.querySelector('.ui-bar-list__name'))), shares: () => rows().map(row => text(row.querySelector('.ui-bar-list__share'))), bars: () => rows().map(row => row.querySelector<HTMLElement>('.ui-bar-list__bar > span')?.style) }
}
const items = [{ label: 'Weber', value: 20 }, { label: 'Lindner', value: 80 }, { label: 'Petersen', value: 50 }]

test('the largest comes first, in rows of one list with a name', () => {
  const view = show({ items })
  expect(view.names()).toEqual(['Lindner', 'Petersen', 'Weber'])
  expect(view.bars().map(style => style!.getPropertyValue('--long'))).toEqual(['100%', '62.5%', '25%'])
  expect(view.root.querySelector('ul')!.getAttribute('aria-label')).toBe('Orders by customer')
})

test('an order of their own stays', () => {
  expect(show({ items, order: 'given' }).names()).toEqual(['Weber', 'Lindner', 'Petersen'])
})

test('a list that is ruled off adds up to its last line, which leads to all of it', () => {
  const view = show({ items: [{ label: 'Germany', value: 60 }, { label: 'France', value: 15 }], total: 100, others: '7 others', whole: { label: 'All 9 countries', to: '/customers' } })
  const last = view.rows().at(-1)!
  expect(view.rows().map(row => text(row.querySelector('.ui-bar-list__value')))).toEqual(['60', '15', '25', '100'])
  expect(view.shares()).toEqual(['60%', '15%', '25%', '100%'])
  expect(last.querySelector('a')!.getAttribute('href')).toBe('/customers')
  expect(last.querySelector('.ui-bar-list__bar')).toBeNull()
})

test('shares are of the whole, not of the rows; what is not listed is the last row without a bar', () => {
  const view = show({ items, total: 200, others: '9 others' })
  expect(view.shares()).toEqual(['40%', '25%', '10%', '25%'])
  expect(view.names().at(-1)).toBe('9 others')
  expect(text(view.rows().at(-1)!.querySelector('.ui-bar-list__value'))).toBe('50')
  expect(view.bars().at(-1)).toBeUndefined()
})

test('without a total there is no share, and a total smaller than its parts brings none', () => {
  expect(show({ items }).shares()).toEqual([undefined, undefined, undefined])
  expect(show({ items, total: 100, others: 'Others' }).shares()).toEqual([undefined, undefined, undefined])
})

test('without a total nothing is left for the others, also when the parts are losses', () => {
  expect(show({ items: [{ label: 'Altmarkt', value: -10 }, { label: 'Kanalufer', value: -20 }], others: 'Other branches' }).names()).toEqual(['Altmarkt', 'Kanalufer'])
})

test('cents that do not add up in binary cost no share', () => {
  const view = show({ items: [{ label: 'Stamps', value: 0.1 }, { label: 'Paper', value: 0.2 }], total: 0.3, others: 'The rest' })
  expect(view.shares()).toEqual(['67%', '33%'])
  expect(view.names()).toEqual(['Paper', 'Stamps'])
})

test('what is left for the others is not known while a listed one is not', () => {
  const view = show({ items: [{ label: 'Germany', value: 60 }, { label: 'France', value: null }], total: 100, others: '7 others' })
  expect(view.rows().map(row => text(row.querySelector('.ui-bar-list__value')))).toEqual(['60', 'Not known yet', 'Not known yet'])
  expect(view.shares()).toEqual(['60%', undefined, undefined])
})

test('the one it is about is told apart without its colour, too', () => {
  const view = show({ items, highlight: 'Weber' })
  expect(view.rows().map(row => [row.getAttribute('aria-current'), row.hasAttribute('data-meant'), row.hasAttribute('data-quiet')])).toEqual([[null, false, true], [null, false, true], ['true', true, false]])
})

test('a small part is not 0% and a large one not 100%', () => {
  expect(show({ items: [{ label: 'A', value: 998 }, { label: 'B', value: 2 }], total: 1000 }).shares()).toEqual(['>99%', '<1%'])
})

test('nothing has no bar, a loss goes the other way from a common zero, not known is said', () => {
  const view = show({ items: [{ label: 'Up', value: 30 }, { label: 'None', value: 0 }, { label: 'Unknown', value: null }, { label: 'Down', value: -10 }] })
  expect(view.names()).toEqual(['Up', 'None', 'Down', 'Unknown'])
  const [up, none, down, unknown] = view.bars()
  expect([up!.getPropertyValue('--from'), up!.getPropertyValue('--long')]).toEqual(['25%', '75%'])
  expect(none!.getPropertyValue('--long')).toBe('0%')
  expect([down!.getPropertyValue('--from'), down!.getPropertyValue('--long')]).toEqual(['0%', '25%'])
  expect(unknown).toBeUndefined()
  expect(text(view.rows()[3]!.querySelector('.ui-bar-list__value'))).toBe('Not known yet')
})

test('the name of a row is its link; the bars are not read', () => {
  const view = show({ items: [{ label: 'Weber', value: 3, to: '/customers/7' }] })
  expect(view.root.querySelector('a')!.getAttribute('href')).toBe('/customers/7')
  expect(text(view.root.querySelector('a'))).toBe('Weber')
  expect(view.root.querySelector('.ui-bar-list__bar')!.getAttribute('aria-hidden')).toBe('true')
})

test('loading holds the place, a failure offers to try again, nothing is said', async () => {
  const waiting = show({ loading: true, rows: 3 })
  expect(waiting.root.querySelectorAll('.ui-bar-list__row')).toHaveLength(3)
  expect(waiting.root.querySelector('[aria-busy="true"]')).not.toBeNull()
  // What is there stays while it is read again.
  expect(show({ items, loading: true }).names()).toHaveLength(3)
  let again = 0
  const failed = show({ error: 'The orders could not be read.', onRetry: () => { again += 1 } })
  expect(text(failed.root.querySelector('[role="status"]'))).toBe('The orders could not be read. Retry')
  await new Promise(done => setTimeout(done, 5))
  expect(failed.root.querySelector('button')!.getAttribute('aria-label')).toBe('Retry: Orders by customer')
  failed.root.querySelector('button')!.click()
  await nextTick()
  expect(again).toBe(1)
  expect(text(show({}).root)).toBe('No data to show yet')
})

test('a later read that fails keeps the rows and says so under them; the first one says it alone', () => {
  const later = show({ items, error: 'Not updated since 08:52.' })
  expect(later.names()).toEqual(['Lindner', 'Petersen', 'Weber'])
  expect(text(later.root.querySelector('[role="status"]'))).toBe('Not updated since 08:52. Retry')
  const first = show({ error: 'The orders could not be read.', loading: true })
  expect([first.rows().length, first.root.querySelector('.ui-skeleton')]).toEqual([0, null])
  expect(first.root.querySelector('[data-action="retry"]')!.getAttribute('aria-busy')).toBe('true')
  expect(text(first.root)).not.toContain('No data')
})

test('Retry that goes leaves the focus in the list', async () => {
  const failed = ref(true)
  const { root } = mount(BarList as Component, () => ({ label: 'Orders by customer', items, error: failed.value ? 'Not updated since 08:52.' : undefined }))
  root.querySelector<HTMLElement>('[data-action="retry"]')!.focus()
  failed.value = false
  await nextTick()
  await nextTick()
  expect(document.activeElement).toBe(root.querySelector('.ui-bar-list'))
})
