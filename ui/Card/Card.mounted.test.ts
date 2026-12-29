// Card mounted: the title names the link and nothing else does, controls stay outside of it, and a
// card without a title still says what its link is.
import { expect, test } from 'bun:test'
import { h } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Button from '../Button/Button.vue'
import Card from './Card.vue'

function show(props: Record<string, unknown>, slots: Record<string, () => unknown> = {}) {
  const { root } = mount(Card, () => props, { default: () => h('p', 'Steel is up.'), ...slots })
  return { root, card: root.querySelector('.ui-card')!, links: root.querySelectorAll('a') }
}

test('the title has the level that fits the page, the root the element that was asked for', () => {
  const { root, card } = show({ title: 'Open invoices', description: '3 open', level: 3, as: 'section' })
  expect(card.tagName).toBe('SECTION')
  expect(root.querySelector('h3')?.textContent).toBe('Open invoices')
  expect(root.querySelector('h2')).toBeNull()
  expect(show({}).root.querySelector('.ui-card__header')).toBeNull()
})

test('a link card is one link, named by its title alone', () => {
  const { links, card } = show({ title: 'Crane way, hall 3', to: '/projects/7' })
  expect(card.tagName).toBe('DIV')
  expect(links).toHaveLength(1)
  expect(links[0]!.textContent).toBe('Crane way, hall 3')
  expect(links[0]!.getAttribute('href')).toBe('/projects/7')
  expect(links[0]!.closest('h2')).not.toBeNull()
})

test('a link card shows at rest that it opens, a plain one does not', () => {
  const sign = (props: Record<string, unknown>, slots = {}) => show(props, slots).root.querySelector('.ui-card__way')
  expect(sign({ title: 'Gate 2', to: '/projects/7' })).not.toBeNull()
  expect(sign({ title: 'Gate 2' })).toBeNull()
  expect(sign({ title: 'Gate 2', to: '/projects/7' }, { actions: () => h('button', 'Edit') })!.closest('h2')).not.toBeNull()
  expect(sign({ title: 'Gate 2' }, { actions: () => h('button', 'Edit') })).toBeNull()
  // A header of your own says it itself.
  expect(sign({ title: 'Gate 2', to: '/projects/7', label: 'Gate 2' }, { header: () => h('h3', 'Gate 2') })).toBeNull()
})

test('only the card of the address that is open is the current page, not all that differ by their query', async () => {
  const { root, router } = mount(() => ['waiting', 'failed'].map((open) => h(Card, { key: open, title: open, to: `/jobs?open=${open}` })))
  const current = () => [...root.querySelectorAll('a')].map((link) => link.getAttribute('aria-current'))
  await router.push('/jobs')
  await settle()
  expect(current()).toEqual([null, null])
  await router.push('/jobs?open=failed')
  await settle()
  expect(current()).toEqual([null, 'page'])
})

test('a Button in a link card is no part of the link and works', async () => {
  let watched = 0
  const { root, links } = show({ title: 'Crane way, hall 3', to: '/projects/7' }, { actions: () => h(Button, { label: 'Watch', onClick: () => watched++ }) })
  const button = root.querySelector('button')!
  expect(button.closest('a')).toBeNull()
  expect(links[0]!.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  await settle() // Vue drops a click of the millisecond in which its listener was attached
  button.click(); await settle()
  expect(watched).toBe(1)
})

test('without a title the link has the label, else the words of the body', () => {
  const named = show({ to: '/projects/7', label: 'Crane way' })
  expect(named.links).toHaveLength(1)
  expect(named.links[0]!.getAttribute('aria-label')).toBe('Crane way')
  const { root, links } = show({ to: '/projects/7' })
  expect(root.querySelector(`#${links[0]!.getAttribute('aria-labelledby')}`)?.textContent).toBe('Steel is up.')
  const picture = mount(() => h(Card, { to: '/plans/3' }, { media: () => h('img', { alt: 'Hall 3, ground floor' }) })).root
  expect(picture.querySelector(`#${picture.querySelector('a')!.getAttribute('aria-labelledby')} img`)?.getAttribute('alt')).toBe('Hall 3, ground floor')
  const own = show({ title: 'Not shown', to: '/projects/7', label: 'Crane way' }, { header: () => h('h3', 'Crane way'), actions: () => h('button', 'Edit') })
  // The Tab key comes to the card before it comes to what can be done with it, as with a title.
  expect(own.links[0]!.compareDocumentPosition(own.root.querySelector('button')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(own.links).toHaveLength(1)
  expect(own.root.textContent).not.toContain('Not shown')
})
