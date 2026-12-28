// The search as a person uses it who remembers a phrase and not a folder: typed, stepped through with
// the keys, opened at its place; narrowed; saved, renamed, deleted and brought back; and what it says
// when nothing is there.
import { beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../../testing'
import type { Tables } from '../model/types'
import { lastSearches } from '../seed/sharing'
import { openArchive } from '../testing'
import type { Shown } from '../world'
import { excerptOf } from './excerpt'
import { last } from './last'

type Open = OpenSample<Tables, Shown>
const open = (path = '/search', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('documents', path, options)
const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (selector: string, root: ParentNode = document): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>('[data-page="search"] input[type="search"]')!
const titles = (): string[] => all('[data-pane="list"] h3').map(text)
const passages = (): string[] => all('[data-pane="list"] .passage').map(text)
const status = (): string => text(document.querySelector('[data-page="search"] [role="status"]'))
const beside = (): string => text(document.querySelector('[data-pane="main"] h2'))
const toast = (): string => text(all('.ui-toast').at(-1))
const saved = (): string[] => all('.start section:first-child .ui-item__title').map(text)
const button = (name: string): HTMLButtonElement => all('button, [role="menuitem"]').find((each) => text(each) === name || each.getAttribute('aria-label') === name) as HTMLButtonElement
const item = (name: string): HTMLElement => all('.ui-item__press').find((each) => text(each).includes(name))!
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  // Vue drops an event of the millisecond its listener was attached in.
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}
async function key(name: string, more: KeyboardEventInit = {}): Promise<void> {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))
  await settle(8)
}
async function type(value: string, into = field()): Promise<void> {
  into.focus()
  into.value = value
  into.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
}
/** Longer than the pause after the last letter. */
const pause = async (): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, 230)); await settle(8) }
beforeEach(() => { last.value = [...lastSearches] })

describe('words', () => {
  test('what is typed is looked for after a pause, stands in the address, and the first passage has its page beside it', async () => {
    const { router } = await open()
    await type('notice period')
    expect(router.currentRoute.value.query['q']).toBeUndefined()
    await pause()
    expect(router.currentRoute.value.query['q']).toBe('notice period')
    expect(titles()[0]).toBe('Lease Ostertor cold hall')
    // The sentence with both words comes before those with one of them, and a heading does not repeat it.
    expect(passages()[0]).toStartWith('The notice period is six months')
    expect(passages()).not.toContain('4 Notice')
    expect(all('[data-pane="list"] mark').slice(0, 2).map(text)).toEqual(['notice', 'period'])
    expect(beside()).toBe('Lease Ostertor cold hall')
    expect(status()).toBe(`${titles().length} documents, ${passages().length} passages`)
  })
  test('quotation marks keep the words together, and case and accents make no difference', async () => {
    const { read } = openArchive()
    const found = (q: string): number => read('search', { q }).documents
    expect(found('"notice period"')).toBeLessThanOrEqual(found('notice period'))
    expect(found('"period notice"')).toBe(0)
    expect(found('BRUCKENFELD')).toBe(found('Brückenfeld'))
    expect(found('')).toBe(0)
  })
  test('Down goes into the passages, Enter opens the document at the place, Escape leads back to the words', async () => {
    const { router } = await open('/search?q=landlord')
    field().focus()
    await key('ArrowDown')
    expect(document.activeElement!.classList).toContain('ui-item__press')
    await key('ArrowDown')
    expect(router.currentRoute.value.query['item']).toMatch(/^DOC-0412\//)
    await key('Escape')
    expect(document.activeElement).toBe(field())
    await key('ArrowDown')
    await key('Enter')
    expect(router.currentRoute.value.name).toBe('document')
    expect(router.currentRoute.value.params['id']).toBe('DOC-0412')
    expect(router.currentRoute.value.query['find']).toBe('landlord')
    expect(last.value[0]).toBe('landlord')
  })
  test('of many passages three stand there, and the others after a press', async () => {
    await open('/search?q=landlord')
    const more = all('.ui-item__press').find((each) => /^\d+ more passages$/.test(text(each)))!
    const count = Number.parseInt(text(more), 10)
    const before = passages().length
    await press(more)
    expect(passages().length).toBe(before - 1 + count)
  })
  test('a document whose name has the words is found, too, and the newest can come first', async () => {
    const { router } = await open('/search?q=lease')
    const dates = (): string[] => all('[data-pane="list"] .day').map(text)
    await router.replace('/search?q=lease&order=newest')
    await settle(8)
    const days = dates().map((day) => new Date(day).getTime())
    expect(days).toEqual([...days].sort((one, other) => other - one))
  })
  test('nothing found says where it looked, and leads to what would find something', async () => {
    const { router } = await open('/search?q=%22period%20notice%22')
    expect(text(document.querySelector('.calm'))).toContain('Nothing found for "period notice"')
    expect(text(document.querySelector('.calm'))).toContain('Looked through 6')
    const way = all('.calm button').find((each) => text(each).startsWith('Search without quotation marks'))!
    await press(way)
    expect(router.currentRoute.value.query['q']).toBe('period notice')
    expect(titles().length).toBe(Number(/\((\d+)\)/.exec(text(way))![1]))
  })
  test('words that never stand together are offered one by one, the rarest first', () => {
    const { read } = openArchive()
    const { instead } = read('search', { q: 'landlord ammonia probe' })
    expect(instead.every(({ how }) => how === 'alone')).toBe(true)
    expect(instead.map(({ documents }) => documents)).toEqual(instead.map(({ documents }) => documents).sort((one, other) => one - other))
  })
  test('an answer that fails says so and can be asked again', async () => {
    await open('/search?q=notice', { show: 'error' })
    expect(text(document.querySelector('[data-pane="list"]'))).toContain('The search did not answer.')
    expect(button('Retry')).toBeTruthy()
  })
  test('in German', async () => {
    await open('/search?q=landlord', { locale: 'de' })
    expect(status()).toMatch(/^\d+ Dokumente, \d+ Stellen$/)
  })
})

describe('searches that are kept', () => {
  test('each says what it asks for and how many it finds, and is a link', async () => {
    const { router, engine } = await open()
    expect(saved()).toEqual(engine.context.tables.searches.map(({ name }) => name))
    expect(text(item('Leases ending'))).toBe('Leases ending before 20282Type is Lease, Contract term until 12/31/2027')
    await press(item('Inspections due this year'))
    expect(router.currentRoute.value.query).toMatchObject({ type: 'inspection', nextInspection: '2027-01-01..2027-12-31' })
    // Filters without words find documents, and each says what was asked for.
    expect(passages()).toHaveLength(0)
    expect(all('[data-pane="list"] .ui-item__press').map(text).every((row) => row.includes('Next on'))).toBe(true)
  })
  test('one is saved with its words and filters, and Undo takes it away', async () => {
    const { engine } = await open('/search?q=tessmer&type=letter')
    await press(button('Save search'))
    const name = document.querySelector<HTMLInputElement>('dialog[open] [name="name"]')!
    expect(name.value).toBe('Tessmer')
    await type('From the landlord', name)
    await press(document.querySelector<HTMLElement>('dialog[open] [type="submit"]'))
    expect(engine.context.tables.searches.at(-1)).toMatchObject({ name: 'From the landlord', query: 'tessmer', where: [{ key: 'type', values: ['letter'] }], notify: false })
    expect(toast()).toContain('Search From the landlord saved')
    await press(button('Undo'))
    expect(engine.context.tables.searches.some(({ query }) => query === 'tessmer')).toBe(false)
  })
  test('the bell of one is a press, and one is deleted and brought back', async () => {
    const { engine } = await open()
    const bell = all('[aria-label="Tell me about new ones"]')
    expect(bell.map((each) => each.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false'])
    await press(bell[0])
    expect(engine.context.get('searches', 'leases-ending').notify).toBe(true)
    await press(button('Actions for Letters from Tessmer'))
    await press(all('[role="menuitem"]', item('Letters from Tessmer').closest('.ui-item')!).find((each) => text(each) === 'Delete'))
    expect(saved()).not.toContain('Letters from Tessmer')
    await press(button('Undo'))
    expect(saved()).toContain('Letters from Tessmer')
  })
  test('a document that is filed and fits is told, and the notification opens the search', async () => {
    const { engine, go, router } = await open()
    const before = Number(text(item('Invoices over 10,000')).match(/waiting(\d+)/)![1])
    const filed = await engine.fetch('/api/v1/calls/fileDocument?id=DOC-1189', { method: 'POST', body: JSON.stringify({ type: 'invoice', folder: 'invoices-2026', partner: 'cityworks', date: '2026-12-31', amount: 4_185_631 }) })
    expect(filed.ok).toBe(true)
    await settle(8)
    expect(text(item('Invoices over 10,000'))).toContain(`waiting${before + 1}`)
    const news = engine.context.rows('notifications').find(({ route }) => route?.includes('saved='))!
    expect(news.title).toBe('New in "Invoices over 10,000 waiting"')
    await go(news.route!)
    expect(router.currentRoute.value.query).toMatchObject({ type: 'invoice', state: 'inApproval,sentBack' })
    expect(router.currentRoute.value.query['saved']).toBeUndefined()
  })
})

test('the last searches all find something, and the newest one stands first', async () => {
  const { read } = openArchive()
  for (const q of lastSearches) expect([q, read('search', { q }).documents]).not.toEqual([q, 0])
  await open('/search?q=evaporator')
  await key('Enter')
  field().focus()
  await key('Enter')
  expect(last.value[0]).toBe('evaporator')
  expect(last.value).toHaveLength(5)
})
test('the slash leads to the field from anywhere', async () => {
  const { router } = await open('/library')
  await key('/')
  expect(router.currentRoute.value.name).toBe('search')
})
test('a passage is cut between two words, and what was found stays in it', () => {
  const long = `${'before it '.repeat(12)}the landlord ${'after it '.repeat(30)}`.trim()
  const start = long.indexOf('landlord')
  const runs = excerptOf({ text: long, marks: [[start, start + 8]] })
  expect(runs.find(({ match }) => match)?.text).toBe('landlord')
  expect(runs[0]!.text).toMatch(/^… (before|it) /)
  expect(runs.at(-1)!.text).toBe(' …')
})
