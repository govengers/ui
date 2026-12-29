// Two versions against each other: the landlord changed five clauses, each with what it comes to, and
// what goes back begins with the change that is open.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { nextTick } from 'vue'
import { settle, until } from '../../../../../scripts/test/mount'
import { all, button, comes, key, openView, press, pushed, said, submit, text, wide } from '../acting'

let narrow: () => void
const under = document.elementFromPoint
beforeEach(() => {
  sessionStorage.clear()
  narrow = wide()
  // Nothing is laid out: the change that is looked at lies in sight.
  document.elementFromPoint = () => document.querySelector('[data-change][data-current]')
})
afterEach(() => { narrow(); document.elementFromPoint = under })

const changes = (root: ParentNode): string[] => [...root.querySelectorAll('.ui-diff-list__title')].map(text)
/** Long enough for a change to count as looked at. */
const looked = async (): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, 620)); await settle(4) }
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

test('it opens at the first change, so the line that stays at the top says which two and of what, and has both answers', async () => {
  const { root } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  const bar = root.querySelector('.ui-page-bar')!
  expect(text(bar.querySelector('.ui-page-bar__title'))).toBe('Version 3 to 4, Lease Ostertor cold hall')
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

test('a version that comes meanwhile does not take the place of the one that is read: it is said, and a reason begun for the old one is kept', async () => {
  const { root, router, engine } = await openView('/documents/DOC-0412/compare')
  expect(router.currentRoute.value.query).toMatchObject({ from: '3', to: '4' })
  await key('r')
  await comes(engine)
  expect(text(root.querySelector('[name="to"]'))).toStartWith('Newer version: Version 4')
  expect(button('Approve version 4', root)).toBeUndefined()
  expect(said()).toContain('Version 5 of Lease Ostertor cold hall has just come')
  await submit('dialog[open] form')
  expect(text(dialog())).toContain('has a version 5 by now')
  expect(dialog().querySelector('textarea')!.value).toStartWith('2 Rent')
  await press(button('Compare 4 and 5'))
  expect(router.currentRoute.value.query).toMatchObject({ from: '4', to: '5' })
})

test('a version that is not there is said, not quietly another one', async () => {
  const { root, router, engine } = await openView('/documents/DOC-0412/compare?from=3&to=9')
  expect(text(root)).toContain('This document has no version 9. These are versions 3 and 4.')
  // These two stay, like any other pair: the next one to come does not take the place of the one before the eyes.
  expect(router.currentRoute.value.query).toMatchObject({ from: '3', to: '4' })
  await comes(engine)
  expect(text(root)).toContain('This document has no version 9. These are versions 3 and 4.')
  expect(button('Compare 4 and 5')).toBeDefined()
  await press(button('Compare 4 and 5'))
  expect(text(root)).not.toContain('This document has no version 9.')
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
  await key('n')
  expect(at()).toBe('1 of 5')
  expect(router.currentRoute.value.query['change']).toBe('2.1')
})

test('somebody who comes back to the first change, having seen others, stands at the first one again', async () => {
  const { root, go, router } = await openView('/documents/DOC-0412/compare?from=3&to=4&change=7.2')
  await looked()
  await key('n')
  const { fullPath } = router.currentRoute.value
  await go('/desk')
  await go(fullPath)
  expect(text(root.querySelector('.ui-diff-steps'))).toBe('1 of 5')
})

test('a long passage that was rewritten says how it begins, and is not quoted by half', async () => {
  const { root } = await openView('/documents/DOC-0988/compare')
  expect(text(root.querySelector('.ui-diff-list__change'))).toMatch(/lorry yard.*car park.*…$/)
  await key('r')
  expect(document.querySelector<HTMLTextAreaElement>('[name="reason"]')!.value).toMatch(/^When the alarm sounds: version 7 now says “.*car park.*” $/)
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

test('what was seen stays seen, also after another page, and it goes on at what was not', async () => {
  const { root, go } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  await looked()
  await key('n')
  expect(text(root.querySelector('.ui-diff-steps'))).toBe('2 of 5')
  await looked()
  await go('/desk')
  await go('/documents/DOC-0412/compare?from=3&to=4')
  expect(text(root.querySelector('.ui-diff-steps'))).toBe('3 of 5')
  expect(all('.ui-diff-list__seen', root)).toHaveLength(2)
})

test('sending back quotes the change that is open, and the document says so', async () => {
  const { root, router } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  for (const _ of ['Term', 'Notice']) await key('n')
  await key('r')
  expect(dialog().querySelector('textarea')!.value).toBe('4 Notice: twelve months became six months. ')
  await submit('dialog[open] form')
  expect(said()).toContain('went back to Marta Wieczorek')
  expect(router.currentRoute.value.name).toBe('document')
  expect(text(root.querySelector('.ui-page-header'))).toContain('Sent back by you')
})

test('of a clause that came or went the reason says what it says, not that the clause is new', async () => {
  await openView('/documents/DOC-0412/compare?from=3&to=4&change=7.2')
  await key('r')
  expect(dialog().querySelector('textarea')!.value).toMatch(/^7 Roof: version 4 adds “The landlord may install solar modules.*written consent\.” $/)
  await press(button('Cancel', dialog()))
  await until(() => dialog() === undefined)
  await key('p')
  await key('r')
  await until(() => dialog() !== undefined)
  expect(dialog().querySelector('textarea')!.value).toMatch(/^5 Option to extend: version 4 no longer says “The tenant may extend.*” $/)
})

test('a refused approval is said where the button is, not over a text that has gone past', async () => {
  const { root, engine } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  const route = engine.context.tables.routes.find(({ document: of, state }) => of === 'DOC-0412' && state === 'open')!
  engine.context.update('routes', route.id, { version: 5 })
  await press(button('Approve version 4', root))
  expect(said()).toContain('Nothing was saved for Lease Ostertor cold hall')
})

test('while the approval is on its way nothing else is answered, and its refusal is said', async () => {
  const { root, engine } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  engine.context.update('routes', engine.context.tables.routes.find(({ document: of, state }) => of === 'DOC-0412' && state === 'open')!.id, { version: 5 })
  await new Promise((resolve) => setTimeout(resolve, 2))
  button('Approve version 4', root).click()
  await nextTick()
  expect((button('Send back', root) as HTMLButtonElement).disabled).toBe(true)
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }))
  await settle(12)
  expect(dialog()).toBeUndefined()
  expect(said()).toContain('has a version 5 by now')
})

test('a reason that is being written stays when the question is taken back, and says who did it', async () => {
  const { engine } = await openView('/documents/DOC-0412/compare?from=3&to=4')
  await key('r')
  const route = engine.context.tables.routes.find(({ document: of, state }) => of === 'DOC-0412' && state === 'open')!
  engine.context.update('routes', route.id, { state: 'withdrawn', finishedAt: engine.context.now() })
  engine.context.update('documents', 'DOC-0412', { state: 'draft' })
  await pushed(engine)
  expect(dialog().querySelector('textarea')!.value).toStartWith('2 Rent')
  await submit('dialog[open] form')
  expect(text(dialog())).toContain('Marta Wieczorek withdrew Lease Ostertor cold hall')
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
