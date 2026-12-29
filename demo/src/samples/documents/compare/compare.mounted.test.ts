// Two versions against each other: the landlord changed five clauses, each with what it comes to, and
// what goes back begins with the change that is open.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { all, button, key, openView, press, said, submit, text, wide } from '../acting'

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
  // It opens at the first of them.
  expect(text(root.querySelector('.ui-diff__change[data-current]'))).toMatch(/18,400.*19,136/)
  expect(text(root.querySelector('.ui-diff-steps'))).toBe('1 of 5')
})

test('of a clause that went or came the list says what it says', async () => {
  const { root } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  const change = (title: string): string => text(all('.ui-diff-list__change', root).find((each) => text(each).startsWith(title)))
  expect(change('5 Option to extend')).toMatch(/Removed.*The tenant may/)
  // The condition stands in its second sentence.
  expect(change('7 Roof')).toMatch(/Added.*needs the tenant.s written consent\./)
})

test('it opens at the first change, so the line that stays at the top says of what, and has both answers', async () => {
  const { root } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  const bar = root.querySelector('.ui-page-bar')!
  expect(text(bar.querySelector('.ui-page-bar__title'))).toBe('Lease Ostertor cold hall: what changed')
  await press(button('Send back', bar))
  expect(text(dialog())).toContain('Send back Lease Ostertor cold hall')
})

test('on a phone both answers stand at the thumb, and the areas make room for them', async () => {
  narrow()
  narrow = wide(390)
  const { root } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  expect(all('[data-action="approveDocument"]', root)).toHaveLength(1)
  expect(all('.ui-action-bar .ui-button', root).map(text)).toEqual(['Send back', 'Approve version 4'])
  expect(root.querySelector('.ui-app-shell__tabs')).toBeNull()
  await press(button('Approve version 4', root))
  expect(said()).toContain('Lease Ostertor cold hall approved')
})

test('without versions in the address: the current one against the one before', async () => {
  // Read without its spaces: "Version 6", "2 Jun 2025, Henrik Aldag".
  const { root } = await openView('/documents/DOC-0988/compare')
  expect([...root.querySelectorAll('[name="from"], [name="to"]')].map((each) => text(each))).toEqual(['Older version: Version 62 Jun 2025, Henrik Aldag', 'Newer version: Version 77 Jan, Henrik Aldag'])
})

test('the older one stands first, whichever way round the address or a choice has them', async () => {
  const { root, router } = await openView('/documents/DOC-0412/compare?from=4&to=2')
  const sides = (): string[] => [...root.querySelectorAll('[name="from"], [name="to"]')].map((each) => text(each).slice(0, 24))
  expect(sides()).toEqual(['Older version: Version 2', 'Newer version: Version 4'])
  await press(root.querySelector<HTMLElement>('[name="to"]'))
  await press([...root.querySelectorAll<HTMLElement>('.ui-diff [role="option"]')].find((option) => text(option).startsWith('Version 1')))
  expect(router.currentRoute.value.query).toMatchObject({ from: '1', to: '2' })
  expect(sides()).toEqual(['Older version: Version 1', 'Newer version: Version 2'])
  await router.push('/documents/DOC-0412/compare?from=3&to=3')
  await settle(8)
  expect(sides()).toEqual(['Older version: Version 2', 'Newer version: Version 3'])
})

test('a change is in the address: a link leads to it, and the way back stands there again', async () => {
  const { root, router } = await openView('/documents/DOC-0412/compare?from=3&to=4&change=5')
  const at = (): string => text(root.querySelector('.ui-diff-steps'))
  expect(at()).toBe('4 of 5')
  await key('n')
  expect(at()).toBe('5 of 5')
  expect(router.currentRoute.value.query['change']).toBe('7.2')
  // The first one is where it opens anyway.
  await key('n')
  expect(at()).toBe('1 of 5')
  expect(router.currentRoute.value.query['change']).toBeUndefined()
})

test('a long passage that was rewritten says how it begins, and is not quoted by half', async () => {
  const { root } = await openView('/documents/DOC-0988/compare')
  expect(text(root.querySelector('.ui-diff-list__change'))).toMatch(/lorry yard.*car park.*…$/)
  await key('r')
  expect(document.querySelector<HTMLTextAreaElement>('[name="reason"]')!.value).toBe('When the alarm sounds was reworded. ')
})

test('another version is chosen over its page, and the one on the other page is no choice', async () => {
  const { root, router } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  await press(root.querySelector<HTMLElement>('[name="from"]'))
  const options = [...root.querySelectorAll<HTMLElement>('.ui-diff [role="option"]')]
  expect(options.map((option) => text(option).slice(0, 9))).toEqual(['Version 3', 'Version 2', 'Version 1'])
  await press(options[2])
  expect(router.currentRoute.value.query).toMatchObject({ from: '1', to: '4' })
  expect(text(root.querySelector('[name="from"]'))).toStartWith('Older version: Version 1')
  // The rent went up twice since the first one.
  expect(text(root.querySelector('.ui-diff-list'))).toContain('a month (+')
})

test('a comparison that could not be read offers to try again', async () => {
  const { root } = await openView('/documents/DOC-0412/compare', { show: 'error' })
  expect(text(root.querySelector('.ui-diff'))).toContain('Retry')
  expect(changes(root)).toEqual([])
})

test('what was seen stays seen, also after another page', async () => {
  const { root, go } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  await key('n')
  expect(text(root.querySelector('.ui-diff-steps'))).toBe('2 of 5')
  await go('/desk')
  await go('/documents/DOC-0412/compare?from=3&to=4')
  expect(text(root.querySelector('.ui-diff'))).toContain('2 of 5 seen')
})

test('sending back quotes the change that is open, and the document says so', async () => {
  const { root, router } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  for (const _ of ['Term', 'Notice']) await key('n')
  await key('r')
  expect(dialog().querySelector('textarea')!.value).toBe('4 Notice: twelve became six. ')
  await submit('dialog[open] form')
  expect(said()).toContain('went back to Marta Wieczorek')
  expect(router.currentRoute.value.name).toBe('document')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Sent back by you')
})

test('who has gone on while the approval is under way is not led away', async () => {
  const { root, router } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  button('Approve version 4', root).click()
  await router.push('/library')
  for (let turn = 0; turn < 50 && !said().includes('approved'); turn += 1) await settle(2)
  expect(said()).toContain('Lease Ostertor cold hall approved')
  expect(router.currentRoute.value.name).toBe('library')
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
