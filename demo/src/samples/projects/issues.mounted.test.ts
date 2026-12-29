// Board and list of the issues: the same ones under the same address, changed on a card, in a cell and
// for all that are ticked.
import { describe, expect, test } from 'bun:test'
import { onUnmountAll, pressAway, settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'
import { havingRead, unanswered } from './testing'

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
/** An entry of a card's menu; they are made when the pointer comes to the card. */
async function entryOf(root: ParentNode, id: string, words: string): Promise<HTMLElement> {
  card(root, id).dispatchEvent(new PointerEvent('pointerenter'))
  await settle(2)
  return [...card(root, id).querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find((each) => said(each).startsWith(words))!
}
const menu = async (root: ParentNode, id: string, words: string): Promise<void> => press(await entryOf(root, id, words))
const option = (words: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((each) => said(each).includes(words))!

test('with no issue at all each tab offers the first one, never the way to a backlog that is empty, too', async () => {
  const main = (root: ParentNode): HTMLElement => root.querySelector('main')!
  for (const [path, heading] of [['/issues', 'Issues'], ['/issues?tab=backlog', 'Nothing is open'], ['/issues?tab=open', 'Nothing is open'], ['/issues?view=list', 'Issues']] as const) {
    const { root } = await open(path, { show: 'empty' })
    expect([path, said(root.querySelector('main h1')), button('Open the backlog', main(root)), said(root.querySelector('main .ui-empty-state [data-action="createIssue"]'))]).toEqual([path, heading, undefined as never, 'New issue'])
  }
  const app = await open('/issues', { show: 'empty' })
  await press(app.root.querySelector<HTMLElement>('main .ui-empty-state [data-action="createIssue"]'))
  expect(document.querySelector<HTMLSelectElement>('dialog[open] select[name="cycle"]')?.value).toBe('29')
})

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

  test('a card says both, what it waits for and what waits for it', async () => {
    const { root } = await open('/issues')
    expect(said(card(root, 'FW-214'))).toContain('waits for HW-88, holds up FW-221')
  })

  test('a day that is taken away is gone from the card at once', async () => {
    const app = await open('/issues?item=HW-88')
    const taken = await unanswered(app.engine, async () => {
      await press(document.querySelector<HTMLElement>('.ui-detail-beside [name="due"], dialog[open] [name="due"]'))
      await press(option('No due date'))
    })
    expect(said(card(app.root, 'HW-88'))).toContain('Rework the antenna match')
    expect(said(card(app.root, 'HW-88'))).not.toContain('Due')
    taken()
    await settle(10)
    expect(stored(app, 'HW-88').due).toBeNull()
  })

  test('a move that is taken back leaves the issue, its history and what was asked as they were', async () => {
    const app = await open('/issues')
    const { issues, entries } = structuredClone(app.engine.store.tables)
    await menu(app.root, 'FW-209', 'In progress')
    expect(stored(app, 'FW-209').status).toBe('doing')
    await press(button('Undo'))
    expect(app.engine.store.tables.issues).toEqual(issues)
    expect(app.engine.store.tables.entries).toEqual(entries)
  })

  test('Done takes no card that still waits, and says for what', async () => {
    const app = await open('/issues')
    const entry = await entryOf(app.root, 'FW-214', 'Done')
    expect([entry.getAttribute('aria-disabled'), said(entry)]).toEqual(['true', expect.stringContaining('It waits for HW-88.')])
    expect((await entryOf(app.root, 'HW-88', 'Done')).getAttribute('aria-disabled')).toBeNull()
  })

  test('what nobody has estimated is counted beside the days', async () => {
    const app = await open('/issues')
    app.engine.context.update('issues', 'FW-217', { estimate: null })
    await settle(10)
    expect(said(app.root.querySelector('[data-board-column="todo"] .ui-board__sum'))).toBe('11 days, 1 not estimated')
  })

  test('an issue the filter leaves out leads on to the first of those that are there', async () => {
    const { root } = await open('/issues?assignee=leyla&item=HW-88')
    const pane = document.querySelector<HTMLElement>('.ui-detail-beside, dialog[open]')!
    const [first] = [...root.querySelectorAll<HTMLElement>('[data-board-card]')].map((each) => each.dataset['boardCard'])
    await press(pane.querySelector<HTMLElement>('[aria-label="Next"], [aria-label^="Next"]'))
    expect(said(document.querySelector('.ui-detail-beside, dialog[open]'))).toContain(first!)
  })

  test('a title half written, and one that was refused, are there again after a look at the list and at another tab', async () => {
    const app = await open('/issues')
    const column = (): HTMLElement => app.root.querySelector<HTMLElement>('[data-board-column="todo"]')!
    const write = async (text: string): Promise<void> => {
      const field = column().querySelector<HTMLTextAreaElement>('textarea')!
      field.value = text
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await settle()
    }
    await press(button('New issue in To do', column()))
    await write('Order the screws')
    app.engine.show('refuse')
    column().querySelector('textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await write('Log the supply')
    await settle(10)
    app.engine.show('normal')
    expect(said(column().querySelector('[data-refused]'))).toContain('Order the screws')
    await app.router.replace('/issues?layout=list')
    await settle(10)
    expect(app.root.querySelector('[data-board-column]')).toBeNull()
    // The list asks for its own order now, and J goes through its rows.
    expect(row(app.root, 'FW-217')).toBeTruthy()
    await app.router.replace('/issues?tab=backlog')
    await settle(10)
    expect(app.root.querySelectorAll('[data-key]').length).toBe(6)
    await app.router.replace('/issues')
    await settle(10)
    expect([column().querySelector('textarea')!.value, said(column().querySelector('[data-refused]'))]).toEqual(['Log the supply', expect.stringContaining('Order the screws')])
    expect(app.root.querySelectorAll('[data-board-column="todo"] [data-board-card]').length).toBe(8)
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

  test('beside an open issue a letter means the card that has the focus, and in the open one that one', async () => {
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 1400 })
    onUnmountAll(() => Object.defineProperty(Element.prototype, 'clientWidth', own))
    const app = await open('/issues?item=FW-214')
    card(app.root, 'FW-217').querySelector<HTMLElement>('[data-board-open]')!.focus()
    await key('a')
    await press(option('Jonas'))
    expect([stored(app, 'FW-217').assignee, stored(app, 'FW-214').assignee]).toEqual(['jonas', 'tomasz'])
    document.querySelector<HTMLElement>('.ui-detail-beside h2, dialog[open] h2')!.focus()
    await key('a')
    await press(option('Leyla'))
    expect([stored(app, 'FW-217').assignee, stored(app, 'FW-214').assignee]).toEqual(['jonas', 'leyla'])
  })

  test('says who looks at it also where it waits or is waited for', async () => {
    const app = await open('/issues')
    app.engine.context.update('issues', 'FW-209', { blockedBy: ['HW-88'] })
    await settle(10)
    expect(said(card(app.root, 'FW-209').querySelector('.ui-board__note'))).toBe('Waits for HW-88 and your review')
    app.engine.context.update('issues', 'FW-209', { reviewer: 'jonas' })
    await settle(10)
    expect(said(card(app.root, 'FW-209').querySelector('.ui-board__note'))).toBe('Waits for HW-88, Jonas reviews it')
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
    expect(said(column.querySelector('h3'))).toContain('4 cards: full, no more than 4 should stand here')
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

  test('what is done keeps its cycle: the button says how many of the ticked ones it moves', async () => {
    const app = await open('/issues?layout=list')
    await press(app.root.querySelector<HTMLElement>('[data-group="done"] button'))
    for (const id of ['FW-219', 'FW-200']) await press(row(app.root, id).querySelector('input'))
    const bar = (): HTMLElement => app.root.querySelector<HTMLElement>('.ui-selection-bar')!
    expect(said(bar())).toContain('Move the open one')
    await press(bar().querySelector<HTMLElement>('[name="cycle"]'))
    await press(option('Backlog'))
    expect([stored(app, 'FW-219').cycle, stored(app, 'FW-200').cycle]).toEqual([null, 29])
    // Only the one that is done is left.
    expect([said(bar()), bar().querySelector('[name="cycle"]')]).toEqual([expect.stringContaining('1 selected'), null])
  })

  test('a letter means the ticked ones, wherever the focus is', async () => {
    const app = await open('/issues?layout=list')
    for (const id of ['FW-219', 'APP-138']) await press(row(app.root, id).querySelector('input'))
    row(app.root, 'FW-217').querySelector<HTMLElement>('[data-stop], a')!.focus()
    await key('y')
    await press(option('Cycle 30'))
    expect(['FW-219', 'APP-138', 'FW-217'].map((id) => stored(app, id).cycle)).toEqual([30, 30, 29])
  })

  test('a report that is not accepted yet has nothing to choose there, and a letter says why', async () => {
    const app = await open('/issues?tab=open&layout=list')
    expect(['status', 'assignee', 'priority', 'estimate', 'cycle'].filter((name) => row(app.root, 'FW-228').querySelector(`[name="${name}"]`))).toEqual([])
    row(app.root, 'FW-228').querySelector<HTMLElement>('[data-stop], a')!.focus()
    await key('p')
    expect(document.querySelector('.quick [role="option"]')).toBeNull()
    expect(said(document.body)).toContain('FW-228 is a report. Accept or decline it first.')
  })

  test('nor has what is done another cycle', async () => {
    const now = await open('/issues?layout=list')
    await press(now.root.querySelector<HTMLElement>('[data-group="done"] button'))
    row(now.root, 'FW-200').querySelector<HTMLElement>('[data-stop], a')!.focus()
    await key('y')
    expect(document.querySelector('.quick [role="option"]')).toBeNull()
    expect(said(document.body)).toContain('FW-200 is done and stays in its cycle.')
  })

  test('what is ticked while others are being deleted stays ticked', async () => {
    const app = await open('/issues?tab=triage')
    await press(row(app.root, 'FW-228').querySelector('input'))
    const remove = (): HTMLElement => app.root.querySelector<HTMLElement>('[data-action="bulkDeleteIssues"]')!
    const answer = await unanswered(app.engine, () => press(remove()))
    expect(remove().getAttribute('aria-busy')).toBe('true')
    await press(row(app.root, 'HW-97').querySelector('input'))
    answer()
    await settle(10)
    expect([app.engine.store.tables.issues.some(({ id }) => id === 'FW-228'), row(app.root, 'HW-97').querySelector('input')!.checked]).toEqual([false, true])
  })

  test.each([['-2', undefined], ['1/2', undefined], ['0.3', undefined], ['0,5', 0.5], ['4 days', 4], ['12', 12]])('days typed as "%s"', async (text, days) => {
    const app = await open('/issues?layout=list')
    await press(row(app.root, 'FW-217').querySelector<HTMLElement>('[name="estimate"]'))
    const box = document.querySelector<HTMLInputElement>('[role="combobox"][aria-expanded="true"], input[role="combobox"]')!
    box.value = text
    box.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(10)
    await key('Enter', box)
    expect(stored(app, 'FW-217').estimate).toBe(days ?? 1)
  })

  test('nothing is written into Triage in All open', async () => {
    const { root } = await open('/issues?tab=open')
    expect([button('New issue in Triage', root), button('New issue in To do', root)]).toEqual([undefined, expect.anything()])
  })

  test('a new one that is refused after somebody went on with Tab is there with its reason', async () => {
    const app = await open('/issues?layout=list')
    await press(button('New issue in To do', app.root))
    const field = (): HTMLInputElement | null => app.root.querySelector<HTMLInputElement>('[name="new-title"]')
    field()!.value = 'Order the screws'
    field()!.dispatchEvent(new Event('input', { bubbles: true }))
    const enter = (): Promise<void> => key('Enter', field()!)
    // Enter that only ends a word of an input method sends nothing.
    field()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }))
    expect(field()!.value).toBe('Order the screws')
    let answer = await unanswered(app.engine, enter)
    button('New issue in To do', app.root).focus()
    await settle(10)
    answer('refuse')
    await settle(10)
    expect([field()?.value, said(app.root.querySelector('.new .refused'))]).toEqual(['Order the screws', expect.stringMatching(/\w/)])
    app.engine.show('normal')
    answer = await unanswered(app.engine, enter)
    button('New issue in To do', app.root).focus()
    answer()
    await settle(10)
    expect([field(), app.engine.store.tables.issues.some(({ title }) => title === 'Order the screws')]).toEqual([null, true])
  })

  test('a title half written is there again when its group is folded and opened', async () => {
    const app = await open('/issues?layout=list')
    await press(button('New issue in To do', app.root))
    const field = (): HTMLInputElement | null => app.root.querySelector<HTMLInputElement>('[name="new-title"]')
    field()!.value = 'Order the screws'
    field()!.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(10)
    const all = app.root.querySelector<HTMLInputElement>('thead input[type="checkbox"]')!
    // The row it is written in is none to tick.
    expect(field()!.closest('tr')!.querySelector('input[type="checkbox"]')).toBeNull()
    await press(all)
    expect([all.checked, all.indeterminate]).toEqual([true, false])
    await press(all)
    expect(app.root.querySelector('.ui-selection-bar:not([inert])')).toBeNull()
    await press(app.root.querySelector<HTMLElement>('[data-group="todo"] button'))
    expect(field()).toBeNull()
    await press(app.root.querySelector<HTMLElement>('[data-group="todo"] button'))
    expect(field()!.value).toBe('Order the screws')
    await key('Escape', field()!)
    await press(button('New issue in To do', app.root))
    expect(field()!.value).toBe('')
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

  test('the plus of a group opens the field there, also while it stands empty in another one or in its own', async () => {
    const app = await open('/issues?tab=open')
    for (const group of ['To do', 'Backlog', 'Backlog', 'To do']) {
      await pressAway(button(`New issue in ${group}`, app.root)!, () => undefined)
      await settle(10)
      const field = app.root.querySelector<HTMLInputElement>('[name="new-title"]')
      let head = field?.closest('tr')?.previousElementSibling
      while (head && !head.querySelector('.group')) head = head.previousElementSibling
      expect([said(head?.querySelector('.group')), document.activeElement === field]).toEqual([group, true])
    }
    await pressAway(document.body, () => undefined)
    expect(app.root.querySelector('[name="new-title"]')).toBeNull()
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
    word.focus()
    await key('Enter', word)
    expect([stored(app, 'HW-97').status, title()]).toEqual(['cancelled', 'Rooms are out of order after an import'])
    // Out of the field one stands at the name of the next one, not at some button of its field.
    expect(document.activeElement).toBe(pane().querySelector('h2'))
    await choose(pane(), 'cycle', '0')
    await press(button('Accept', pane()))
    expect(stored(app, 'APP-145')).toMatchObject({ status: 'backlog', cycle: null, assignee: expect.any(String) as string })
    expect(pane()).toBeNull()
    expect(said(app.root.querySelector('main h1'))).toBe('Every report is answered')
  })
})
