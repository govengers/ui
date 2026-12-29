// The search as a person uses it who remembers a phrase and not a folder: typed, stepped through with
// the keys, opened at its place; narrowed; saved, renamed, deleted and brought back; and what it says
// when nothing is there.
import { beforeEach, describe, expect, test } from 'bun:test'
import { settle, unmountAll } from '../../../../../scripts/test/mount'
import { all, button, key, openView, press, said as toast, text, type Open } from '../acting'
import { lastOpened, lastSearches } from '../seed/sharing'
import { openArchive } from '../testing'
import { excerptOf } from './excerpt'
import { firstSearches, last, opened, readFor } from './last'

const open = (path = '/search', options: Parameters<typeof openView>[1] = {}): Promise<Open> => openView(path, options)
const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>('[data-page="search"] input[type="search"]')!
const titles = (): string[] => all('[data-pane="list"] h3').map(text)
const passages = (): string[] => all('[data-pane="list"] .passage').map(text)
const status = (): string => text(document.querySelector('[data-page="search"] [role="status"]'))
const beside = (): string => text(document.querySelector('[data-pane="main"] h2'))
const saved = (): string[] => all('.start > section:not(.opened) .ui-item:has([aria-pressed]) .ui-item__title').map(text)
const item = (name: string): HTMLElement => all('.ui-item__press').find((each) => text(each).includes(name))!
async function type(value: string, into = field()): Promise<void> {
  into.focus()
  into.value = value
  into.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
}
/** Longer than the pause after the last letter. */
const pause = async (): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, 230)); await settle(8) }
beforeEach(() => { last.value = firstSearches(); opened.value = [...lastOpened] })

describe('words', () => {
  test('what is typed is looked for after a pause, stands in the address, and the first passage has its page beside it', async () => {
    const { router } = await open()
    await type('notice period')
    expect(router.currentRoute.value.query['q']).toBeUndefined()
    await pause()
    expect(router.currentRoute.value.query['q']).toBe('notice period')
    expect(titles()[0]).toBe('Lease Ostertor cold hall')
    // The sentence with both words comes before those with one of them, and a heading does not repeat it.
    expect(passages()[0]).toStartWith('The notice period is twelve months')
    expect(passages()).not.toContain('4 Notice')
    expect(all('[data-pane="list"] mark').slice(0, 2).map(text)).toEqual(['notice', 'period'])
    expect(beside()).toBe('Lease Ostertor cold hall')
    // Those that are folded away are counted, too.
    expect(status()).toBe(`${titles().length} documents, 28 passages`)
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
    const chosen = String(router.currentRoute.value.query['item']).split('/')[1]!
    await key('Escape')
    expect(document.activeElement).toBe(field())
    await key('ArrowDown')
    expect(text(document.activeElement)).toContain('landlord')
    await key('Enter')
    expect(router.currentRoute.value.name).toBe('document')
    expect(router.currentRoute.value.params['id']).toBe('DOC-0412')
    expect(router.currentRoute.value.query['find']).toBe('landlord')
    expect(last.value[0]).toEqual({ query: 'landlord', where: [] })
    // The passage one chose, not the first of its page.
    expect(router.currentRoute.value.query['block']).toBe(chosen)
  })
  test('Enter that comes before the answer waits for it, and never opens what other words found', async () => {
    const { router, engine } = await open('/search?q=lease')
    engine.show('slow')
    await type('pump')
    await key('Enter')
    expect(document.activeElement).toBe(field())
    await key('Enter')
    expect(router.currentRoute.value.name).toBe('search')
    await new Promise((resolve) => setTimeout(resolve, 2600))
    await settle(8)
    expect(text(document.activeElement).toLowerCase()).toContain('pump')
  })
  test('whoever leaves in the middle of a word takes nothing of it along', async () => {
    const { router, go } = await open('/search?q=lease')
    await type('pum')
    await go('/approvals?item=DOC-0412')
    await pause()
    expect(router.currentRoute.value.query['q']).toBeUndefined()
    expect(router.currentRoute.value.name).toBe('approvals')
  })
  test('of a lease whose next version is not agreed yet both are searched: what counts comes first, and what only one of them says has its version beside it', async () => {
    const { root, router } = await open('/search?q=notice%20period')
    expect(text(all('[data-pane="list"] .state')[0])).toBe('Version 1 is in force')
    const rows = (): string[] => all('[data-pane="list"] .ui-item').map(text)
    expect(rows()[0]).toBe('The notice period is twelve months to the end of a quarter. Notice must be given in writing.Version 1, page 1')
    expect(rows()[1]).toBe('The notice period is six months to the end of a quarter. Notice must be given in writing.Version 4, page 1')
    // What both say has only its page.
    expect(rows()[2]).toBe('If neither side gives notice, it goes on for one year at a time.Page 1')
    const force = (): Element => root.querySelector('[data-pane="main"] .force')!
    const pages = (): string => all('[data-pane="main"] .ui-page-sheet').map(text).join(' ')
    expect(text(force())).toBe('Version 1 is in force until 31 Mar 2027. Version 4 is not agreed yet.')
    expect(pages()).toContain('notice period is twelve months')
    expect(force().querySelector('a')!.getAttribute('href')).toBe('/documents/DOC-0412?tab=versions&find=notice+period&block=4.1')
    field().focus()
    await key('ArrowDown')
    await key('ArrowDown')
    expect(router.currentRoute.value.query['item']).toBe('DOC-0412/4.1')
    expect(pages()).toContain('notice period is six months')
    expect(force().querySelector('a')!.getAttribute('href')).toBe('/documents/DOC-0412?tab=versions&version=1&find=notice+period&block=4.1')
    await key('ArrowUp')
    await key('Enter')
    expect(router.currentRoute.value.query).toMatchObject({ version: '1', find: 'notice period', block: '4.1' })
  })
  test('a phrase that only the version in force has is found, and the way to the other one is without the quotation marks', async () => {
    const { read } = openArchive()
    const [hit] = read('search', { q: '"runs until 31 March 2027"' }).hits
    expect([hit?.document.id, hit?.passages.map(({ block, version }) => [block, version])]).toEqual(['DOC-0412', [['3.1', 1]]])
    const { root } = await open('/search?q=%22notice%20period%22&item=DOC-0412%2F4.1')
    expect(root.querySelector('[data-pane="main"] .force a')!.getAttribute('href')).toContain('find=notice+period&')
  })
  test('other words begin at their first passage, not at one that was visited before', async () => {
    const { router } = await open('/search?q=neither%20side')
    item('If neither side gives notice').focus()
    await key('Escape')
    await type('notice period')
    await pause()
    field().focus()
    await key('ArrowDown')
    expect(text(document.activeElement)).toStartWith('The notice period is twelve months')
    await key('Enter')
    expect(router.currentRoute.value.query['block']).toBe('4.1')
  })
  test('where the answer fails, what other words found does not stand for it', async () => {
    const { engine, root } = await open('/search?q=lease')
    engine.show('error')
    await type('pump')
    await pause()
    await settle(20)
    expect(titles()).toEqual([])
    expect(status()).toBe('')
    expect(text(root)).toContain('The search did not answer')
  })
  test('what was there long enough to be read is among the last searches, a word on the way to it is not', async () => {
    await open('/search?q=land')
    await new Promise((resolve) => setTimeout(resolve, readFor + 100))
    await type('landlord')
    await pause()
    await new Promise((resolve) => setTimeout(resolve, readFor + 100))
    await type('')
    await pause()
    expect(last.value[0]).toEqual({ query: 'landlord', where: [] })
    expect(last.value.map(({ query }) => query)).not.toContain('land')
  }, 10_000)
  test('back from a document the arrow keys go on at the passage one left', async () => {
    const { router } = await open('/search?q=landlord')
    field().focus()
    await key('ArrowDown')
    await key('ArrowDown')
    const left = text(document.activeElement)
    await key('Enter')
    router.back()
    await settle(20)
    expect(router.currentRoute.value.name).toBe('search')
    expect(text(document.activeElement)).toBe(left)
  })
  test('a count that says nothing more is left out', async () => {
    const { read } = openArchive()
    const { documents, passages } = read('search', { q: 'condensers' })
    expect(documents).toBe(passages)
    await open('/search?q=condensers')
    expect(status()).toBe(`${documents} documents`)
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
  test('nothing found with one plain word leads back to the beginning', async () => {
    const { router } = await open('/search?q=zeppelin')
    await press(button('Clear the search'))
    expect(router.currentRoute.value.query['q']).toBeUndefined()
    expect(saved()).toHaveLength(4)
  })
  test('before the first answer is here nothing is said to be missing', async () => {
    const { root } = await open('/search?q=lease', { show: 'loading' })
    expect(text(root.querySelector('[data-pane="list"]'))).not.toContain('No results')
    expect(root.querySelector('[data-pane="list"] .ui-skeleton')).toBeTruthy()
  })
  test('while the answer to other words is on its way nothing is said to be missing', async () => {
    await open('/search?q=zeppelin', { show: 'slow' })
    await pause()
    await type('landlord')
    await new Promise((resolve) => setTimeout(resolve, 210))
    expect(text(document.querySelector('.calm'))).not.toContain('Nothing found')
  })
  test('the counts behind the filters are those of the days that are chosen', () => {
    const { read } = openArchive()
    const days = { and: [{ field: 'date', op: 'gte', value: '2025-01-01' }, { field: 'date', op: 'lt', value: '2026-01-01' }] }
    const count = (filter: object): number => read('searchFacets', { filter: JSON.stringify(filter) }).type.find(({ value }) => value === 'inspection')?.count ?? 0
    expect(count({ search: 'pump', where: days })).toBeLessThan(count({ search: 'pump' }))
  })
  test('more documents stand in the address, so the way back finds the one that was open', async () => {
    const { router } = await open('/search?q=lease')
    const before = titles().length
    await press(all('[data-pane="list"] button').find((each) => /^Show \d+ more documents$/.test(text(each))))
    expect(titles().length).toBeGreaterThan(before)
    expect(router.currentRoute.value.query['n']).toBe('40')
  })
  test('an answer that fails says so and can be asked again', async () => {
    await open('/search?q=notice', { show: 'error' })
    expect(text(document.querySelector('.calm'))).toContain('The search did not answer')
    expect(button('Retry', document.querySelector('.calm')!)).toBeTruthy()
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
    expect(text(item('Leases ending'))).toBe('Leases ending before 20282 documentsType is Lease, Contract term until 31/12/2027')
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
  test('what is saved right after the last letter has these words and their name', async () => {
    const { engine } = await open('/search?q=tessmer')
    await type('landlord')
    await press(button('Save search'))
    expect(document.querySelector<HTMLInputElement>('dialog[open] [name="name"]')!.value).toBe('Landlord')
    await press(document.querySelector<HTMLElement>('dialog[open] [type="submit"]'))
    expect(engine.context.tables.searches.at(-1)).toMatchObject({ name: 'Landlord', query: 'landlord' })
  })
  test('a last search comes back with its filters', async () => {
    const { router, go } = await open('/search?q=tessmer&type=letter')
    await go('/desk')
    await go('/search')
    await press(item('tessmer, Type is Letter'))
    expect(router.currentRoute.value.query).toMatchObject({ q: 'tessmer', type: 'letter' })
  })
  test('the bell of one is a press, and one is deleted and brought back', async () => {
    const { engine } = await open()
    const bell = all('[aria-label^="Tell me about new ones in "]')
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
    const before = Number(text(item('Large invoices')).match(/waiting(\d+)/)![1])
    const filed = await engine.fetch('/api/v1/calls/fileDocument?id=DOC-1189', { method: 'POST', body: JSON.stringify({ type: 'invoice', folder: 'invoices-2026', partner: 'cityworks', date: '2026-12-31', amount: 4_185_631 }) })
    expect(filed.ok).toBe(true)
    await settle(8)
    expect(text(item('Large invoices'))).toContain(`waiting${before + 1}`)
    const news = engine.context.rows('notifications').find(({ route }) => route?.includes('saved='))!
    expect(news.title).toBe('New in “Large invoices waiting”')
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
  expect(last.value[0]!.query).toBe('evaporator')
  expect(last.value).toHaveLength(5)
})
test('what was opened last stands as pages over the searches, the newest first', async () => {
  const names = (): string[] => all('.opened a > .name').map(text)
  const { router } = await open()
  expect(names()).toHaveLength(lastOpened.length)
  await press(all('.opened a')[3])
  expect(router.currentRoute.value.path).toBe(`/documents/${lastOpened[3]!.id}`)
  await router.push('/search')
  await settle(8)
  expect(names()).toHaveLength(lastOpened.length)
  expect(names()[0]).toBe('Annual accounts 2025')
})
test('while they are read the ones opened last have their names already, and nothing under them moves when they come', async () => {
  const lines = (item: string): string[] => all(`.opened ${item} > :is(.name, .from)`).map(text)
  await open('/search', { show: 'loading' })
  const waiting = lines('li')
  expect(waiting).toHaveLength(2 * lastOpened.length)
  unmountAll()
  await open()
  expect(lines('a')).toEqual(waiting)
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
