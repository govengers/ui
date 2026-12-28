// Two versions against each other: the landlord changed five clauses, each with what it comes to, and
// what goes back begins with the change that is open.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { button, key, openView, press, said, submit, text, wide } from '../acting'

let narrow: () => void
beforeEach(() => { sessionStorage.clear(); narrow = wide() })
afterEach(() => narrow())

const changes = (root: ParentNode): string[] => [...root.querySelectorAll('.ui-diff-list__title')].map(text)
const dialog = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1)!

test('the clauses that differ, with what each comes to', async () => {
  const { root } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  expect(changes(root)).toEqual(['2 Rent', '3 Term', '4 Notice', '5 Option to extend', '7 Roof'])
  const list = text(root.querySelector('.ui-diff-list'))
  for (const comesTo of ['€736.00 more a month (+4.0%)', '2 years later', '6 months shorter']) expect(list).toContain(comesTo)
  expect(text(root.querySelector('.ui-diff'))).toContain('0 of 5 seen')
})

test('without versions in the address: the current one against the one before', async () => {
  const { root } = await openView('/documents/DOC-0988/compare')
  expect([...root.querySelectorAll('[name="from"], [name="to"]')].map((each) => each.getAttribute('aria-label')?.replace(/,.*/, ''))).toEqual(['Older version: Version 6', 'Newer version: Version 7'])
})

test('what was seen stays seen, also after another page', async () => {
  const { root, go } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  await key('n')
  await key('n')
  expect(text(root.querySelector('.ui-diff'))).toContain('2 of 5 seen')
  await go('/desk')
  await go('/documents/DOC-0412/compare?from=3&to=4')
  expect(text(root.querySelector('.ui-diff'))).toContain('2 of 5 seen')
})

test('sending back quotes the change that is open, and the document says so', async () => {
  const { root, router } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  for (const _ of [1, 2, 3]) await key('n')
  await key('r')
  expect(dialog().querySelector('textarea')!.value).toBe('4 Notice: twelve became six. ')
  await submit('dialog[open] form')
  expect(said()).toContain('went back to Marta Wieczorek')
  expect(router.currentRoute.value.name).toBe('document')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Sent back by you')
})

test('two older ones are only compared: nothing is decided about them', async () => {
  const { root } = await openView('/documents/DOC-0412/compare?from=1&to=2')
  expect(changes(root)).toEqual(['2 Rent', '3 Term'])
  expect(button('Send back', root)).toBeUndefined()
  await press(root.querySelector<HTMLElement>('.ui-page-header a'))
  expect(text(root.querySelector('h1'))).toBe('Lease Ostertor cold hall')
})

test('the same words, one version, no document', async () => {
  const { root, go } = await openView('/documents/DOC-0629/compare?from=4&to=5')
  expect(text(root.querySelector('.ui-diff'))).toContain('Version 4 and 5 say the same.')
  await go('/documents/DOC-1187/compare')
  expect(text(root)).toContain('There is only one version')
  await go('/documents/DOC-9999/compare')
  expect(text(root)).toContain('There is no document DOC-9999')
})
