// Today as a person uses it: four answers are four presses, each can be taken back, and what is
// typed is never lost.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'
import { havingRead, unanswered } from './testing'

type Open = OpenSample<Tables, Shown>
const open = (path = '/', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const inList = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('[data-pane="list"] .ui-item')]
const rows = (root: ParentNode, section: string): string[] => inList(root).map((row) => row.dataset['row']!).filter((id) => id.startsWith(section))
const requests = (root: ParentNode): string[] => ['review', 'dates', 'report', 'question'].flatMap((kind) => rows(root, kind))
const row = (root: ParentNode, id: string): HTMLElement => root.querySelector<HTMLElement>(`[data-pane="list"] [data-row="${id}"] .ui-item__press`)!
const chosen = (root: ParentNode): string | undefined => inList(root).find((each) => each.hasAttribute('data-current'))?.dataset['row']
/** The row that has the focus. */
const at = (): string | undefined => document.activeElement?.closest<HTMLElement>('[data-row]')?.dataset['row']
const pane = (root: ParentNode): Element => root.querySelector('[data-pane="main"]')!
const waiting = (root: ParentNode): string => said(root.querySelector('.ui-app-shell__nav .ui-nav-entry__count'))
const act = (root: ParentNode, label: string): HTMLButtonElement => [...pane(root).querySelectorAll<HTMLButtonElement>('button')].find((button) => said(button).startsWith(label))!
const undo = (): HTMLButtonElement => [...document.querySelectorAll('button')].find((button) => said(button) === 'Undo')!

/** On a phone: the list is what is on the screen. */
const isList = (root: ParentNode): boolean => root.querySelector('[data-pane="list"]')!.getAttribute('data-place') === 'here'
const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!

/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  havingRead()
  element!.click()
  await settle(10)
}
async function key(name: string, init: KeyboardEventInit = {}, on: Element = document.activeElement ?? document.body): Promise<void> {
  on.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name.length === 1 ? `Key${name.toUpperCase()}` : name, bubbles: true, cancelable: true, ...init }))
  await settle(10)
}
async function write(root: ParentNode, text: string): Promise<void> {
  const field = pane(root).querySelector('textarea')!
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}

describe('what waits', () => {
  test('stands there oldest first, and the first one is open', async () => {
    const { root } = await open()
    expect(said(root.querySelector('main h1'))).toBe('Four things wait for you')
    expect(inList(root).slice(0, 4).map((each) => each.dataset['row'])).toEqual(['review:FW-209', 'dates:p1', 'report:FW-228', 'question:FW-214'])
    expect(waiting(root)).toBe('4')
    expect(chosen(root)).toBe('review:FW-209')
    expect(said(pane(root).querySelector('h2'))).toBe('Keep the schedule when the clock is lost')
    expect(said(pane(root).querySelector('.asked'))).toContain('the schedule came back 40 seconds after')
    expect(rows(root, 'work')).toEqual(['work:FW-212', 'work:FW-217', 'work:FW-218'])
    expect(said(root.querySelector('.sum'))).toBe('3 days')
    expect(rows(root, 'blocked').map((id) => said(row(root, id)))).toEqual(['Radio drops off the mesh after a brown-outFW-214Waits for HW-88 from Matteodue tomorrow', 'Freeze the radio parameter tableFW-221Waits for FW-214 from Tomaszdue Friday'])
  })

  test('is done with four answers at the same place, each followed by the next one', async () => {
    const { root, engine } = await open()
    const { tables } = engine.store
    const issue = (id: string) => tables.issues.find((each) => each.id === id)!

    await press(act(root, 'Approve'))
    expect(issue('FW-209').status).toBe('done')
    expect([chosen(root), waiting(root), said(root.querySelector('main h1'))]).toEqual(['dates:p1', '3', 'Three things wait for you'])

    expect(said(pane(root).querySelector('figcaption'))).toBe('“Test lab” is booked for 8 Mar. Room before it: 5 working days, then none. Nothing else moves.')
    await press(act(root, 'Accept the dates'))
    expect(tables.phases.find(({ id }) => id === tables.proposals[0]!.phase)).toMatchObject({ start: '2027-03-01', end: '2027-03-05' })
    expect([chosen(root), waiting(root)]).toEqual(['report:FW-228', '2'])

    await press(act(root, 'Accept'))
    expect(issue('FW-228')).toMatchObject({ status: 'todo', assignee: 'jonas', estimate: 1, cycle: 30, priority: 'medium' })
    expect([chosen(root), waiting(root)]).toEqual(['question:FW-214', '1'])

    await write(root, 'Yes, 3 µA are fine for the pilot.')
    await press(act(root, 'Send answer'))
    expect(tables.entries.at(-1)).toMatchObject({ issue: 'FW-214', by: 'ines', text: 'Yes, 3 µA are fine for the pilot.' })
    expect(said(root.querySelector('main h1'))).toBe('Nothing waits for you')
    expect(root.querySelector('.ui-app-shell__nav .ui-nav-entry__count')).toBeNull()
    // The own work is next.
    expect(chosen(root)).toBe('work:FW-212')
  })

  test('does not take the second half of a double click for the next answer', async () => {
    const { root, engine } = await open()
    const click = async (label: string): Promise<void> => {
      act(root, label).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      await settle(10)
    }
    havingRead()
    await click('Approve')
    await click('Accept the dates')
    expect(engine.store.tables.proposals[0]!.answer).toBeUndefined()
    havingRead()
    await click('Accept the dates')
    expect(engine.store.tables.proposals[0]!.answer).toBeDefined()
  })

  test('comes back with Undo, with the words that were typed', async () => {
    const { root, engine } = await open()
    const before = structuredClone(engine.store.tables.issues)
    await write(root, 'Good work.')
    await press(act(root, 'Approve'))
    expect(requests(root)).not.toContain('review:FW-209')
    await press(undo())
    expect(engine.store.tables.issues).toEqual(before)
    expect([chosen(root), waiting(root), pane(root).querySelector('textarea')!.value]).toEqual(['review:FW-209', '4', 'Good work.'])
  })

  test('taken back, it is still the answer that was chosen: the key does not approve what was sent back', async () => {
    const { root, engine } = await open()
    const status = (): string => engine.store.tables.issues.find(({ id }) => id === 'FW-209')!.status
    await write(root, 'The mark is too small.')
    await press(act(root, 'Ask for changes'))
    expect(status()).toBe('doing')
    await press(undo())
    expect([chosen(root), pane(root).querySelector('textarea')!.value, act(root, 'Ask for changes').dataset['variant']]).toEqual(['review:FW-209', 'The mark is too small.', 'primary'])
    havingRead()
    await key('Enter', { ctrlKey: true })
    expect(status()).toBe('doing')
  })
})

describe('what is open', () => {
  test('takes the first press: nothing was answered before it', async () => {
    const { root, engine } = await open()
    await new Promise((resolve) => setTimeout(resolve, 2))
    act(root, 'Approve').click()
    await settle(10)
    expect(engine.store.tables.issues.find(({ id }) => id === 'FW-209')!.status).toBe('done')
  })

  test('stays the same issue when a colleague finishes what it waited for, and says so', async () => {
    const app = await open('/?item=blocked:FW-214')
    expect(said(pane(app.root).querySelector('h2'))).toBe('Radio drops off the mesh after a brown-out')
    await app.engine.fetch('/api/v1/calls/moveIssue?id=HW-88', { method: 'POST', body: JSON.stringify({ status: 'done', position: 5 }) })
    await settle(10)
    expect(chosen(app.root)).toBe('question:FW-214')
    expect(said(pane(app.root).querySelector('h2'))).toBe('Radio drops off the mesh after a brown-out')
    expect(said(document.body)).toContain('FW-214 waits for nothing any more.')
  })

  test('stays open when something older comes in over it', async () => {
    const { root, engine } = await open('/?item=dates:p1')
    await press(act(root, 'Accept the dates'))
    expect(chosen(root)).toBe('report:FW-228')
    engine.context.insert('entries', { id: 'q9', issue: 'FW-209', by: 'jonas', at: '2027-02-01T09:00:00', text: '@Ines does it need a new display?' })
    await settle(10)
    expect([rows(root, 'question'), chosen(root)]).toEqual([['question:FW-209', 'question:FW-214'], 'report:FW-228'])
  })

  test('a word to somebody else beside a question is a comment, and the question still waits', async () => {
    const { root, engine } = await open('/?item=question:FW-214')
    await write(root, '@Matteo is that so on rev C, too?')
    await press(act(root, 'Send comment'))
    expect(engine.store.tables.entries.at(-1)).toMatchObject({ issue: 'FW-214', text: '@Matteo is that so on rev C, too?' })
    expect([chosen(root), waiting(root), pane(root).querySelector('textarea')!.value]).toEqual(['question:FW-214', '4', ''])
  })

  test('the plan of a report stands still while it is accepted', async () => {
    const { root, engine } = await open('/?item=report:FW-228')
    const answer = await unanswered(engine, () => press(act(root, 'Accept')))
    expect(pane(root).querySelector<HTMLFieldSetElement>('.accept fieldset')!.disabled).toBe(true)
    answer('refuse')
    await settle(10)
    expect(pane(root).querySelector<HTMLFieldSetElement>('.accept fieldset')!.disabled).toBe(false)
  })
})

describe('an answer that needs a word', () => {
  test.each([
    ['review:FW-209', 'Ask for changes', 'Say what is missing, Leyla gets it with the issue.'],
    ['dates:p1', 'Keep the old dates', 'Say why the dates stay, Ruth plans with your answer.'],
    ['report:FW-228', 'Decline', 'Say why, support passes it on.'],
    ['question:FW-214', 'Send answer', 'Write the answer first.'],
  ])('%s: %s', async (item, label, missing) => {
    const { root } = await open(`/?item=${item}`)
    await press(act(root, label))
    const field = pane(root).querySelector('textarea')!
    expect(said(pane(root).querySelector('.answer'))).toContain(missing)
    expect(document.activeElement).toBe(field)
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(waiting(root)).toBe('4')
    await write(root, 'Because of the pilot.')
    expect(field.getAttribute('aria-invalid')).toBeNull()
    await press(act(root, label))
    expect(waiting(root)).toBe('3')
  })

  test('waits for it: Ctrl and Enter sends that answer and not the first one, until Escape takes it back', async () => {
    const { root, engine } = await open()
    const status = (): string => engine.store.tables.issues.find(({ id }) => id === 'FW-209')!.status
    const send = (): Promise<void> => { havingRead(); return key('Enter', { ctrlKey: true }) }
    await press(act(root, 'Ask for changes'))
    await send()
    expect(status()).toBe('review')
    await key('Escape')
    await press(act(root, 'Ask for changes'))
    // Another entry in between changes nothing about it.
    await key('j', {}, row(root, 'review:FW-209'))
    await key('k')
    await write(root, 'The mark is too small.')
    await send()
    expect(status()).toBe('doing')
  })

  test('after a reload the word is still for the answer it was written for', async () => {
    const before = await open()
    await press(act(before.root, 'Ask for changes'))
    await write(before.root, 'The mark is too small.')
    const { root, engine } = await open()
    expect(pane(root).querySelector('textarea')!.value).toBe('The mark is too small.')
    havingRead()
    await key('Enter', { ctrlKey: true })
    expect(engine.store.tables.issues.find(({ id }) => id === 'FW-209')!.status).toBe('doing')
  })

  test('taken back with Escape, the first answer is the one the key sends again', async () => {
    const { root, engine } = await open()
    await press(act(root, 'Ask for changes'))
    await key('Escape')
    expect(pane(root).querySelector('textarea')!.getAttribute('aria-invalid')).toBeNull()
    havingRead()
    await key('Enter', { ctrlKey: true })
    expect(engine.store.tables.issues.find(({ id }) => id === 'FW-209')!.status).toBe('done')
  })

  test('keeps it while another one is looked at', async () => {
    const { root } = await open()
    await write(root, 'The clock drifts')
    await key('j')
    expect([chosen(root), pane(root).querySelector('textarea')!.value]).toEqual(['dates:p1', ''])
    await key('k')
    expect(pane(root).querySelector('textarea')!.value).toBe('The clock drifts')
  })

  test('begun and not sent, the list says so while another one is open', async () => {
    const { root } = await open()
    const begun = (): string[] => inList(root).filter((each) => said(each).includes('Answer begun')).map((each) => each.dataset['row']!)
    await write(root, 'The clock drifts')
    expect(begun()).toEqual([])
    await press(row(root, 'question:FW-214'))
    expect(begun()).toEqual(['review:FW-209'])
    await press(row(root, 'review:FW-209'))
    await write(root, '')
    await press(row(root, 'question:FW-214'))
    expect(begun()).toEqual([])
  })

  test('says it at the field when the server refuses', async () => {
    const { root } = await open('/', { show: 'refuse' })
    await write(root, 'Good work.')
    await press(act(root, 'Approve'))
    expect([chosen(root), waiting(root), pane(root).querySelector('textarea')!.value]).toEqual(['review:FW-209', '4', 'Good work.'])
    expect(pane(root).querySelector('[role="alert"], .ui-field__error')).not.toBeNull()
  })
})

describe('an answer the server takes its time for, or does not take', () => {
  const statusOf = ({ engine }: Open, id: string): string => engine.store.tables.issues.find((each) => each.id === id)!.status
  const comments = ({ engine }: Open, id: string): number => engine.store.tables.entries.filter(({ issue, by, text }) => issue === id && by === 'ines' && text !== undefined).length

  test('refused, it is still the one the key sends: never the other one', async () => {
    const app = await open('/', { show: 'refuse' })
    await write(app.root, 'The mark is too small.')
    await press(act(app.root, 'Ask for changes'))
    expect(statusOf(app, 'FW-209')).toBe('review')
    expect(act(app.root, 'Ask for changes').dataset['variant'] ?? act(app.root, 'Ask for changes').className).toContain('primary')
    app.engine.show('normal')
    havingRead()
    await key('Enter', { ctrlKey: true })
    expect(statusOf(app, 'FW-209')).toBe('doing')
  })

  test('left and come back to while it is on its way, it is not sent twice', async () => {
    const app = await open('/?item=question:FW-214')
    await write(app.root, 'Yes, for the pilot.')
    const before = comments(app, 'FW-214')
    const answer = await unanswered(app.engine, () => press(act(app.root, 'Send answer')))
    await press(row(app.root, 'work:FW-212'))
    await press(row(app.root, 'question:FW-214'))
    expect(act(app.root, 'Send answer').getAttribute('aria-busy')).toBe('true')
    havingRead()
    await key('Enter', { ctrlKey: true })
    await press(act(app.root, 'Send answer'))
    answer()
    await settle(10)
    expect([comments(app, 'FW-214') - before, waiting(app.root)]).toEqual([1, '3'])
  })

  test('refused after somebody went on, it says so there, and the words are at their request', async () => {
    const app = await open('/')
    await write(app.root, 'The mark is too small.')
    const answer = await unanswered(app.engine, () => press(act(app.root, 'Ask for changes')))
    await press(row(app.root, 'work:FW-212'))
    answer('refuse')
    await settle(10)
    expect(said(document.querySelector('.ui-toasts, [data-toasts], .ui-toast'))).toContain('Ask for changes')
    await press(row(app.root, 'review:FW-209'))
    expect(pane(app.root).querySelector('textarea')!.value).toBe('The mark is too small.')
    expect(pane(app.root).querySelector('[role="alert"], .ui-field__error')).not.toBeNull()
  })

  test('a word begun at the review is not the answer to a question about the same issue', async () => {
    const app = await open('/')
    app.engine.context.insert('entries', { id: 'q9', issue: 'FW-209', by: 'jonas', at: '2027-02-10T09:00:00', text: '@Ines does it need a new display?' })
    await settle(10)
    await write(app.root, 'The mark is too small.')
    await press(row(app.root, 'question:FW-209'))
    expect(pane(app.root).querySelector('textarea')!.value).toBe('')
    await write(app.root, 'No.')
    await press(act(app.root, 'Send answer'))
    await press(row(app.root, 'review:FW-209'))
    expect([statusOf(app, 'FW-209'), pane(app.root).querySelector('textarea')!.value]).toEqual(['review', 'The mark is too small.'])
  })
})

describe('with the keys', () => {
  test('J and K walk through all three lists and take the focus along', async () => {
    const { root } = await open()
    const all = inList(root).map((each) => each.dataset['row'])
    const seen = [chosen(root)]
    row(root, all[0]!).focus()
    for (let n = 1; n < all.length; n++) {
      await key('j')
      seen.push(chosen(root))
      expect(at()).toBe(chosen(root))
    }
    expect(seen).toEqual(all)
    await key('j')
    expect(chosen(root)).toBe(all.at(-1)!)
    await key('ArrowUp')
    expect(chosen(root)).toBe(all.at(-2)!)
  })

  test('Ctrl and Enter answers, from the list and from the field, and the focus goes to the next one', async () => {
    const { root } = await open()
    row(root, 'review:FW-209').focus()
    havingRead()
    await key('Enter', { ctrlKey: true })
    // Pressed twice in a moment, the second one is not meant for what nobody has read yet.
    await key('Enter', { ctrlKey: true })
    expect(at()).toBe('dates:p1')
    pane(root).querySelector('textarea')!.focus()
    havingRead()
    await key('Enter', { ctrlKey: true })
    expect(chosen(root)).toBe('report:FW-228')
    expect(document.activeElement).toBe(pane(root).querySelector('h2'))
  })
})

describe('on a phone', () => {
  beforeEach(() => { Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 390 }) })
  afterEach(() => { Object.defineProperty(Element.prototype, 'clientWidth', own) })

  test('the key answers only what is open, and Back leads to the list', async () => {
    const { root, engine, router } = await open()
    const status = (): string => engine.store.tables.issues.find(({ id }) => id === 'FW-209')!.status
    havingRead()
    await key('Enter', { ctrlKey: true })
    expect([status(), isList(root)]).toEqual(['review', true])
    await press(row(root, 'review:FW-209'))
    expect(isList(root)).toBe(false)
    await press(act(root, 'Approve'))
    expect([status(), router.currentRoute.value.query['item'], isList(root)]).toEqual(['done', 'dates:p1', false])
    await router.replace({ query: {} })
    await settle(10)
    expect(isList(root)).toBe(true)
  })

  test('a link leads to its entry at once, not over the list', async () => {
    const { root, router } = await open('/?item=review:FW-209', { show: 'loading' })
    expect(isList(root)).toBe(false)
    await press(root.querySelector<HTMLElement>('[data-pane="main"] .ui-pane-head button'))
    expect([isList(root), router.currentRoute.value.query['item']]).toEqual([true, undefined])
  })

  test('the arrows go from the row that has the focus to its neighbour', async () => {
    const { root } = await open()
    row(root, 'report:FW-228').focus()
    await key('ArrowDown')
    expect(at()).toBe('question:FW-214')
    await key('ArrowUp')
    await key('k')
    expect([at(), isList(root)]).toEqual(['dates:p1', true])
  })
})

describe('what hangs on an answer', () => {
  test('stands over the matter: what the issue waits for, and what waits for it', async () => {
    const { root } = await open('/?item=question:FW-214')
    expect([...pane(root).querySelectorAll('.hangs li')].map(said)).toEqual([expect.stringContaining('HW-88 Rework the antenna match on board rev C') as string, expect.stringContaining('FW-221 Freeze the radio parameter table') as string])
  })
})

describe('the own work', () => {
  test('goes one step further', async () => {
    const { root, engine } = await open('/?item=work:FW-217')
    const issue = () => engine.store.tables.issues.find(({ id }) => id === 'FW-217')!
    await press(act(root, 'Start'))
    expect(issue().status).toBe('doing')
    await press(act(root, 'Ask for review'))
    expect(issue().status).toBe('review')
    expect(rows(root, 'work')).not.toContain('work:FW-217')
  })

  test('a box that is ticked stands in the history', async () => {
    const { root } = await open('/?item=question:FW-214')
    expect(said(pane(root).querySelector('.count'))).toBe('2 of 4 done')
    await press(pane(root).querySelectorAll<HTMLElement>('input[type="checkbox"]')[2])
    expect(said(pane(root).querySelector('.count'))).toBe('3 of 4 done')
    expect(said([...pane(root).querySelectorAll('.history [data-entry]')].at(-1))).toContain('Ines Kallweit ticked “100 dips on three boards without a loss”')
  })
})

describe('the states', () => {
  test('nothing at all', async () => {
    const { root } = await open('/', { show: 'empty' })
    expect(said(root.querySelector('main h1'))).toBe('Nothing waits for you')
    expect(said(root.querySelector('main'))).toContain('Nothing is planned yet')
    await press(root.querySelector<HTMLElement>('main [data-action="createIssue"]'))
    expect(document.querySelector<HTMLDialogElement>('dialog[open]')?.textContent).toContain('New issue')
  })
  test('a read that fails says so and can be asked again', async () => {
    const { root } = await open('/', { show: 'error' })
    expect(said(root.querySelector('main h1'))).toBe('Today')
    expect(root.querySelector('main [role="alert"]')).not.toBeNull()
    expect([...root.querySelectorAll('main button')].map(said)).toContain('Retry')
  })
  test('on its way', async () => {
    const { root } = await open('/', { show: 'loading' })
    expect(root.querySelector('main [aria-busy="true"]')).not.toBeNull()
    expect(root.querySelector('[data-row]')).toBeNull()
  })
})
