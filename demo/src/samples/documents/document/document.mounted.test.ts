// A document as Ines reads it: what waits for her opens with the question, everything else with what it
// is. Values, versions and notes are tied to their place on the page, and every change can be taken back.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { nextTick } from 'vue'
import { settle } from '../../../../../scripts/test/mount'
import { Refusal } from '../../../fake/query'
import { all, button, comes, key, marked, openView, press, said, sized, submit, text, wide, write } from '../acting'
import { reads } from '../world/reads'

let narrow: () => void
beforeEach(() => { narrow = wide() })
afterEach(() => narrow())

const panel = (root: ParentNode): HTMLElement => root.querySelector('#document-panel')!
const tab = (root: ParentNode, label: string): HTMLElement => [...root.querySelectorAll<HTMLElement>('[role="tab"]')].find((each) => text(each).startsWith(label))!
const chosen = (root: ParentNode): string => text(root.querySelector('[role="tab"][aria-selected="true"]'))
const value = (root: ParentNode, label: string): HTMLElement => [...root.querySelectorAll('.ui-description-list__row')].find((row) => text(row.querySelector('dt')) === label)!.querySelector('dd')!
const dialog = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1)!
const row = (root: ParentNode, name: string): HTMLElement => [...root.querySelectorAll<HTMLElement>('.ui-item-list button, .ui-item-list a')].find((each) => text(each).startsWith(name))!
/** The PageViewer tells where a press on a page was in shares of it: without a layout they are what the box says. */
const page = { left: 0, top: 0, width: 800, height: 1000, right: 800, bottom: 1000, x: 0, y: 0, toJSON: () => null } as DOMRect

describe('what waits for me', () => {
  test('opens with the question, and the answer moves it on without leaving the page', async () => {
    const { root } = await openView('/documents/DOC-0412')
    expect(text(root.querySelector('h1'))).toBe('Lease Ostertor cold hall')
    expect(text(root.querySelector('.ui-page-header'))).toContain('Waits for you, due 20 Jan')
    // Amber waits for whoever looks at it; at a colleague it is on its way.
    const tone = (): string | undefined => root.querySelector<HTMLElement>('.ui-page-header .ui-badge')?.dataset['variant']
    expect(tone()).toBe('warning')
    expect(chosen(root)).toBe('Approval')
    expect(text(panel(root))).toContain('Rent 18,400.00 19,136.00 EUR')
    expect(text(panel(root))).toContain('€736.00 more a month (+4.0%)')
    await key('a')
    expect(said()).toContain('Lease Ostertor cold hall approved, Marta Wieczorek decides next')
    expect(text(root.querySelector('.ui-page-header'))).toContain('Waits for Marta Wieczorek, due 20 Jan')
    expect(tone()).toBe('info')
    expect(chosen(root)).toBe('Approval')
    await press(button('Undo'))
    expect(text(root.querySelector('.ui-page-header'))).toContain('Waits for you')
  })
  test('goes back with a reason', async () => {
    const { root } = await openView('/documents/DOC-0412')
    // Two answers, and what else can be done is in the menu.
    expect(all('.ui-page-header [data-fit="action"], .ui-page-header [data-fit="primary"]', root).map(text)).toEqual(['Send back', 'Approve'])
    await press(button('Send back', root))
    await write('reason', 'The option has to stay.', dialog())
    await submit('dialog[open] form')
    expect(text(root.querySelector('.ui-page-header'))).toContain('Sent back by you')
  })
})

describe('the details', () => {
  test('stay as they are while somebody decides', async () => {
    const { root } = await openView('/documents/DOC-0412?tab=details')
    expect(text(value(root, 'Rent a month'))).toContain('€19,136.00')
    expect(text(panel(root))).toContain('It is in approval, so nothing changes here until it is decided.')
    expect(panel(root).querySelectorAll('[data-part="edit"]')).toHaveLength(0)
  })
  test('are changed where they stand; the old value stays in what happened, and Undo brings it back', async () => {
    const { root, engine } = await openView('/documents/DOC-1167?tab=details')
    const { title } = engine.context.shown('documents', 'DOC-1167')
    await press(value(root, 'Paper original').querySelector<HTMLElement>('[data-part="edit"]'))
    await write('paperCopy', 'binder 27-02', panel(root))
    await submit('.ui-description-editor')
    expect(said()).toContain(`Paper original of ${title} changed`)
    expect(engine.context.shown('documents', 'DOC-1167').paperCopy).toBe('binder 27-02')
    await press(tab(root, 'Activity'))
    expect(text(panel(root))).toContain('made a change')
    expect(text(panel(root))).toContain('binder 27-02')
    await press(button('Undo'))
    expect(engine.context.shown('documents', 'DOC-1167').paperCopy).not.toBe('binder 27-02')
  })
})

describe('a value and its place on the page', () => {
  test('whom a contract is with lights where the contract names both, also while nothing can be changed', async () => {
    const lay = sized()
    const { root, go } = await openView('/documents/DOC-0412?tab=details')
    await press(value(root, 'Landlord').querySelector<HTMLElement>('button'))
    expect(marked(root, '[data-lit]')).toEqual(['from'])
    expect(text(root.querySelector('[data-mark="from"]'))).toContain('Tessmer Property KG')
    await go('/documents/DOC-1190?tab=details')
    expect(text(root.querySelector('[data-mark="with"]'))).toContain(text(value(root, 'Customer').querySelector('.value')).split('.')[0]!)
    lay()
  })
  test('a press on the page leads to its entry, also when another tab is open', async () => {
    const lay = sized('2.1')
    const { root } = await openView('/documents/DOC-0412?tab=activity')
    root.querySelector('.ui-page-sheet')!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 400, clientY: 500 }))
    await settle(8)
    lay()
    expect(chosen(root)).toBe('Details')
    expect(text(document.activeElement)).toStartWith('€19,136.00')
  })
  test('a document on the desk is filed there: its folder is no value to change', async () => {
    const { root } = await openView('/documents/DOC-1191?tab=details')
    expect(value(root, 'Folder').querySelector('[data-part="edit"]')).toBeNull()
    expect(value(root, 'Date').querySelector('[data-part="edit"]')).not.toBeNull()
  })
})

describe('the versions', () => {
  test('are named by the number of the current one, also when the archive holds only some', async () => {
    const { root } = await openView('/documents/DOC-0629?version=4')
    expect(text(root)).toContain('Version 4 of 5, not the current one.')
  })
  test('while an older one is on the screen the answer says which one it is about', async () => {
    const { root } = await openView('/documents/DOC-0412?version=3')
    expect(button('Approve', root)).toBeUndefined()
    // A letter answers for what is on the screen, and that is another version.
    await key('a')
    expect(said()).toBe('')
    await press(button('Approve version 4', root))
    expect(said()).toContain('Lease Ostertor cold hall approved')
  })
  test('a place that the question names is one of the current version: that one comes up with it', async () => {
    const { root, router } = await openView('/documents/DOC-0412?version=3&tab=approval')
    await press(all('.place', panel(root)).find((each) => text(each).startsWith('Rent')))
    await settle(12)
    expect(router.currentRoute.value.query['version']).toBeUndefined()
    expect(text(panel(root).querySelector('.place[data-lit]'))).toStartWith('Rent')
  })
  test('an older one shows its page, its values and what has changed since', async () => {
    const { root, router } = await openView('/documents/DOC-0412?tab=versions')
    expect(tab(root, 'Versions').textContent).toContain('4')
    await press(row(root, 'Version 3'))
    expect(router.currentRoute.value.query['version']).toBe('3')
    expect(text(root)).toContain('Version 3 of 4, not the current one. 5 things have changed since.')
    // The list goes on below the chosen one, so what is said about it carries its name.
    expect(text(panel(root).querySelector('h3'))).toBe('Version 3')
    await press(tab(root, 'Details'))
    expect(text(value(root, 'Rent a month'))).toContain('€18,400.00')
    expect(text(value(root, 'Runs until'))).toContain('31 Mar 2030')
    await press(button('Show version 4', root))
    expect(router.currentRoute.value.query['version']).toBeUndefined()
  })
  test('of the signed one stands the day it ends, not the one it began on', async () => {
    const { root } = await openView('/documents/DOC-0412?version=1&tab=details')
    expect(text(value(root, 'Runs until'))).toContain('31 Mar 2027')
    expect(text(value(root, 'Rent a month'))).toContain('€17,650.00')
    expect(text(value(root, 'Notice'))).toContain('twelve months')
  })
  test('one that comes meanwhile does not take the place of the one that is read, and nobody answers for it unseen', async () => {
    const { root, engine } = await openView('/documents/DOC-0412')
    await press(button('Share', root) ?? button('More', root))
    if (dialog() === undefined) await press(button('Share'))
    await comes(engine)
    await write('forWhom', 'Kanzlei Osterkamp', dialog())
    await submit('dialog[open] form')
    expect(engine.context.tables.shares.at(-1)!.documents).toEqual([{ id: 'DOC-0412', version: 4 }])
    await press(button('Done', dialog()))
    expect(text(root)).toContain('Version 5 has come while you were reading version 4.')
    expect([button('Approve', root), button('Approve version 5', root), button('Send back', root)]).toEqual([undefined, undefined, undefined] as never)
    await key('a')
    expect(engine.context.shown('documents', 'DOC-0412').waitingFor).toContain('Ines Kollmar')
    await press(button('Show version 5', root))
    expect(text(root)).not.toContain('has come while you were reading')
    expect(button('Approve', root)).toBeDefined()
  })
  test('the facts of a file that nobody has read are called what they are: those of the version before', async () => {
    const { root, engine } = await openView('/documents/DOC-0412?tab=details')
    await comes(engine, null)
    // The one that is read has its own.
    expect(text(panel(root))).not.toContain('nobody has read')
    await press(button('Show version 5', root))
    expect(text(panel(root))).toContain('Version 5 came as a file that nobody has read. These values are from version 4')
    await press(tab(root, 'Versions'))
    await press(row(root, 'Version 3'))
    await press(tab(root, 'Details'))
    expect(text(value(root, 'Rent a month'))).toContain('€18,400.00')
  })
  test('before it is known what an older one says, nothing else is said in its name', async () => {
    const { changes } = reads
    ;(reads as { changes: unknown }).changes = () => { throw new Refusal('internal') }
    const { root } = await openView('/documents/DOC-0412?version=1&tab=details')
    expect(text(panel(root))).not.toContain('19,136')
    expect(text(panel(root))).toContain('What version 1 says could not be loaded.')
    ;(reads as { changes: unknown }).changes = changes
    await press(button('Retry', panel(root)))
    expect(text(value(root, 'Rent a month'))).toContain('€17,650.00')
  })
  test('the one on the screen is the one that is shared, and the button says so', async () => {
    const { root, engine } = await openView('/documents/DOC-0412?version=1')
    expect(button('Share', root)).toBeUndefined()
    await press(button('Share version 1', root) ?? button('More', root))
    if (dialog() === undefined) await press(button('Share version 1'))
    expect(text(dialog())).toContain('Share version 1 of Lease Ostertor cold hall')
    await write('forWhom', 'Kanzlei Osterkamp', dialog())
    await submit('dialog[open] form')
    expect(engine.context.tables.shares.at(-1)!.documents).toEqual([{ id: 'DOC-0412', version: 1 }])
  })
  test('what was taken out has no place on the page: its line leads to the comparison, at that change', async () => {
    const { root, router } = await openView('/documents/DOC-0412?tab=versions')
    await press(all('a', panel(root)).find((each) => text(each).startsWith('Option to extend')))
    expect(router.currentRoute.value.fullPath).toBe('/documents/DOC-0412/compare?from=3&to=4&change=5')
  })
  test('V opens them, C compares with the one before', async () => {
    const { root, router } = await openView('/documents/DOC-0412')
    await key('v')
    expect(chosen(root)).toBe('Versions 4')
    await key('c')
    expect(router.currentRoute.value.fullPath).toStartWith('/documents/DOC-0412/compare?from=3&to=4')
  })
  test('an older one becomes the current one as a copy on top', async () => {
    const { root, engine } = await openView('/documents/DOC-0629?tab=versions')
    const { version } = engine.context.shown('documents', 'DOC-0629')
    await press(row(root, 'Version 4'))
    button('Make current', root).click()
    await press(button('Make current', root))
    expect(engine.context.shown('documents', 'DOC-0629').version).toBe(version + 1)
    expect(text(row(root, `Version ${version + 1}`))).toContain('Version 4 once more')
    await press(button('Undo'))
    expect(engine.context.shown('documents', 'DOC-0629').version).toBe(version)
  })
  test('a new one says beforehand that the approval begins again', async () => {
    const { root } = await openView('/documents/DOC-0412')
    await press(button('New version', root))
    expect(text(dialog())).toContain('The approval begins again, with you, Henrik Aldag and Marta Wieczorek.')
    await submit('dialog[open] form')
    expect(dialog().querySelectorAll('[role="alert"], .ui-field__error').length).toBeGreaterThan(0)
  })
})

describe('the version that counts', () => {
  test('of a lease in negotiation is the signed one: its head says so and leads to its page', async () => {
    const { root, router } = await openView('/documents/DOC-0412')
    const head = root.querySelector('.ui-page-header')!
    expect(text(head)).toContain('Version 1 is in force until 31 Mar 2027. Version 4 is not agreed yet.')
    await press(button('Version 1', head))
    expect(router.currentRoute.value.query).toMatchObject({ tab: 'versions', version: '1' })
    expect(text(root)).toContain('Version 1 of 4, the one in force.')
    expect(all('.ui-item', panel(root)).filter((each) => text(each).includes('In force')).map((each) => text(each).slice(0, 9))).toEqual(['Version 1'])
  })
  test('of an instruction stays the approved one until the new one is approved, too', async () => {
    const { root, engine } = await openView('/documents/DOC-0988')
    expect(text(root.querySelector('.ui-page-header'))).toContain('Version 6 is in force until version 7 is approved.')
    await key('a')
    expect(engine.context.shown('documents', 'DOC-0988').inForce).toBe(engine.context.shown('documents', 'DOC-0988').state === 'approved' ? null : 6)
  })
  test('is not mentioned where it is the current one', async () => {
    const { root } = await openView('/documents/DOC-0629')
    expect(text(root.querySelector('.ui-page-header'))).not.toContain('in force')
  })
})

describe('notes', () => {
  test('pin and entry carry the same number, and a settled one steps back', async () => {
    const { root } = await openView('/documents/DOC-0412?tab=activity')
    expect(text(root.querySelector('.ui-marks__pin'))).toContain('2')
    expect(text(panel(root).querySelector('.pin'))).toStartWith('2')
    await press(button('Settle', panel(root)))
    expect(said()).toContain('Note 2 settled')
    expect(root.querySelector('.ui-marks__pin')!.hasAttribute('data-done')).toBe(true)
    await press(button('Undo'))
    expect(root.querySelector('.ui-marks__pin')!.hasAttribute('data-done')).toBe(false)
  })
  test('N, a press on the page, a sentence: the focus ends on the new entry', async () => {
    const { root, engine } = await openView('/documents/DOC-0412')
    await key('n')
    // Who types before the place is chosen writes nothing yet, and approves nothing either.
    await key('a')
    expect(engine.context.shown('documents', 'DOC-0412').waitingFor).toBe('Ines Kollmar')
    Range.prototype.getBoundingClientRect = () => page
    const sheet = root.querySelector<HTMLElement>('.ui-page-sheet')!
    sheet.getBoundingClientRect = () => page
    sheet.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 400, clientY: 500 }))
    await settle(8)
    expect(document.activeElement?.getAttribute('name')).toBe('text')
    // With something written Escape does not take it away, nor does a look at another tab.
    await write('text', 'Four of the docks have no leveller.')
    await key('Escape')
    expect(document.querySelector('[name="text"]')).toBeTruthy()
    await press(tab(root, 'Details'))
    await press(tab(root, 'Activity'))
    expect(document.querySelector<HTMLTextAreaElement>('[name="text"]')!.value).toBe('Four of the docks have no leveller.')
    await submit('.note form')
    expect(engine.context.tables.notes.at(-1)).toMatchObject({ document: 'DOC-0412', version: 4, page: 1, x: 0.5, y: 0.5, text: 'Four of the docks have no leveller.' })
    expect(document.querySelector('[name="text"]')).toBeNull()
    expect(text(document.activeElement)).toStartWith('3')
  })
  test('while it is sent nothing can be added to it that would be lost', async () => {
    const { root } = await openView('/documents/DOC-0412')
    await key('n')
    Range.prototype.getBoundingClientRect = () => page
    const sheet = root.querySelector<HTMLElement>('.ui-page-sheet')!
    sheet.getBoundingClientRect = () => page
    sheet.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 400, clientY: 500 }))
    await settle(8)
    await write('text', 'Four of the docks have no leveller.')
    document.querySelector('.note form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await nextTick()
    await nextTick()
    expect(document.querySelector<HTMLTextAreaElement>('[name="text"]')!.readOnly).toBe(true)
    await settle(8)
    expect(document.querySelector('[name="text"]')).toBeNull()
  })
  test('one that is begun belongs to the version it was put on', async () => {
    const { root } = await openView('/documents/DOC-0412?version=3')
    const put = async (): Promise<void> => {
      await key('n')
      Range.prototype.getBoundingClientRect = () => page
      const sheet = root.querySelector<HTMLElement>('.ui-page-sheet')!
      sheet.getBoundingClientRect = () => page
      sheet.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 400, clientY: 500 }))
      await settle(8)
    }
    const field = (): HTMLTextAreaElement | null => document.querySelector<HTMLTextAreaElement>('[name="text"]')
    await put()
    await write('text', 'About the third one.')
    await press(button('Show version 4', root))
    expect(field()).toBeNull()
    await put()
    expect(field()!.value).toBe('')
    await press(tab(root, 'Versions'))
    await press(row(root, 'Version 3'))
    await press(tab(root, 'Activity'))
    expect(field()!.value).toBe('About the third one.')
  })
  test('a link to one opens its version', async () => {
    const { root } = await openView('/documents/DOC-0412?tab=activity&note=note-2&version=3')
    expect(text(root)).toContain('Version 3 of 4')
    expect(root.querySelector('.ui-marks__pin')!.hasAttribute('data-lit')).toBe(true)
  })
})

test('nobody was asked yet: asking puts the route in its place', async () => {
  const { root } = await openView('/documents/DOC-0059?tab=approval')
  expect(text(panel(root))).toContain('Nobody has been asked')
  await press(button('Ask for approval', panel(root)))
  expect(text(dialog())).toContain('Who decides')
})

test('in the trash it can still be read, and comes back; one that does not exist says so', async () => {
  const { root, go } = await openView('/documents/DOC-1110')
  expect(text(root)).toContain('In the trash since')
  await press(button('Restore', root))
  expect(text(root)).not.toContain('In the trash since')
  await go('/documents/DOC-9999')
  expect(text(root)).toContain('There is no document DOC-9999')
})

test('a read that failed says so in the place of the document, and Retry brings it', async () => {
  const { root, engine } = await openView('/documents/DOC-0412', { show: 'error' })
  const page = root.querySelector<HTMLElement>('[data-page="document"]')!
  expect(text(page)).toContain('The document did not load')
  expect(page.querySelector('.document')).toBeNull()
  engine.show('normal')
  await press(button('Retry', page))
  expect(text(root.querySelector('h1'))).toBe('Lease Ostertor cold hall')
})

test('the way up is the folder it lies in, and the desk while it has none', async () => {
  const { root, go, router } = await openView('/documents/DOC-0412')
  const up = (): string[] => [...root.querySelectorAll('.ui-page-header__up a')].map(text)
  expect(up()).toEqual(['Library', 'Contracts', 'Leases'])
  await go('/documents/DOC-1191')
  expect(up()).toEqual(['Desk'])
  await press(root.querySelector<HTMLElement>('.ui-page-header__up a'))
  expect(router.currentRoute.value.name).toBe('desk')
})
