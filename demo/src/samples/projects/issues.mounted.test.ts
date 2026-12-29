// Board and list of the issues: the same ones under the same address, changed on a card, in a cell and
// for all that are ticked.
import { describe, expect, test } from 'bun:test'
import { onUnmountAll, settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'
import { havingRead } from './testing'

type Open = OpenSample<Tables, Shown>
const open = (path: string, options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const button = (label: string, root: ParentNode = document): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a, [role="menuitem"]')].filter((each) => !each.closest('[data-away], [aria-hidden="true"]')).find((each) => said(each) === label || each.getAttribute('aria-label') === label)!
const stored = ({ engine }: Open, id: string) => engine.store.tables.issues.find((issue) => issue.id === id)!
const card = (root: ParentNode, id: string): HTMLElement => root.querySelector<HTMLElement>(`[data-board-card="${id}"]`)!
const row = (root: ParentNode, id: string): HTMLElement => root.querySelector<HTMLElement>(`[data-key="${id}"]`)!
const groups = (root: ParentNode): string[] => [...root.querySelectorAll('[data-group]')].map((line) => [...line.querySelectorAll('th, td[data-align]')].map(said).join(', '))

async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  havingRead()
  element!.click()
  await settle(10)
}
async function key(name: string, on: Element = document.activeElement ?? document.body): Promise<void> {
  on.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  await settle(10)
}
async function choose(root: ParentNode | null, name: string, value: string): Promise<void> {
  const field = root!.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(10)
}
const option = (words: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((each) => said(each).includes(words))!

describe('the board', () => {
  test('leads with the issue most others wait for, and says on a card what holds it up', async () => {
    const { root } = await open('/issues')
    expect(said(root.querySelector('main h1'))).toBe('Two issues wait for HW-88')
    expect(said(card(root, 'FW-214'))).toContain('In progress for 10 days, waits for HW-88')
    expect(said(card(root, 'HW-88'))).toContain('In progress for 6 days, FW-214 and HW-91 wait for it')
    expect(said(card(root, 'FW-209'))).toContain('Waits for your review')
    // Its day says more than that it is High.
    expect(said(card(root, 'HW-88'))).toContain('Due today')
    expect(said(card(root, 'HW-88'))).not.toContain('High')
    // Most say nothing more than what they are.
    expect(card(root, 'FW-218').querySelector('.ui-board__note')).toBeNull()
  })

  test('its headline and its cards follow when a colleague finishes what others wait for', async () => {
    const app = await open('/issues')
    app.context.clock.set(app.context.clock.now() + 20_000)
    await settle(10)
    expect(said(app.root.querySelector('main h1'))).toBe('One issue waits for FW-214')
    expect(said(card(app.root, 'FW-214'))).toContain('In progress for 10 days, FW-221 waits for it')
  })

  test('a letter changes the card that has the focus, which keeps it', async () => {
    const app = await open('/issues')
    card(app.root, 'FW-217').querySelector<HTMLElement>('[data-board-open]')!.focus()
    await key('a')
    await press(option('Jonas'))
    expect(stored(app, 'FW-217').assignee).toBe('jonas')
    expect(document.activeElement?.closest('[data-board-card]')?.getAttribute('data-board-card')).toBe('FW-217')
    await press(button('Undo'))
    expect(stored(app, 'FW-217').assignee).toBe('ines')
  })

  test('J goes on to the cards that are drawn, never to one behind "Show more"', async () => {
    const { root } = await open('/issues')
    const ids = [...root.querySelectorAll<HTMLElement>('[data-board-card]')].map((each) => each.dataset['boardCard'])
    card(root, ids.at(-1)!).querySelector<HTMLElement>('[data-board-open]')!.focus()
    await key('j')
    expect(document.activeElement?.closest<HTMLElement>('[data-board-card]')?.dataset['boardCard']).toBe(ids.at(-1)!)
  })

  test('a filter does not hide that a column is full', async () => {
    const { root } = await open('/issues?assignee=leyla')
    const column = root.querySelector('[data-board-column="review"]')!
    expect(said(column.querySelector('h3'))).toContain('4 of at most 4 cards')
    expect(said(column.querySelector('.ui-board__sum'))).toMatch(/^\d shown, /)
  })

  test('a new card belongs to this cycle, this column and what the filter says', async () => {
    const app = await open('/issues?assignee=tomasz')
    const column = app.root.querySelector<HTMLElement>('[data-board-column="todo"]')!
    await press(button('New issue in To do', column))
    const field = column.querySelector<HTMLTextAreaElement>('textarea')!
    field.value = 'Log the supply voltage'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    await key('Enter', field)
    expect(stored(app, 'FW-229')).toMatchObject({ title: 'Log the supply voltage', status: 'todo', cycle: 29, assignee: 'tomasz', team: 'FW' })
  })

  test('the tabs without columns have a list and no switch', async () => {
    const { root } = await open('/issues?tab=backlog')
    expect(said(root.querySelector('main h1'))).toBe('16 days of work are in no cycle')
    expect(root.querySelectorAll('[data-board-column]').length).toBe(0)
    expect(root.querySelectorAll('[data-key]').length).toBe(6)
    expect(root.querySelector('[name="layout"]')).toBeNull()
  })
})

describe('the list', () => {
  test('stands in groups with their days, what is done is folded', async () => {
    const { root } = await open('/issues?layout=list')
    expect(groups(root)).toEqual(['To do 8, 12', 'In progress 7, 13', 'In review 4, 7', 'Done 22, 38'])
    expect(row(root, 'FW-200')).toBeNull()
    expect(said(root.querySelector('tfoot'))).toContain('70')
  })

  test('the address says what it is grouped by', async () => {
    const { root } = await open('/issues?layout=list&by=assignee')
    expect(groups(root)[0]).toStartWith('Björn Ekdahl')
  })

  test('two are moved to the next cycle at once, and back', async () => {
    const app = await open('/issues?layout=list')
    for (const id of ['FW-219', 'APP-138']) await press(row(app.root, id).querySelector('input'))
    const bar = app.root.querySelector<HTMLElement>('.ui-selection-bar')!
    expect(said(bar)).toContain('2 selected, 5 days')
    await press(bar.querySelector<HTMLElement>('[name="cycle"]'))
    expect(said(option('Cycle 30'))).toContain('34 of 67 days, 39 with these')
    await press(option('Cycle 30'))
    expect([stored(app, 'FW-219').cycle, stored(app, 'APP-138').cycle]).toEqual([30, 30])
    // They are gone from this tab, so nothing is ticked that nobody sees.
    expect(app.root.querySelector('[data-selecting]')).toBeNull()
    await press(button('Undo'))
    expect([stored(app, 'FW-219').cycle, stored(app, 'APP-138').cycle]).toEqual([29, 29])
  })

  test('owners that differ are taken away with one press, and a project is set behind the dots', async () => {
    const app = await open('/issues?layout=list')
    for (const id of ['FW-219', 'APP-138']) await press(row(app.root, id).querySelector('input'))
    const bar = (): HTMLElement => app.root.querySelector<HTMLElement>('.ui-selection-bar')!
    await press(bar().querySelector<HTMLElement>('[name="assignee"]'))
    await press(option('Nobody'))
    expect([stored(app, 'FW-219').assignee, stored(app, 'APP-138').assignee]).toEqual([null, null])
    await press(bar().querySelector<HTMLElement>('[aria-haspopup="menu"]'))
    await press(button('Project'))
    await press(button('No project'))
    expect([stored(app, 'FW-219').project, stored(app, 'APP-138').project]).toEqual([null, null])
  })

  test('a phone keeps one line of pickers: the priority is set behind the dots, and the row says it', async () => {
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 390 })
    onUnmountAll(() => Object.defineProperty(Element.prototype, 'clientWidth', own))
    const app = await open('/issues?layout=list')
    expect(said(row(app.root, 'FW-217'))).toContain('High')
    // The usual priority says nothing.
    expect(said(row(app.root, 'FW-219'))).not.toContain('Medium')
    await press(row(app.root, 'FW-219').querySelector('input'))
    const bar = app.root.querySelector<HTMLElement>('.ui-selection-bar')!
    expect([bar.querySelector('[name="priority"]'), bar.querySelector('[name="cycle"]')?.getAttribute('aria-label')]).toEqual([null, 'Cycle'])
    await press(bar.querySelector<HTMLElement>('[aria-haspopup="menu"]'))
    await press(button('Priority'))
    await press(button('Urgent'))
    expect(stored(app, 'FW-219').priority).toBe('urgent')
    expect(said(row(app.root, 'FW-219'))).toContain('Urgent')
  })

  test('a new one is written in its group, one after the other', async () => {
    const app = await open('/issues?layout=list&by=assignee')
    await press(button('New issue in Björn Ekdahl', app.root))
    const field = (): HTMLInputElement => app.root.querySelector<HTMLInputElement>('[name="new-title"]')!
    // The row it is written in is no issue without days.
    expect(said(app.root.querySelector('tfoot'))).toContain('70')
    expect(said(app.root.querySelector('tfoot'))).not.toContain('+')
    field().value = 'Check the torque of the new screws'
    field().dispatchEvent(new Event('input', { bubbles: true }))
    await key('Enter', field())
    const made = app.engine.store.tables.issues.find(({ title }) => title === 'Check the torque of the new screws')!
    expect(made).toMatchObject({ cycle: 29, assignee: 'bjoern', team: 'HW' })
    expect(field().value).toBe('')
    await key('Escape', field())
    expect(field()).toBeNull()
  })

  test('a title that was refused is not lost while the next one is written', async () => {
    const app = await open('/issues?layout=list&by=assignee')
    await press(button('New issue in Björn Ekdahl', app.root))
    const field = (): HTMLInputElement => app.root.querySelector<HTMLInputElement>('[name="new-title"]')!
    const write = async (text: string): Promise<void> => { field().value = text; field().dispatchEvent(new Event('input', { bubbles: true })); await settle() }
    await write('Check the torque')
    app.engine.show('refuse')
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await write('Order')
    await settle(10)
    app.engine.show('normal')
    expect(field().value).toBe('Order')
    expect(said(app.root.querySelector('.missed'))).toContain('“Check the torque” was not created:')
    await press(button('Retry', app.root.querySelector('.missed')!))
    expect(app.engine.store.tables.issues.some(({ title }) => title === 'Check the torque')).toBe(true)
    expect([field().value, app.root.querySelector('.missed')]).toEqual(['Order', null])
  })

  test('nothing found by a filter: it says which ones are set', async () => {
    const { root } = await open('/issues?layout=list&assignee=priya&priority=urgent')
    expect(said(root)).toContain('Set: Person is Priya Raghunathan and Priority is Urgent.')
  })

  test('nothing found: the way out is one press', async () => {
    const app = await open('/issues?layout=list&search=zzz')
    await press(button('Clear filters', app.root))
    expect(app.root.querySelectorAll('[data-key]').length).toBeGreaterThan(0)
  })
})

describe('the reports', () => {
  const heads = (root: ParentNode): string[] => [...root.querySelectorAll('thead th')].map(said).filter((words) => words !== '' && !words.startsWith('Select'))

  test('say what came in and when, and nothing that nobody has decided yet', async () => {
    const { root } = await open('/issues?tab=triage')
    expect(said(root.querySelector('main h1'))).toBe('Three reports wait to be accepted')
    expect(heads(root)).toEqual(['Number', 'Issue', 'Reported'])
    expect(said(row(root, 'FW-228').querySelector('.report'))).toStartWith('Two installers report that the display flickers')
    expect(root.querySelector('[name="by"]')).toBeNull()
    expect(root.querySelector('tfoot')).toBeNull()
  })

  test('cannot be put into a cycle past being accepted', async () => {
    const { root } = await open('/issues?tab=triage')
    await press(row(root, 'FW-228').querySelector('input'))
    const bar = root.querySelector<HTMLElement>('.ui-selection-bar')!
    expect(bar.querySelector('[name="cycle"], [name="status"]')).toBeNull()
    // Nor do days nobody has estimated count as none.
    expect(said(bar)).toContain('1 selected')
    expect(said(bar)).not.toContain('days')
    const all = await open('/issues?tab=open')
    const triage = all.root.querySelector<HTMLElement>('[data-group="triage"]')!
    expect(said(triage)).not.toContain('0')
    expect(row(all.root, 'FW-228').querySelector('[name="cycle"], [name="status"]')).toBeNull()
  })

  test('are answered one after the other: the next one takes the place, and declining needs a word', async () => {
    const app = await open('/issues?tab=triage&item=FW-228')
    const pane = (): HTMLElement => document.querySelector<HTMLElement>('.ui-detail-beside, dialog[open]')!
    const title = (): string => said(pane().querySelector('h2'))
    expect(title()).toBe('Display flickers at 10 % brightness')
    // As on Today: who has room gets it, in the cycle that is planned now.
    await press(button('Accept', pane()))
    expect(stored(app, 'FW-228')).toMatchObject({ status: 'todo', assignee: 'jonas', estimate: 1, cycle: 30 })
    expect(title()).toBe('Wall plate creaks when pressed')
    await press(button('Decline', pane()))
    expect(said(pane().querySelector('[role="alert"]'))).toBe('Say why, support passes it on.')
    const word = pane().querySelector<HTMLTextAreaElement>('textarea[name="text"]')!
    word.value = 'The next revision has a stiffer plate.'
    word.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(10)
    await press(button('Decline', pane()))
    expect([stored(app, 'HW-97').status, title()]).toEqual(['cancelled', 'Rooms are out of order after an import'])
    await choose(pane(), 'cycle', '0')
    await press(button('Accept', pane()))
    expect(stored(app, 'APP-145')).toMatchObject({ status: 'backlog', cycle: null, assignee: expect.any(String) as string })
    expect(pane()).toBeNull()
    expect(said(app.root.querySelector('main h1'))).toBe('Every report is answered')
  })
})
