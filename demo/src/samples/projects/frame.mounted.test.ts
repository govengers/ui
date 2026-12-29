// What the frame keeps and gives along: the form for a new issue from anywhere, and the assistant that lies over a phone.
import { expect, test } from 'bun:test'
import { key, settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'
import type { Shown, Tables } from './model'

const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const form = (): HTMLElement => document.querySelector<HTMLElement>('dialog[open] form#new-issue')!
const field = <Kind extends HTMLElement = HTMLTextAreaElement>(name: string): Kind => form().querySelector<Kind>(`[name="${name}"]`)!
async function write(name: string, text: string): Promise<void> {
  field(name).value = text
  field(name).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
}
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  element!.click()
  await settle(10)
}
async function begin(): Promise<void> {
  key(document.body, 'c')
  await settle(8)
}
const close = (): Promise<void> => press(document.querySelector<HTMLElement>('dialog[open] button[aria-label="Close"]'))

test('a new issue keeps what was written, also without a title, and is filled anew where nothing was', async () => {
  const app = await openSample<Tables, Shown>('projects', '/cycles/30')
  await begin()
  const cycle = (): string => said(field<HTMLSelectElement>('cycle').querySelector('.ui-select__words') ?? field<HTMLSelectElement>('cycle').selectedOptions[0])
  expect(cycle()).toBe('Cycle 30')
  await close()
  await app.go('/cycles/29')
  await begin()
  expect(cycle()).toBe('Cycle 29')
  await write('text', 'It rattles above 40 Hz.')
  await close()
  await app.go('/workload')
  await begin()
  expect([field('text').value, field('title').value]).toEqual(['It rattles above 40 Hz.', ''])
  expect(cycle()).toBe('Cycle 29')
  await write('title', 'Rattle of the lid')
  await press(document.querySelector<HTMLElement>('dialog[open] [data-action="createIssue"]'))
  expect(app.engine.store.tables.issues.at(-1)).toMatchObject({ title: 'Rattle of the lid', text: 'It rattles above 40 Hz.', cycle: 29, status: 'todo' })
  // It stands somewhere else than where it was written: the toast has the way to it.
  const { id } = app.engine.store.tables.issues.at(-1)!
  expect([said(document.querySelector('[data-toast] a')), document.querySelector('[data-toast] a')?.getAttribute('href')]).toEqual([id, expect.stringContaining(`/issues/${id}`) as never])
  await begin()
  expect([field('text').value, cycle()]).toEqual(['', 'Backlog'])
})

test('opened before the page knows its cycle, the form gets it a moment later, and not over what was chosen', async () => {
  const app = await openSample<Tables, Shown>('projects', '/cycles/29', { show: 'slow' })
  await begin()
  const cycle = (): string => said(field<HTMLSelectElement>('cycle').querySelector('.ui-select__words') ?? field<HTMLSelectElement>('cycle').selectedOptions[0])
  await write('title', 'Clip breaks in the cold')
  expect(cycle()).not.toContain('29')
  for (let turn = 0; turn < 60 && !cycle().includes('29'); turn++) await new Promise((resolve) => setTimeout(resolve, 100))
  app.engine.show('normal')
  expect([cycle(), field('title').value]).toEqual(['Cycle 29', 'Clip breaks in the cold'])
}, 10_000)

test('without the people it says so, and what is written stays', async () => {
  await openSample<Tables, Shown>('projects', '/', { show: 'error' })
  await begin()
  await write('title', 'Rattle of the lid')
  expect(said(form())).toContain('Some of the choices could not be read.')
  await press([...form().querySelectorAll<HTMLElement>('button')].find((button) => said(button) === 'Retry'))
  expect(field('title').value).toBe('Rattle of the lid')
})

test('on a phone the assistant makes way for what the search or the bell leads to', async () => {
  const { root, router } = await openSample<Tables, Shown>('projects', '/')
  root.querySelector('.ui-app-shell')!.setAttribute('data-size', 'phone')
  await press(root.querySelector<HTMLElement>('[data-agent-open]'))
  expect(root.querySelector('.ui-agent-dock')).toBeTruthy()
  // Every question is answered the same way here: nothing beside the field offers another.
  expect(root.querySelector('.ui-agent-modes')).toBeNull()
  await router.push('/issues/HW-88')
  await settle(6)
  expect(root.querySelector('[data-agent-open]')!.getAttribute('aria-expanded')).toBe('false')
})

test('in another language the news are read again, not left in the one before', async () => {
  const { root } = await openSample<Tables, Shown>('projects', '/')
  const news = async (): Promise<string> => { await press(root.querySelector<HTMLElement>('.ui-inbox button')); return said(document.querySelector('.ui-inbox__panel')) }
  expect(await news()).toContain('Björn Ekdahl finished HW-87')
  try {
    // As start.ts sets it when the language changes.
    document.documentElement.lang = 'de'
    await press([...root.querySelectorAll<HTMLElement>('[role="menuitem"], button')].find((each) => said(each) === 'Deutsch'))
    expect(await news()).toContain('Björn Ekdahl hat HW-87')
  } finally { document.documentElement.lang = '' }
})
