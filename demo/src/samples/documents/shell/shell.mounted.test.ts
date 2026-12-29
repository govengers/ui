// The frame around every view: which area is marked, what the document is called in the title, and the
// bell in the language of whoever reads it.
import { expect, test } from 'bun:test'
import { all, button, key, openView, press, text } from '../acting'

const marked = (): string => all('.ui-app-shell__nav [aria-current]').map(text).join(', ').replace(/\d+$/, '')

test('a document belongs to the library, and to the desk until it is filed', async () => {
  const { go } = await openView('/documents/DOC-0412')
  expect(marked()).toBe('Library')
  await go('/documents/DOC-0412/compare')
  expect(marked()).toBe('Library')
  await go('/documents/DOC-1192')
  expect(marked()).toBe('Desk')
  await go('/library/leases')
  expect(marked()).toBe('Library')
})

test('the title names what is open', async () => {
  const { go } = await openView('/library')
  const names: string[] = []
  for (const path of ['/library', '/library/leases', '/documents/DOC-0412', '/documents/DOC-0412/compare', '/approvals']) {
    await go(path)
    await new Promise((resolve) => setTimeout(resolve, 0))
    names.push(document.title)
  }
  expect(names).toEqual(['All documents', 'Leases', 'Lease Ostertor cold hall', 'Lease Ostertor cold hall: what changed', 'Approvals'].map((name) => `${name} - Velbrink Cold Storage GmbH`))
})

test('the bell speaks the language of whoever reads it', async () => {
  const { engine } = await openView('/desk', { locale: 'de' })
  const [approved, opened, overdue] = ['notification-1', 'notification-2', 'notification-3'].map((id) => engine.context.shown('notifications', id))
  expect(approved).toMatchObject({ title: 'Henrik Aldag hat Lease Ostertor cold hall freigegeben', body: 'Roof work only with our consent, that is in now.' })
  expect(opened).toMatchObject({ title: 'Der Link für Brunnhuber Eiskrem wurde geöffnet', body: 'Temperature logs Ostertor, December' })
  expect(overdue).toMatchObject({ title: 'Storage agreement 2027 (Delwick) ist überfällig', body: 'Wartet auf Henrik Aldag.' })
})

test('the search over everything tells two of the same name apart by where they stand', async () => {
  await openView('/desk')
  await key('k', { ctrlKey: true })
  const field = document.querySelector<HTMLInputElement>('.ui-command-palette [role="combobox"]')!
  field.value = 'forklift lease january 2027'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((resolve) => setTimeout(resolve, 400))
  const found = all('.ui-command-palette [role="option"]').map(text).filter((row) => row.includes('4 Jan 2027'))
  expect(found).toHaveLength(2)
  expect(new Set(found).size).toBe(2)
  expect(found.join()).toContain('Decide on the desk')
})

test('what was picked on the desk and is decided since opens on its own page', async () => {
  const { root, router, engine, go } = await openView('/library')
  const pick = async (): Promise<void> => {
    await key('k', { ctrlKey: true })
    const field = document.querySelector<HTMLInputElement>('.ui-command-palette [role="combobox"]')!
    field.value = 'lease ostertor'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 400))
    engine.context.update('routes', engine.context.tables.routes.find(({ document }) => document === 'DOC-0412')!.id, { state: decided ? 'done' : 'open' })
    await press(all('.ui-command-palette [role="option"]').find((row) => text(row).includes('Lease Ostertor cold hall')))
  }
  let decided = false
  await pick()
  expect(router.currentRoute.value.fullPath).toBe('/desk?doc=DOC-0412')
  await go('/library')
  decided = true
  await pick()
  expect(router.currentRoute.value.path).toBe('/documents/DOC-0412')
  expect(root).toBeTruthy()
})

test('in the search the slash has one meaning in the list of keys, and the guided minute starts from the menu of the person', async () => {
  const { root } = await openView('/search')
  await key('?')
  expect(all('dialog[open] kbd').filter((each) => text(each) === '/' && text(each.closest('li, div, tr')).startsWith('Go to the search field'))).toHaveLength(1)
  await key('Escape')
  await press(root.querySelector<HTMLElement>('.ui-shell-account'))
  expect(button('Start over with the guide', root)).toBeTruthy()
})

test('while a record is on its way the tab does not say that it loads', async () => {
  const { root } = await openView('/documents/DOC-0412', { show: 'loading' })
  expect(root.querySelector('h1 .ui-skeleton')).toBeTruthy()
  expect(document.title).toBe('Velbrink Cold Storage GmbH')
})
