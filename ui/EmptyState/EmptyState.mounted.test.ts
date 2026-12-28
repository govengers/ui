// EmptyState mounted: each kind says something else, names what was searched, and only a failure
// speaks up by itself. Its Button takes it away, and the focus does not go with it.
import { expect, test } from 'bun:test'
import { h, ref } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import EmptyState from './EmptyState.vue'

function show(props: Record<string, unknown>, slots: Record<string, () => unknown> = {}) {
  const { root } = mount(EmptyState, () => props, slots)
  const part = (name: string) => root.querySelector(`.ui-empty-state__${name}`)
  return { root, part, title: part('title')?.textContent, text: part('description')?.textContent }
}

test('every kind has words of its own', () => {
  const titles = (['first-use', 'all-clear', 'filtered', 'no-access', 'failed', 'not-found'] as const).map(kind => show({ kind }).title)
  expect(titles).toEqual(['Nothing here yet', 'All done', 'No results', 'You are not allowed to see this', 'This could not be loaded', 'Not found'])
})

test('a search is named, with the filters that narrow it as well', () => {
  expect(show({ query: ' hansen ' })).toMatchObject({ title: 'Nothing matches “hansen”', text: 'Check the spelling, or try fewer words.' })
  expect(show({ query: 'hansen', filters: ['Overdue', 'Denmark'] })).toMatchObject({ title: 'Nothing matches “hansen”', text: 'Also set: Overdue and Denmark.' })
  expect(show({ filters: ['Overdue', 'Denmark', 'Over €500'] })).toMatchObject({ title: 'Nothing matches these filters', text: 'Set: Overdue, Denmark, and Over €500.' })
})

test('a long search is cut in the middle: its end is what tells it from the one before', () => {
  expect(show({ query: 'the invoice for the crane that was repaired in the second week of november' }).title).toBe('Nothing matches “the invoice for the crane that was rep…ond week of november”')
  expect(show({ query: 'x'.repeat(200) }).title).toBe(`Nothing matches “${'x'.repeat(38)}…${'x'.repeat(20)}”`)
})

test('beside a title of the application the general words stay away, its filters do not', () => {
  expect(show({ kind: 'failed', title: 'The bank did not answer' }).text).toBeUndefined()
  expect(show({ title: 'No open invoices match', filters: ['Overdue'] }).text).toBe('Set: Overdue.')
})

test('only a failure is an alert, and only a whole page has a heading', () => {
  expect(show({ kind: 'failed' }).root.querySelector('[role="alert"]')).not.toBeNull()
  // Its Button turns while it is tried again: that is nothing to read out.
  expect(show({ kind: 'failed' }, { action: () => h('button', 'Try again') }).part('action')!.getAttribute('aria-live')).toBe('off')
  expect(show({ kind: 'no-access' }).root.querySelector('[role]')).toBeNull()
  expect(show({ kind: 'not-found' }).root.querySelector('h1')).toBeNull()
  expect(show({ kind: 'not-found', page: true }).root.querySelector('h1')!.textContent).toBe('Not found')
})

test('an example can neither be pressed nor read out', () => {
  const { part } = show({ kind: 'first-use' }, { preview: () => h('button', 'Rent') })
  expect(part('preview')!.hasAttribute('inert')).toBe(true)
  expect(part('preview')!.getAttribute('aria-hidden')).toBe('true')
})

test('the next step takes the place of the last one, and its focus', async () => {
  const query = ref('hansen')
  const { root } = mount(EmptyState, () => ({ query: query.value, filters: ['Denmark'] }), {
    action: () => query.value ? h('button', { key: 1, onClick: () => (query.value = '') }, 'Clear search') : h('button', { key: 2 }, 'Clear filters'),
  })
  await settle()
  root.querySelector('button')!.focus()
  root.querySelector('button')!.click()
  await settle()
  expect(document.activeElement!.textContent).toBe('Clear filters')
})

test('its Button takes it away: the focus goes to what is back, not to the page', async () => {
  const cleared = ref(false)
  const { root } = mount(() => h('main', [
    h('button', 'New invoice'),
    cleared.value ? h('ul', [h('li', [h('a', { href: '#1' }, '2026-0417')])]) : h(EmptyState, { query: 'hansen' }, { action: () => h('button', { onClick: () => (cleared.value = true) }, 'Clear search') }),
  ]))
  await settle()
  const button = root.querySelector<HTMLButtonElement>('.ui-empty-state button')!
  button.focus()
  button.click()
  await settle()
  expect(root.querySelector('.ui-empty-state')).toBeNull()
  expect(document.activeElement!.textContent).toBe('2026-0417')
})
