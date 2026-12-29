// The library as a person puts it in order: a folder, a document beside the list, moved, tagged, thrown
// away and brought back, a folder made and named, and one that stays closed.
import { describe, expect, spyOn, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { all, button, key, openView, press, pushed, said as toast, submit, text, wide, write as fill, type Open } from '../acting'

const open = (path = '/library', options: Parameters<typeof openView>[1] = {}): Promise<Open> => openView(path, options)
const rows = (): string[] => all('.ui-table__row .words').map(text)
const row = (name: string): HTMLElement => all('.ui-table__row').find((each) => text(each.querySelector('.words')) === name)!
const folder = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-row="${id}"]`)!
const count = (id: string): string => text(folder(id).querySelector('.ui-tree-row__count'))
const beside = (): string => text(document.querySelector('[data-pane="side"] h2'))
const title = (): string => text(document.querySelector('h1'))
/** Into whatever has the focus. */
async function write(value: string): Promise<void> {
  const field = document.activeElement as HTMLInputElement
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
}
const option = (name: string): HTMLElement => all('[role="option"]').find((each) => text(each).startsWith(name))!

describe('the way through the folders', () => {
  test('all documents, the first one beside them, and the folders with what is in them', async () => {
    const { engine } = await open()
    expect(title()).toBe('All documents')
    expect(count('all')).toBe(String(engine.context.rows('documents').filter(({ folder: where, trashedAt }) => where !== null && trashedAt === null).length))
    expect(rows()).toHaveLength(50)
    expect(beside()).toBe(rows()[0]!)
    expect(text(row('Lighting hall 2'))).toContain('Waits for Marta')
    expect(text(row('Invoice RE-27-0118'))).toContain('Waits for you')
  })
  test('a folder is in the address, and the way up stands over its name', async () => {
    const { router } = await open()
    await press(folder('leases'))
    expect(router.currentRoute.value.path).toBe('/library/leases')
    expect(title()).toBe('Leases')
    expect(all('.ui-breadcrumb a').map(text)).toEqual(['Library', 'Contracts'])
    expect(rows()).toHaveLength(3)
    // A folder of contracts says until when, not how much.
    expect(all('thead th').map(text)).toContain('Runs until')
    expect(all('thead th').map(text)).not.toContain('Amount')
  })
  test('the arrows go through the rows and the document beside follows, in the address, too', async () => {
    const { router } = await open('/library/offers')
    const [, second] = rows()
    all('.ui-table__row')[0]!.focus()
    await key('ArrowDown')
    expect(beside()).toBe(second!)
    expect(router.currentRoute.value.query['item']).toBe(row(second!).dataset['key'])
  })
  test('before the first rows the place of the preview is kept, so that nothing moves when they come', async () => {
    await open('/library', { show: 'loading' })
    expect(text(document.querySelector('[data-pane="side"] h2'))).toBe('Preview')
    expect(document.querySelector('[data-pane="side"] [data-shape="rect"]')).not.toBeNull()
  })
  test('the list is asked for once, not again when the folders say which of them are closed', async () => {
    const { engine, go } = await open('/desk')
    const send = spyOn(engine.WebSocket.prototype, 'send')
    await go('/library')
    const asked = send.mock.calls.map(([frame]) => JSON.parse(frame as string) as { target?: string }).filter(({ target }) => target === 'documents')
    expect(asked).toHaveLength(1)
    expect(rows()).toHaveLength(50)
  })
  test('until its name is known a folder is not called by that of the library', async () => {
    await open('/library/leases', { show: 'loading' })
    expect(document.querySelector('.ui-page-header')!.getAttribute('aria-busy')).toBe('true')
    expect(title()).not.toContain('Library')
    expect(document.querySelector('.ui-table input[type="search"]')!.getAttribute('aria-label')).toBe('Search')
  })
  test('without rows after a failure there is no preview', async () => {
    await open('/library', { show: 'error' })
    expect(document.querySelector('[data-pane="side"]:not([inert])')).toBeNull()
  })
  test('as pages an end is told from the day of the paper', async () => {
    await open('/library/leases?view=pages')
    expect(text(row('Lease Ostertor cold hall'))).toContain('until 31 Mar 2027')
  })
  test('where the table is too narrow for the column, how a document stands is under its name, and when a lease ends stays a column', async () => {
    const restore = wide(664)
    try {
      const { go } = await open('/library/invoices-2026')
      const heads = (): string[] => all('thead th').map(text)
      expect(heads()).not.toContain('State')
      expect(text(row('Electricity November 2026').querySelector('.lines'))).toBe('Electricity November 2026Back with Jonas')
      await go('/library/leases')
      expect(heads()).toContain('Runs until')
      expect(text(row('Lease Ostertor cold hall').querySelector('.lines'))).toContain('Waits for you')
      expect(row('Lease Ostertor cold hall').querySelector('.standing')!.getAttribute('data-tone')).toBe('warning')
      // Nothing is pushed out of the trash: where a document lay says the preview.
      await go('/library/trash')
      expect(heads()).toEqual(['Select all', 'Name', 'From', 'In the trash since', 'Actions'])
    } finally { restore() }
  })
  test('on a phone the day of a contract and the day it ends say which is which', async () => {
    const restore = wide(390)
    try {
      await open('/library/leases')
      expect(text(row('Lease Ostertor cold hall'))).toContain('until 31 Mar 2027')
      expect(text(row('Lease Ostertor cold hall'))).toContain('dated 7 Jan 2027')
    } finally { restore() }
  })
  test('beside a lease in negotiation stands the version that counts, and not the folder that is open', async () => {
    const { go } = await open('/library/leases?item=DOC-0412')
    const facts = (): string[] => all('[data-pane="side"] dt').map(text)
    expect(text(document.querySelector('[data-pane="side"]'))).toContain('Version 1, until 31 Mar 2027')
    expect(facts()).toContain('In force')
    expect(facts()).not.toContain('Runs until')
    expect(facts()).not.toContain('Folder')
    await go('/library/contracts?item=DOC-0412')
    expect(facts()).toContain('Folder')
  })
  test('a folder that gets the same papers every month says which one is missing, until it is filed', async () => {
    const { engine } = await open('/library/invoices-2026')
    const head = (): string => text(document.querySelector('.ui-page-header__subtitle'))
    expect(head()).toBe('Electricity December 2026 is still missing. It lies on your desk.')
    await engine.fetch('/api/v1/calls/fileDocument?id=DOC-1189', { method: 'POST', body: JSON.stringify({ type: 'invoice', folder: 'invoices-2026', partner: 'cityworks', date: '2026-12-31', amount: 4_185_631 }) })
    await settle(12)
    expect(head()).toBe('')
  })
  test('of several that are missing the one on the desk is called by its name', async () => {
    const { engine } = await open('/library/invoices-2026')
    for (const month of ['July 2026', 'August 2026']) engine.context.update('documents', engine.context.tables.documents.find(({ title: name }) => name === `Electricity ${month}`)!.id, { title: `Current ${month}` })
    await pushed(engine)
    expect(text(document.querySelector('.ui-page-header__subtitle'))).toBe('3 papers are still missing, the oldest is Electricity July 2026. Electricity December 2026 lies on your desk.')
  })
  test('one that was filed in the wrong folder is not simply there: the folder of its year says where it lies', async () => {
    const { engine } = await open('/library/invoices-2026')
    const november = engine.context.tables.documents.find(({ title: name }) => name === 'Electricity November 2026')!.id
    await engine.fetch('/api/v1/calls/moveDocuments', { method: 'POST', body: JSON.stringify({ documents: [november], folder: 'offers' }) })
    await settle(12)
    const head = document.querySelector('.ui-page-header__subtitle')!
    expect(text(head)).toBe('Electricity December 2026 is still missing. It lies on your desk. Electricity November 2026 is filed in Contracts / Offers.')
    expect(all('a', head).at(-1)!.getAttribute('href')).toEndWith(`/library/offers?item=${november}`)
  })
  test('what a search takes out of the list does not stay beside it; what a link opened stays', async () => {
    const { router } = await open('/library/offers')
    const [, second, third] = rows()
    await press(row(second!))
    expect(beside()).toBe(second!)
    document.querySelector<HTMLInputElement>('[type="search"]')!.focus()
    await write(third!)
    await new Promise((resolve) => setTimeout(resolve, 400))
    await settle(12)
    expect(rows()).not.toContain(second!)
    expect(beside()).toBe(rows()[0]!)
    expect(router.currentRoute.value.query['item']).toBeUndefined()
  })
  test('a folder that is not there says so', async () => {
    await open('/library/nowhere')
    expect(text(document.querySelector('[data-pane="main"]'))).toContain('There is no such folder')
  })
})

describe('putting in order', () => {
  test('a key pressed among the folders is not meant for the document beside the list', async () => {
    const { engine } = await open('/library/offers')
    const trashed = (): number => engine.context.tables.documents.filter(({ trashedAt }) => trashedAt !== null).length
    const before = trashed()
    folder('offers').focus()
    await key('Delete')
    await key('m')
    expect(trashed()).toBe(before)
    expect(option('Suppliers')).toBeUndefined()
    all('.ui-table__row').find((each) => text(each).includes('Offer'))!.focus()
    await key('m')
    expect(option('Suppliers')).toBeDefined()
  })
  test('on a closed folder a key does nothing to the documents of the one before', async () => {
    const { engine, go } = await open('/library/offers')
    const trashed = (): number => engine.context.tables.documents.filter(({ trashedAt }) => trashedAt !== null).length
    const before = trashed()
    await go('/library/management')
    await key('Delete')
    await key('m')
    await key('j')
    expect(trashed()).toBe(before)
    expect(option('Suppliers')).toBeUndefined()
  })
  test('J takes the keyboard along, so that Enter opens what lies beside the list', async () => {
    const { router } = await open('/library/offers')
    const [first, second] = all('.ui-table__row')
    first!.focus()
    await key('j')
    expect(document.activeElement).toBe(second!)
    await key('Enter')
    expect(router.currentRoute.value.path).toBe(`/documents/${second!.dataset['key']}`)
  })
  test('the entry of a menu names the key only where the key does the same', async () => {
    await open('/library/offers')
    const hinted = (): number => all('[data-pane="side"] [role="menu"] kbd').length
    await press(document.querySelector<HTMLElement>('[data-pane="side"] [aria-haspopup="menu"]'))
    expect(hinted()).toBeGreaterThan(0)
    await key('Escape')
    await press(all('.ui-table__row')[2]!.querySelector('input'))
    await press(document.querySelector<HTMLElement>('[data-pane="side"] [aria-haspopup="menu"]'))
    expect(hinted()).toBe(0)
  })
  test('M moves what is ticked, the counts follow, and Undo brings it back', async () => {
    const { engine } = await open('/library/offers')
    const [first, second] = rows()
    const before = rows()
    for (const name of [first!, second!]) await press(row(name).querySelector('input'))
    await key('m')
    await press(option('Suppliers'))
    expect(toast()).toContain('2 documents moved to Contracts / Suppliers')
    expect(rows()).toEqual(before.slice(2))
    expect(count('contracts-suppliers')).toBe('8')
    await press(button('Undo'))
    expect(rows()).toEqual(before)
    expect(engine.context.shown('documents', row(first!).dataset['key']!).folder).toBe('offers')
  })
  test('what lies in the folder already is not counted as moved', async () => {
    const { engine } = await open()
    const { rows: listed } = { rows: engine.context.rows('documents') }
    const [here, there] = ['offers', 'contracts-suppliers'].map((id) => rows().find((name) => listed.some(({ title: named, folder: where }) => named === name && where === id)))
    for (const name of [here!, there!]) await press(row(name).querySelector('input'))
    await key('m')
    await press(option('Suppliers'))
    expect(toast()).toContain(`${here} moved to Contracts / Suppliers, the rest was there already`)
    await press(row(there!).querySelector('input'))
    await key('m')
    await press(option('Suppliers'))
    expect(toast()).toContain(`${there} is in Contracts / Suppliers already`)
    // That of the first one is still there.
    expect(toast().match(/Undo/g)).toHaveLength(1)
  })
  test('what a link has opened beside the list is what is shared and tagged, though it is no row of it', async () => {
    const { engine, go } = await open()
    const far = engine.context.rows('documents').find(({ title: name, tags, folder: where, trashedAt }) => where !== null && trashedAt === null && tags.length > 0 && !rows().includes(name))!
    await go('/desk')
    await go(`/library?item=${far.id}`)
    expect(beside()).toBe(far.title)
    await press(button(`Actions for ${far.title}`))
    await press(button('Share', document.querySelector('[data-pane="side"]')!))
    expect(text(document.querySelector('dialog[open]'))).toContain(`Share ${far.title}`)
    await press(button('Cancel', document.querySelector('dialog[open]')!))
    await key('t')
    expect(all('[role="option"]:is([aria-selected="true"], [aria-checked="true"])').map(text)).toEqual([...far.tags])
  })
  test('Down in the search leads to the first row, and with it what the keys are meant for', async () => {
    await open('/library/offers')
    const [first, second] = rows()
    await press(row(second!))
    document.querySelector<HTMLElement>('input[type="search"]')!.focus()
    await key('ArrowDown')
    expect(beside()).toBe(first!)
  })
  test('T opens the tags, those of all are ticked, and closing it changes them in one step', async () => {
    const { engine } = await open('/library/offers')
    const id = all('.ui-table__row')[0]!.dataset['key']!
    const before = engine.context.shown('documents', id).tags
    await key('t')
    expect(option('Refrigeration').getAttribute('aria-selected') ?? option('Refrigeration').getAttribute('aria-checked')).toBe(String(before.includes('Refrigeration')))
    await press(option('Audit 2026'))
    option('Audit 2026').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle(8)
    expect(engine.context.shown('documents', id).tags).toEqual([...before, 'Audit 2026'])
    await press(button('Undo'))
    expect(engine.context.shown('documents', id).tags).toEqual(before)
  })
  test('a tag that only some of the ticked ones have is ticked in part, a press gives it to all, the next takes it from all', async () => {
    const { engine } = await open('/library/invoices-2026')
    const tagged = (tag: string): boolean[] => ticked.map((name) => engine.context.shown('documents', row(name).dataset['key']!).tags.includes(tag))
    const ticked = rows().slice(0, 3)
    for (const name of ticked) await press(row(name).querySelector('input'))
    expect(new Set(tagged('Forklifts')).size).toBe(2)
    await key('t')
    expect(option('Forklifts').getAttribute('aria-checked')).toBe('mixed')
    // Left as it is, nothing changes.
    option('Forklifts').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle(8)
    expect(toast()).toBe('')
    await key('t')
    await press(option('Forklifts'))
    option('Forklifts').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle(8)
    expect(tagged('Forklifts')).toEqual([true, true, true])
    await key('t')
    await press(option('Forklifts'))
    option('Forklifts').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle(8)
    expect(tagged('Forklifts')).toEqual([false, false, false])
  })
  test('what is ticked is shared with one link, also what a search has hidden since', async () => {
    const { engine } = await open('/library/leases')
    const [first, second] = rows()
    await press(row(first!).querySelector('input'))
    document.querySelector<HTMLInputElement>('[data-page="library"] input[type="search"]')!.focus()
    await write(second!)
    await new Promise((resolve) => setTimeout(resolve, 400))
    await settle(8)
    expect(rows()).toEqual([second!])
    await press(row(second!).querySelector('input'))
    await press(button('Share'))
    const dialog = document.querySelector<HTMLElement>('dialog[open]')!
    expect(text(dialog)).toContain(first!)
    expect(text(dialog)).toContain(second!)
    await fill('forWhom', 'Dr. Pauline Hartig', dialog)
    await submit('dialog[open] form')
    expect(engine.context.rows('shares').at(-1)!.documents).toHaveLength(2)
    expect(text(document.querySelector('dialog[open] h2'))).toBe('The link is ready')
  })
  test('what has to be kept does not go to the trash, and the menu says until when', async () => {
    await open('/library/offers')
    const name = 'Offer overhaul compressor 2'
    await press(row(name).querySelector<HTMLElement>('.ui-table__actions button'))
    const entry = all('[role="menuitem"]', row(name)).find((each) => text(each).startsWith('Move to trash'))!
    expect(entry.getAttribute('aria-disabled')).toBe('true')
    expect(text(entry)).toContain('Has to be kept until 31 Dec 2032')
  })
  test('from the trash it goes back to where it was', async () => {
    const { engine } = await open('/library/trash')
    expect(title()).toBe('Trash')
    const id = row('Lease Ostertor, old draft').dataset['key']!
    await press(document.querySelector<HTMLElement>('.ui-pane-foot [data-action="restoreDocuments"]'))
    expect(engine.context.shown('documents', id).trashedAt).toBeNull()
    expect(count('trash')).toBe('1')
  })
})

describe('folders', () => {
  test('one is made where one is, has the name that was typed and is open', async () => {
    const { router } = await open('/library/letters')
    await press(button('New folder'))
    await write('2026')
    await key('Enter')
    expect(text(document.querySelector('.ui-tree-name [role="alert"]'))).toContain('2026')
    await write('Authorities')
    await key('Enter')
    await settle(8)
    expect(title()).toBe('Authorities')
    expect(all('.ui-breadcrumb a').map(text)).toEqual(['Library', 'Letters'])
    expect(text(document.querySelector('[data-pane="main"]'))).toContain('No documents in Authorities')
    await press(button('Undo'))
    expect(router.currentRoute.value.path).not.toBe('/library/letters')
    expect(folder('authorities')).toBeNull()
  })
  test('one whose documents lie in the trash is not deleted, and says why', async () => {
    const { engine } = await open('/library/offers')
    for (const { id, folder: of } of engine.context.tables.documents) if (of === 'offers') engine.context.update('documents', id, { trashedAt: engine.context.now() })
    await engine.fetch('/api/v1/calls/markAllNotificationsRead', { method: 'POST' })
    await settle(12)
    expect(count('offers')).toBe('0')
    await press(folder('offers').querySelector<HTMLElement>('[aria-haspopup="menu"]'))
    const entry = folder('offers').querySelector<HTMLElement>('[data-action="deleteFolder"]')!
    expect(entry.getAttribute('aria-disabled')).toBe('true')
    expect(text(entry)).toContain('Documents from it lie in the trash and may come back.')
  })
  test('one is a link, for a new tab', async () => {
    await open('/library?view=pages')
    expect(folder('offers').querySelector('a')!.getAttribute('href')).toBe('/library/offers?view=pages')
  })
  test('one whose only folder is taken back has nothing to open again', async () => {
    await open('/library/offers')
    await press(button('New folder'))
    await write('Refused')
    await key('Enter')
    await settle(8)
    expect(folder('offers').getAttribute('aria-expanded')).toBe('true')
    await press(button('Undo'))
    expect(folder('offers').hasAttribute('aria-expanded')).toBe(false)
  })
  test('a closed one says who can open it, and asking is done once', async () => {
    await open('/library/management')
    expect(text(document.querySelector('[data-pane="main"]'))).toContain('Only the management can open this folder')
    await press(button('Ask Marta Wieczorek'))
    expect(text(document.querySelector('[data-pane="main"]'))).toContain('You asked Marta Wieczorek, today, 09:10')
    expect(button('Ask Marta Wieczorek')).toBeUndefined()
  })
})

test('in German', async () => {
  await open('/library/offers', { locale: 'de' })
  expect(all('thead th').map(text)).toContain('Betrag')
  expect(text(document.querySelector('[data-pane="side"]'))).toContain('Aufbewahrung')
})
