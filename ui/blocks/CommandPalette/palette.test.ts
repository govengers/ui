import { describe, expect, test } from 'bun:test'
import type { LiveConnection } from '@/api/runtime'
import { live } from '@/fake/api'
import type { BoundAction } from '../../agent/registry'
import { closeness, fit, humanize, matchCommands, pageCommands, placesOf, searchGroup, type PaletteCommand, type PaletteGroup } from './palette'
import { addRecent, readRecent, recentKey, writeRecent } from './recent'
import { listOf, type Offer } from './rows'

const action = (name: string, description: string, params?: Record<string, string>): BoundAction =>
  ({ name, description, page: 'demo.page', run: () => undefined, ...(params ? { params } : {}) })

test('humanize', () => {
  expect(humanize('createCustomer')).toBe('Create customer')
  expect(humanize('export_csv')).toBe('Export csv')
})

describe('commands', () => {
  test('the actions of the page come along, but none that asks for something and none that is listed already', () => {
    const actions = [action('createCustomer', 'Opens the form.'), action('exportCustomers', 'Downloads the list.'), action('deleteCustomer', 'Deletes one.', { id: 'the customer' })]
    expect(pageCommands(actions, [{ id: 'new', label: 'New customer', action: 'createCustomer' }]).map(({ label, action: call }) => [label, call])).toEqual([['Export customers', 'exportCustomers']])
  })

  test('an action is called what its button on the page says, in the language of the page; its name and description still find it', () => {
    document.body.innerHTML = '<form data-action="exportCustomers"><p>A form</p></form><button data-action="exportCustomers"><svg></svg> Kunden\n exportieren <span class="ui-kbd"><kbd>Strg</kbd></span></button><button data-action="print" aria-label="Drucken"></button>'
    const [first, second, third] = pageCommands([action('exportCustomers', 'Downloads the list.'), action('print', 'Prints it.'), action('undo', 'Takes the last change back.')])
    document.body.innerHTML = ''
    expect([first!.label, first!.hint, second!.label, third!.label, third!.hint]).toEqual(['Kunden exportieren', undefined, 'Drucken', 'Undo', 'Takes the last change back.'])
    expect([fit(first!, 'kund'), fit(first!, 'export customers'), fit(first!, 'downloads')]).toEqual([3, 1, 1])
  })

  test('the one that is called just that comes before all that begin so, or the list would be cut before it', () => {
    const commands = ['Order again', 'Order a sample', 'Order history', 'Order form', 'Order'].map((label) => ({ id: label, label }))
    expect(matchCommands(commands, 'order')[0]!.label).toBe('Order')
  })
  test('a text finds words by their beginning, the label before everything else', () => {
    const go: PaletteCommand = { id: 'orders', label: 'Go to Orders', words: ['sales'] }
    expect([fit(go, 'go to or'), fit(go, 'ord'), fit(go, 'sal'), fit(go, 'rders'), fit(go, 'ord sal')]).toEqual([3, 2, 1, 0, 1])
    expect(fit({ id: 'u', label: 'Übersicht öffnen' }, 'uber')).toBe(3)
    const all: PaletteCommand[] = [{ id: 'a', label: 'Archive', hint: 'takes it out of the orders' }, go, { id: 'b', label: 'Orders of today' }]
    expect(matchCommands(all, 'order').map(({ id }) => id)).toEqual(['b', 'orders', 'a'])
  })
})

test('the areas of the shell become commands under one heading, groups taken apart', () => {
  const nav = [{ label: 'Orders', to: '/orders', icon: 'receipt-text' as const, count: 4 }, { label: 'Projects', items: [{ label: 'Hall 7', id: 'p7', to: '/p/7' }] }]
  expect(placesOf(nav, 'Go to')).toEqual([
    { id: 'place:Orders', group: 'Go to', label: 'Orders', to: '/orders', icon: 'receipt-text', keys: undefined },
    { id: 'place:p7', group: 'Go to', label: 'Hall 7', to: '/p/7', icon: undefined, keys: undefined },
  ])
})

describe('the nearest stands on top', () => {
  test('the whole name, a whole word, its beginning, the beginning of a word, somewhere inside, not at all', () => {
    expect(['Linde', 'Gasthof Zur Linde', 'Lindental', 'Bürgerhaus Lindental', 'Kaplinder', 'Klinikum'].map((name) => closeness(name, 'linde'))).toEqual([5, 4, 3, 2, 1, 0])
    expect([closeness('SO-10674', '10674'), closeness('Café Lindgrün', 'cafe lind'), closeness('Café Lindgrün', 'lind cafe'), closeness('Linde', '')]).toEqual([4, 3, 2, 0])
  })

  test('a list read is asked for more than it shows, for its order is not that of the text', async () => {
    const names = ['Alpenhütte', 'Bürgerhaus Lindental', 'Café Lindgrün', 'Gasthof Zur Linde']
    const connection = { query: async () => ({ total: 9, items: names.map((name) => ({ id: name, name })) }) } as unknown as LiveConnection
    const group = searchGroup({ key: 'customers', label: 'Customers', target: live.customers, limit: 2, result: ({ id, name }) => ({ id, label: name }) })
    const answer = await group.search(connection, 'linde', new AbortController().signal)
    expect(answer).toEqual({ results: ['Gasthof Zur Linde', 'Bürgerhaus Lindental'].map((name) => ({ id: name, label: name })), total: 9 })
  })
})

describe('the order of the list', () => {
  const groups: PaletteGroup[] = [{ key: 'customers', label: 'Customers', icon: 'user', search: () => [], all: (text) => `/customers?search=${text}` }, { key: 'files', label: 'Files', search: () => [] }]
  const commands: PaletteCommand[] = [
    { id: 'new', label: 'New order' }, { id: 'send', label: 'Send reminders', mutating: true }, { id: 'theme', label: 'Theme', items: [{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }] },
    { id: 'orders', label: 'Orders', group: 'Go to' },
  ]
  const offer = ({ text = '', ...more }: Partial<Offer> & { text?: string }): Offer => ({ typed: text, answered: text, groups, found: [], recent: [], commands, words: { recent: 'Recent', commands: 'Commands', all: (n) => `All ${n}`, part: (n, total) => `${n} of ${total}` }, ...more })
  const found = (key: string, label: string, late = false, total = 1) => ({ key, total, late, results: [{ id: '1', label }] })
  const shown = (more: Parameters<typeof offer>[0]): string[] => listOf(offer(more)).sections.map(({ label, rows }) => `${label ?? '-'}: ${rows.map((row) => row.label).join(', ')}`)

  test('empty: what was opened last, with its kind, then the commands under their headings', () => {
    const recent = [{ group: 'customers', id: '1', label: 'Zur Linde' }]
    expect(shown({ recent })).toEqual(['Recent: Zur Linde', 'Commands: New order, Send reminders, Theme', 'Go to: Orders'])
    expect(listOf(offer({ recent })).sections[0]!.rows[0]).toMatchObject({ icon: 'user', detail: 'Customers' })
  })

  test('a recent pick has the name it has today, and goes when there is nothing left to open', () => {
    const known = (id: string) => (id === '1' ? { id, label: 'Gasthof Zur Linde', hint: 'Bremen' } : undefined)
    const recent = [{ group: 'customers', id: '2', label: 'Gone' }, { group: 'customers', id: '1', label: 'Zur Linde', hint: 'Jever' }, { group: 'files', id: '7', label: 'Offer.pdf' }]
    const { rows } = listOf(offer({ recent, groups: [{ ...groups[0]!, known }, groups[1]!] })).sections[0]!
    expect(rows.map(({ label, hint, pick }) => [label, hint, pick?.label])).toEqual([['Gasthof Zur Linde', 'Bremen', 'Gasthof Zur Linde'], ['Offer.pdf', undefined, 'Offer.pdf']])
  })

  test('typed: a place that is named stands above the records, the rest below them, and what comes late at the very end', () => {
    expect(shown({ text: 'ord', found: [found('customers', 'Ordner GmbH')] })).toEqual(['Commands: Orders, New order', 'Customers: Ordner GmbH'])
    expect(shown({ text: 'send', found: [found('customers', 'Sendlinger Hof'), found('files', 'Sending.pdf', true)] })).toEqual(['Customers: Sendlinger Hof', 'Commands: Send reminders', 'Files: Sending.pdf'])
  })

  test('a place that is named follows every letter, everything else waits for the answers', () => {
    const behind = { answered: 'o', found: [found('customers', 'Otto')] }
    expect(shown({ ...behind, typed: 'ord' })).toEqual(['Commands: Orders, New order', 'Customers: Otto'])
    expect(shown({ ...behind, typed: 'otto' })).toEqual(['Customers: Otto', 'Commands: Orders, New order'])
    expect(shown({ typed: 'ord' })).toEqual(['Commands: Orders, New order'])
    expect(shown({ typed: 'x' })).toEqual(['Commands: New order, Send reminders, Theme', 'Go to: Orders'])
  })

  test('the first few of many lead to all of them', () => {
    const [section] = listOf(offer({ text: 'zur', found: [found('customers', 'Zur Linde', false, 12)] })).sections
    expect(section!.rows.map(({ label, to }) => [label, to])).toEqual([['Zur Linde', undefined], ['All 12', '/customers?search=zur']])
  })

  test('where no list has all of them the heading says that there are more', () => {
    expect(shown({ text: 'send', found: [found('files', 'Sending.pdf', false, 12)] })[0]).toBe('Files, 1 of 12: Sending.pdf')
  })

  test('a record that was found by something its row does not show, shows that', () => {
    const results = [{ id: '1', label: 'Zur Linde', hint: 'Köln', also: ['Orla Finn', null, 'orla@linde.example'] }, { id: '2', label: 'Orbit', hint: 'Bonn', also: ['orbit@orbit.example'] }]
    const [section] = listOf(offer({ text: 'orl', found: [{ key: 'customers', late: false, total: 2, results }] })).sections
    expect(section!.rows.map(({ hint }) => hint)).toEqual(['Orla Finn', 'Bonn'])
    // What is remembered says what tells it from the others.
    expect(section!.rows[0]!.pick).toEqual({ group: 'customers', id: '1', label: 'Zur Linde', hint: 'Köln' })
    expect(listOf(offer({ text: 'köln orl', found: [{ key: 'customers', late: false, total: 1, results }] })).sections[0]!.rows[0]!.hint).toBe('Orla Finn')
    // The marks around a phrase are for the search, no name has them.
    for (const text of ['"orla finn"', '„orla finn“', '“orla']) expect(listOf(offer({ text, found: [{ key: 'customers', late: false, total: 1, results }] })).sections[0]!.rows[0]!.hint).toBe('Orla Finn')
  })

  test('without its heading a command says what it belongs to', () => {
    expect(listOf(offer({ text: 'ord' })).sections[0]!.rows.map(({ before, label }) => [before, label])).toEqual([['Go to', 'Orders'], [undefined, 'New order']])
    expect(listOf(offer({})).sections.flatMap(({ rows }) => rows).some(({ before }) => before)).toBe(false)
  })

  test('a choice behind a command is found by its own name', () => {
    expect(shown({ text: 'dark' })).toEqual(['Commands: Theme: Dark'])
    expect(shown({ text: 'theme' })).toEqual(['Commands: Theme'])
  })

  test('Enter goes to the first row that is safe; to one that changes data only when its name was typed and nothing else is there', () => {
    const first = (text: string, more: Partial<Offer> = {}) => listOf(offer({ text, ...more })).first?.label
    expect(first('send reminders')).toBe('Send reminders')
    // Whoever looks for somebody by that beginning means no reminder.
    expect(first('send rem')).toBeUndefined()
    expect(first('rem')).toBeUndefined()
    expect(first('se')).toBeUndefined()
    expect(first('send', { found: [found('files', 'Sending.pdf', true)] })).toBe('Sending.pdf')
  })
})

describe('recent picks', () => {
  test('newest first, deduplicated per group, capped', () => {
    const one = { group: 'tasks', id: '1', label: 'One' }
    const list = addRecent(addRecent([], one), { group: 'customers', id: '1', label: 'Uno' })
    expect(addRecent(list, one).map((pick) => pick.group)).toEqual(['tasks', 'customers'])
    expect(addRecent(list, { group: 'x', id: 'y', label: 'z' }, 2)).toHaveLength(2)
  })
  test('unreadable storage counts as none', () => {
    expect(readRecent({ getItem: () => '{bad' }, 'k')).toEqual([])
    expect(readRecent({ getItem: () => '[{"group":"a","id":"1","label":"x"},{"id":2}]' }, 'k')).toEqual([{ group: 'a', id: '1', label: 'x' }])
    expect(readRecent(undefined, 'k')).toEqual([])
  })
  test('a refusing storage keeps the picks in memory, keys are per identity', () => {
    expect(() => writeRecent({ setItem: () => { throw new Error('QuotaExceededError') } }, 'k', [])).not.toThrow()
    expect(recentKey('ui.palette.recent', 'user:1')).toBe('ui.palette.recent:user:1')
    expect(recentKey('', 'user:1')).toBe('')
    expect(recentKey('ui.palette.recent', '')).toBe('')
  })
})

test('searchGroup sends the text as search beside the where, and says how many there are', async () => {
  const sent: unknown[] = []
  const connection = { query: async (_target: unknown, parameters: unknown) => (sent.push(parameters), { limit: 5, offset: 0, total: 14, items: [{ id: 't1', title: 'Fix', status: 'todo' }] }) } as unknown as LiveConnection
  const group = searchGroup({ key: 'tasks', label: 'Tasks', target: live.tasks, where: { field: 'status', op: 'ne', value: 'done' }, result: (task) => ({ id: task.id, label: task.title, hint: task.status }) })
  expect(await group.search(connection, 'fix', new AbortController().signal)).toEqual({ results: [{ id: 't1', label: 'Fix', hint: 'todo' }], total: 14 })
  expect(sent).toEqual([{ filter: { where: { field: 'status', op: 'ne', value: 'done' }, search: 'fix' }, limit: 25 }])
})
