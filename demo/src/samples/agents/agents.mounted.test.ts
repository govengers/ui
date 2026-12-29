// An agent as a person teaches it: every right with what it did this month, a draft that is not live until it
// is published, and limits that say what they would have done before anybody sets them.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Ref } from 'vue'
import { settle } from '../../../../scripts/test/mount'
import type { Showing } from '../sample'
import { openSample } from '../testing'
import { commands, perform, type CommandName, type InputOf } from './commands'
import { useStore } from './store'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const named = (root: ParentNode, name: string): HTMLElement | undefined => all(root, 'button, a').find((each) => text(each) === name)
async function press(element: Element | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  ;(element as HTMLElement).click()
  await settle(8)
}
async function fill(field: Element | null, value: string): Promise<void> {
  expect(field).toBeTruthy()
  ;(field as HTMLInputElement).value = value
  field!.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
}
const open = (path: string, show: Showing = 'normal') => openSample('agents', path, { show })
const tool = (root: ParentNode, id: string) => root.querySelector<HTMLElement>(`[data-tool="${id}"]`)!
const bar = (root: ParentNode) => root.querySelector<HTMLElement>('.draft:not(.draft-leave-active)')
/** A slow server takes its time. */
const later = async (milliseconds: number): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, milliseconds)); await settle(8) }
const undo = (): HTMLElement | undefined => all(document, '.ui-toast button').filter((each) => text(each) === 'Undo').at(-1)
const mode = (root: ParentNode, id: string, value: string) => press(root.querySelector(`[name="${id}.mode"][value="${value}"]`))

const limitOf = (id: string) => useStore().state.value.agents.find((each) => each.id === id)!.perRun

const narrow = globalThis.matchMedia
beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
afterAll(() => { globalThis.matchMedia = narrow })

describe('the agents', () => {
  test('each stands in the list with what it did, and what an agent may do stands beside what came of it', async () => {
    const { root, router } = await open('/agents')
    expect(router.currentRoute.value.fullPath).toBe('/agents/freight')
    expect(all(root, '[data-pane="list"] a[href^="/agents/"]')).toHaveLength(8)
    expect(text(root.querySelector('[data-pane="list"] a[href="/agents/refunds"]')?.parentElement)).toContain('62 refunds')
    // The month is said once over the list, and what is in the list not again beside the name.
    expect(all(root, '[data-pane="list"] .ui-pane-head__subtitle').map(text)).toEqual(['In November'])
    await press(root.querySelector('[data-pane="list"] a[href="/agents/refunds"]'))
    expect(text(root.querySelector('.job'))).toBe('Pay back guests of cancelled sailings. €6.88 this month')
    // What it asks people for is what one comes to change, so it stands first; the switch does not move the row.
    const order = (): (string | undefined)[] => all(root, '.tool').map((each) => each.dataset['tool'])
    expect(order()[0]).toBe('pay')
    const before = order()
    await mode(root, 'pay', 'alone')
    expect(order()).toEqual(before)
    await press(named(tool(root, 'pay'), 'Put back'))
    expect(text(tool(root, 'pay'))).toContain('Asked 49 times: 41 approved, 6 changed, 2 declined')
    expect(bar(root)).toBeNull()
  })

  test('a right to pay begins with an amount, says what it would have done, and is a draft with one next step', async () => {
    const { root } = await open('/agents/refunds')
    await mode(root, 'pay', 'alone')
    expect(tool(root, 'pay').querySelector<HTMLInputElement>('[name="pay.upTo"]')!.value).toBe('100.00')
    expect(text(tool(root, 'pay'))).toContain('Of the 14 refunds it asks you about now, 13 would have gone out alone. Erik Sand is among them, who travelled later and is owed nothing: €61.30 too much. It would still ask about Tarnholm School')
    expect(text(tool(root, 'pay'))).toContain('Live: Asks every time')
    expect(text(bar(root))).toContain('Draft 15: 2 changes')
    expect(all(bar(root)!, '.acts > .ui-button[data-variant="primary"]').map(text)).toEqual(['Test the draft, €0.64'])
    await press(named(tool(root, 'pay'), 'Put back'))
    expect(bar(root)).toBeNull()
  })

  test('what is no amount says nothing about what would go out, and an empty field is any amount', async () => {
    const { root } = await open('/agents/refunds')
    await mode(root, 'pay', 'alone')
    const field = root.querySelector<HTMLInputElement>('[name="pay.upTo"]')
    const effect = (): string => text(tool(root, 'pay').querySelector('.effect'))
    expect(effect()).toContain('13 would have gone out alone')
    await fill(field, '5+')
    field!.focus()
    field!.blur()
    await settle(4)
    expect(effect()).toBe('')
    await fill(field, '')
    await settle(4)
    expect(effect()).toContain('14 would have gone out alone')
    await fill(field, '20')
    await settle(4)
    expect(effect()).toContain('would have gone out alone')
    expect(effect()).not.toContain('14 would')
  })

  test('a sentence that is taken out again before it was saved does not come back', async () => {
    const { root } = await open('/agents/refunds?tab=text', 'slow')
    await later(2600)
    const field = (): HTMLTextAreaElement => root.querySelector<HTMLTextAreaElement>('textarea[name="instructions"]')!
    const before = field().value
    await fill(field(), `${before}\n- Hurry.`)
    await later(700)
    await fill(field(), before)
    await later(4200)
    expect(field().value).toBe(before)
    expect(useStore().state.value.agents.find(({ id }) => id === 'refunds')!.draft).toBeNull()
  }, 15_000)

  test('a version shows everything it has changed, also a switch or the model', async () => {
    const { root } = await open('/agents/site?tab=history')
    const { state, commit } = useStore()
    const act = <Name extends CommandName>(name: Name, input: InputOf<Name>): void => { const outcome = perform(commands[name] as never, state.value, input, state.value.runs[0]!.startedAt + 1e9); if ('refused' in outcome) throw new Error(outcome.refused.key); commit(outcome.state) }
    act('editDraft', { agent: 'site', changes: { model: 'Small' } })
    act('publishDraft', { agent: 'site' })
    await settle(8)
    await press(all(root, 'button, summary').find((each) => text(each).includes('Different from version 22')))
    expect(text(root.querySelector('.changes'))).toContain('Large')
    expect(text(root.querySelector('.changes'))).toContain('Small')
  })

  test('Alt and an arrow go from agent to agent, and one stays on the same side', async () => {
    const { root, router } = await open('/agents/refunds?tab=limits')
    root.querySelector('main')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true }))
    await settle(6)
    expect(router.currentRoute.value.fullPath).toBe('/agents/reviews?tab=limits')
  })

  test('the history shows each version with what it brought, and an old one comes back as a draft', async () => {
    const { root } = await open('/agents/refunds?tab=history')
    expect(text(root.querySelector('.ui-activity'))).toContain('Oskar Lind put version 12 live')
    await press(all(root, '[data-action="restoreVersion"]').at(-1))
    expect(text(bar(root))).toContain('Draft 15')
    // Taking another one now would put it in the place of that draft, and says so.
    expect(all(root, '[data-action="restoreVersion"]').map(text)).toEqual(Array(2).fill('Take instead of draft 15'))
    await press(undo())
    expect(bar(root)).toBeNull()
  })

  test('a version that does not come back says so in its own line, and no other one takes its place under the pointer', async () => {
    const { root } = await open('/agents/refunds?tab=history', 'refuse')
    const line = all(root, '[data-action="restoreVersion"]').at(-1)!.closest<HTMLElement>('[data-entry]')!
    await press(line.querySelector('[data-action="restoreVersion"]'))
    expect(all(root, '[data-pane="main"] [role="alert"]').map(text).filter((each) => each !== '')).toEqual(['The server did not take it. Nothing was changed, try again in a moment.'])
    expect(line.querySelector('[role="alert"]')).not.toBeNull()
  })

  test('what the text says and what the switches allow are held against each other', async () => {
    const { root, router } = await open('/agents/refunds')
    await mode(root, 'pay', 'never')
    expect(text(tool(root, 'pay'))).toMatch(/Line \d+ of the instructions speaks of it/)
    await press(named(tool(root, 'pay'), 'To the text'))
    expect(router.currentRoute.value.query['tab']).toBe('text')
  })

  test('a limit says which run it would have stopped, counts at once, and is taken back', async () => {
    const { root } = await open('/agents/site?tab=limits&perRun=800')
    const limit = () => root.querySelector<HTMLElement>('[data-limit="perRun"]')!
    expect(text(limit())).toMatch(/Would have stopped 1 of its \d+ runs this month/)
    expect(text(limit().querySelector('a'))).toBe('Checkout test fails at random')
    await press(limit().querySelector('[data-action="setLimit"]'))
    expect(named(limit(), 'Remove the limit')).toBeTruthy()
    expect(bar(root)).toBeNull()
    await press(undo())
    expect(named(limit(), 'Remove the limit')).toBeUndefined()
  })

  test('what is no number takes no limit away: only an empty field and its button do', async () => {
    const { root } = await open('/agents/refunds?tab=limits')
    const limit = () => root.querySelector<HTMLElement>('[data-limit="perRun"]')!
    await fill(limit().querySelector('input'), '5+')
    limit().querySelector('input')!.dispatchEvent(new FocusEvent('blur'))
    limit().querySelector('input')!.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(8)
    expect(named(limit(), 'Remove the limit')).toBeUndefined()
    await press(named(limit(), 'Save'))
    expect(limitOf('refunds')).toBe(200)
    await fill(limit().querySelector('input'), '')
    await press(named(limit(), 'Remove the limit'))
    expect(limitOf('refunds')).toBeNull()
  })

  test('that an agent could not be paused is said where it was asked', async () => {
    const { root } = await open('/agents/refunds', 'refuse')
    await press(root.querySelector('.ui-pane-head [data-action="pauseAgent"]'))
    expect(all(root, '[role="alert"]').map(text)).toContain('The server did not take it. Nothing was changed, try again in a moment.')
  })

  test('a new agent starts as a draft that may do nothing, and one name stands for one agent', async () => {
    const { root, router } = await open('/agents/refunds')
    await press(root.querySelector('[data-pane="list"] button[aria-label="New agent"]'))
    const dialog = () => document.querySelector<HTMLElement>('dialog[open]')!
    await fill(dialog().querySelector('[name="name"]'), 'Refund clerk')
    await fill(dialog().querySelector('[name="job"]'), 'Answers what groups ask before they book.')
    await press(dialog().querySelector('[data-action="createAgent"]'))
    expect(text(dialog())).toContain('There is a Refund clerk already')
    await fill(dialog().querySelector('[name="name"]'), 'Group desk')
    await press(dialog().querySelector('[data-action="createAgent"]'))
    expect(router.currentRoute.value.path).toBe('/agents/group-desk')
    expect(new Set(all(root, '[data-tool] input:checked').map((each) => (each as HTMLInputElement).value))).toEqual(new Set(['never']))
    expect(text(bar(root))).toContain('Draft 1')
  })

  test('one asks an agent from its menu, and the new conversation is with it', async () => {
    const { root, router } = await open('/agents/refunds')
    await press(root.querySelector('button[aria-label="More about Refund clerk"]'))
    await press(all(document, '[role="menuitem"]').find((each) => text(each) === 'Ask it something'))
    expect(router.currentRoute.value.fullPath).toBe('/chat/new?agent=refunds')
    expect(root.querySelector('textarea, [contenteditable]')?.getAttribute('aria-label')).toBe('Ask Refund clerk')
  })

  test('nothing there, not read, and an address nobody has', async () => {
    expect(text((await open('/agents', 'error')).root)).toContain('Retry')
    expect(named((await open('/agents', 'empty')).root, 'New agent')).toBeTruthy()
    expect(text((await open('/agents/nobody')).root.querySelector('main'))).toContain('There is no such agent.')
  })
})

describe('the tests', () => {
  test('a draft is tested, what got worse is repaired with one press, and then it goes live', async () => {
    const { root, router } = await open('/agents/refunds')
    await mode(root, 'pay', 'alone')
    await press(bar(root)!.querySelector('[data-action="runTest"]'))
    expect(router.currentRoute.value.path).toBe('/tests/refund-cases')
    // The clock of the sample tests a case at a time; what comes of it is read in play.test.ts.
    expect(text(root.querySelector('.verdict h2'))).toContain('of 40')
  })

  test('N goes from one newly wrong case to the next, the repair is one press, and the test before stays to compare with', async () => {
    const { root, router, context } = await open('/agents/refunds')
    const wait = async (seconds: number): Promise<void> => { context.clock.set(context.clock.now() + seconds * 1000); await settle(8) }
    const verdict = (): string => text(root.querySelector('.verdict h2'))
    await mode(root, 'pay', 'alone')
    await press(bar(root)!.querySelector('[data-action="runTest"]'))
    await wait(5)
    expect(verdict()).toBe('2 cases are newly wrong, though 37 are right instead of 36.')
    expect(text(root.querySelector('.verdict .money'))).toBe('€105.70 too much would go out without a yes: 12 Guest took the next sailing, 31 Half the group took a later sailing')
    const steps = (): string[] => all(root, '.ui-page-header__actions .ui-button').map(text).filter((each) => /Test|Publish/.test(each))
    expect(steps()).toEqual(['Test again, €0.64', 'Publish version 15'])
    for (const n of ['12', '31', '12']) {
      root.querySelector('main')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))
      await settle(4)
      expect(router.currentRoute.value.query['case']).toBe(n)
    }
    expect(text(root)).not.toContain('Earlier tests')
    await press(root.querySelector('[data-action="addSuggestion"]'))
    await wait(5)
    expect(verdict()).toBe('Better, and nothing is newly wrong.')
    expect(steps()).toEqual(['Test again, €0.68', 'Publish version 15'])
    const before = all(root, 'section').find((each) => text(each.querySelector(':scope > h3')) === 'Earlier tests')!
    expect(all(before, 'tbody .ui-table__cell').map(text)).toEqual(['Draft 15', expect.stringMatching(/^\d\d:\d\d$/), '2', '€0.64', '37 of 40'])
  })

  test('every case opens beside the others with both answers, and the keys go through them', async () => {
    const { root, router } = await open('/tests/refund-cases?case=12')
    const side = root.querySelector<HTMLElement>('[data-pane="side"]')!
    expect(text(side.querySelector('h2'))).toContain('12')
    root.querySelector('main')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }))
    await settle(4)
    expect(router.currentRoute.value.query['case']).toBe('13')
  })

  test('the name of the agent leads to it, and N goes to what is newly wrong only when there is something', async () => {
    const { root, router } = await open('/tests/refund-cases')
    expect(root.querySelector('.ui-page-header__subtitle a')?.getAttribute('href')).toBe('/agents/refunds')
    root.querySelector('main')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))
    await settle(4)
    expect(router.currentRoute.value.query['case']).toBeUndefined()
  })

  test('while the cases are read none of their results shows', async () => {
    const { root } = await open('/tests/refund-cases', 'loading')
    expect(all(root, '.ui-cell-grid button').length).toBe(0)
  })

  test('cases without an answer stand in the grid, and the next step is one more test', async () => {
    const { root } = await open('/tests/refund-cases', 'slow')
    await later(2600)
    await press(root.querySelector('.ui-page-header [data-action="runTest"]'))
    await later(1600 + 4200)
    expect(text(root.querySelector('.verdict'))).toBe('37 of 40 cases are tested.The model gave no answer to 3 cases in time.')
    expect(text(root.querySelector('.score'))).toContain('of 37')
    expect(root.querySelector('.score [data-better]')).toBeNull()
    expect(text(root.querySelector('.cases'))).toContain('No answer')
    expect(all(root, '.ui-page-header [data-variant="primary"]').map(text)).toEqual(['Test version 14, €0.72'])
  }, 30_000)

  test('a test that was stopped says how far it came, and the case that is still wrong opens in the test before it', async () => {
    const { root, router, context } = await open('/tests/refund-cases')
    const wait = async (seconds: number): Promise<void> => { context.clock.set(context.clock.now() + seconds * 1000); await settle(8) }
    const act = () => root.querySelector('.ui-page-header [data-action="runTest"]')
    await press(act())
    await wait(5)
    // The clock stands while the page is drawn: on a slow machine more cases would come back meanwhile.
    context.clock.pause()
    await press(act())
    await wait(0.35)
    await press(root.querySelector('.ui-page-header [data-action="stopTest"]'))
    context.clock.resume()
    const came = /^Stopped after (\d) of 40 cases\.$/.exec(text(root.querySelector('.verdict h2')))?.[1]
    expect(text(root.querySelector('.cases'))).toBe(`The ${came} cases it had come to are right.`)
    await router.push('/tests')
    await settle(8)
    await press(all(root, '.wrong .ui-table__row a').find((each) => text(each).includes('Two sailings cancelled')))
    expect(router.currentRoute.value.query).toMatchObject({ case: '22', test: 'TR-1' })
    expect(text(root.querySelector('[data-pane="side"]'))).toContain('€29.60')
    expect(text(root.querySelector('.verdict'))).toContain('not the last one')
    await press(named(root, 'To the last one'))
    expect(text(root.querySelector('.verdict h2'))).toBe(`Stopped after ${came} of 40 cases.`)
  })

  test('the first test stopped, a case that is still wrong opens as it was known before', async () => {
    const { root, router, context } = await open('/tests/refund-cases')
    context.clock.pause()
    await press(root.querySelector('.ui-page-header [data-action="runTest"]'))
    context.clock.set(context.clock.now() + 350)
    await settle(8)
    await press(root.querySelector('.ui-page-header [data-action="stopTest"]'))
    context.clock.resume()
    await router.push('/tests')
    await settle(8)
    await press(all(root, '.wrong .ui-table__row a').find((each) => text(each).includes('Two sailings cancelled')))
    expect(router.currentRoute.value.query).toMatchObject({ case: '22', test: 'known' })
    expect(text(root.querySelector('.verdict h2'))).toBe('Version 14 gets 36 of 40 right.')
    expect(text(root.querySelector('[data-pane="side"]'))).toContain('€29.60')
  })

  test('while a test runs its row leads to it, and offers no second one', async () => {
    const { root, router, context } = await open('/tests/refund-cases')
    await press(root.querySelector('.ui-page-header [data-action="runTest"]'))
    await router.push('/tests')
    await settle(8)
    context.clock.set(context.clock.now() + 1000)
    await settle(8)
    const row = root.querySelector<HTMLElement>('.ui-table__row')!
    expect(row.querySelector('[data-action="runTest"]')).toBeNull()
    const way = all(row, 'a').find((each) => /^Testing, \d+ of 40$/.test(text(each)))
    expect(way?.getAttribute('aria-label')).toMatch(/^Testing, \d+ of 40: Refund cases$/)
    await press(way)
    expect(router.currentRoute.value.path).toBe('/tests/refund-cases')
  })

  test('what somebody has begun to correct is still there after a look at the next case', async () => {
    const { root } = await open('/tests/refund-cases?case=22')
    const side = (): HTMLElement => root.querySelector<HTMLElement>('[data-pane="side"]')!
    await press(named(side(), 'Leave out'))
    await fill(side().querySelector('[name="reason"]'), 'It was paid twice')
    const go = async (key: string): Promise<void> => { root.querySelector('main')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); await settle(6) }
    await go('j')
    expect(side().querySelector('[name="reason"]')).toBeNull()
    await go('k')
    expect(side().querySelector<HTMLInputElement>('[name="reason"]')?.value).toBe('It was paid twice')
  })

  test('cases without an answer are counted in the list as well', async () => {
    const { root, router } = await open('/tests', 'slow')
    await later(2600)
    await press(root.querySelector('[data-action="runTest"]'))
    await later(1600 + 4300)
    expect(router.currentRoute.value.path).toBe('/tests/refund-cases')
    await router.push('/tests')
    await later(2600)
    expect(text(root.querySelector('.ui-table__row'))).toContain('33 of 37')
    expect(text(root.querySelector('.ui-table__row'))).toContain('3 got no answer')
  }, 30_000)

  test('a draft that was tested has a line of its own in the list; what is wrong there is wrong with the live version', async () => {
    const { root, router } = await open('/agents/refunds')
    await mode(root, 'pay', 'alone')
    await press(bar(root)!.querySelector('[data-action="runTest"]'))
    await later(4300)
    await router.push('/tests')
    await settle(8)
    const row = text(root.querySelector('.ui-table__row'))
    expect(row).toContain('36 of 40')
    expect(row).toMatch(/Draft\s15, \d\d:\d\d: 37 of 40/)
    expect(text(root)).toContain('10 cases are still answered wrong')
  }, 15_000)

  test('who has gone on while the start of a test took its time stays there', async () => {
    const { root, router } = await open('/tests', 'slow')
    await later(2600)
    root.querySelector<HTMLElement>('[data-action="runTest"]')!.click()
    await router.push('/agents/night')
    await later(1700)
    expect([router.currentRoute.value.path, useStore().state.value.tests.length]).toEqual(['/agents/night', 1])
  }, 15_000)

  test('a test that does not start is named under the sets: nothing over them moves another button under the pointer', async () => {
    const { root } = await open('/tests', 'refuse')
    await press(all(root, '[data-action="runTest"]').at(-1))
    const why = all(root, '.refused')
    expect(why.map(text)).toEqual(['Handbook questions: The server did not take it. Nothing was changed, try again in a moment.'])
    expect(root.querySelector('.ui-table')!.compareDocumentPosition(why[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('beside a test that is not over the figures of the one before say whose they are', async () => {
    const { root } = await open('/tests/refund-cases')
    const head = (): string => text(root.querySelector('.score thead'))
    expect(head()).toBe('Version 14')
    await press(root.querySelector('.ui-page-header [data-action="runTest"]'))
    expect(head()).toBe('Last whole test, version 14')
    await press(root.querySelector('.ui-page-header [data-action="stopTest"]'))
    expect([text(root.querySelector('.verdict h2')).startsWith('Stopped after'), head()]).toEqual([true, 'Last whole test, version 14'])
  })

  test('the list says how each set went last, and who has none', async () => {
    const { root } = await open('/tests')
    expect(text(root)).toContain('36 of 40')
    expect(text(root)).toContain('5 agents have no cases')
  })

  test('what is still answered wrong stands under the sets by name, with both answers, and opens the case', async () => {
    const { root, router } = await open('/tests')
    const wrong = root.querySelector('.wrong')!
    expect(text(wrong.querySelector('h2'))).toBe('10 cases are still answered wrong')
    const rows = all(wrong, '.ui-table__row')
    expect(rows.length).toBe(10)
    expect(text(rows[0]!)).toMatch(/Guest also claims a taxi.*€14\.80.*€52\.80/)
    await press(rows[0]!.querySelector('a'))
    expect([router.currentRoute.value.path, router.currentRoute.value.query['case']]).toEqual(['/tests/refund-cases', '4'])
  })

  test('a case is named once: the cells beside the list are silent at rest, and the live version by itself has no second "36 of 40"', async () => {
    const { root } = await open('/tests/refund-cases')
    expect(text(root.querySelector('.verdict h2'))).toBe('Version 14 gets 36 of 40 right.')
    expect(all(root, '.score tbody th').map(text)).toEqual(['Asks a person', 'Time for a case', 'Cost of this test'])
    expect(root.querySelector('.ui-cell-grid__rest')).toBeNull()
    expect(text(root.querySelector('.cases'))).toContain('Guest also claims a taxi')
  })
})

describe('the costs', () => {
  const row = (root: ParentNode, agent: string) => all(root, '.ui-table__row').find((each) => text(each.querySelector('[data-phone="title"]')).includes(agent))!
  test('the month in one look: the sum, the pace, the month before and what stands out', async () => {
    const { root } = await open('/costs')
    expect(text(root.querySelector('.sum'))).toContain('At this pace €391.08 by 30 November, €108.92 under the budget of €500.00.')
    expect(text(root.querySelector('.sum'))).toContain('Day 19 of 30. October was €412.87.')
    expect(all(root, '.out li').map((each) => text(each.querySelector('a')))).toEqual(['Checkout test fails at random'])
    expect(named(root, 'Limit a run to €8.00')!.getAttribute('href')).toBe('/agents/site?tab=limits&perRun=800')
    expect(all(root, '[data-strain]').map((each) => [text(each), each.dataset['strain']])).toEqual([['€153.52', 'tight']])
  })

  test('a budget is changed where it stands, says when it is used up, and is taken back', async () => {
    const { root } = await open('/costs')
    const field = () => root.querySelector<HTMLInputElement>('[name="budget.night"]')!
    await fill(field(), '70')
    field().dispatchEvent(new Event('change', { bubbles: true }))
    field().dispatchEvent(new FocusEvent('blur'))
    await settle(8)
    expect(text(root.querySelector('.sum'))).toContain('€88.92 under the budget of €480.00')
    expect(text(root.querySelector('.out'))).toContain('At this pace its €70.00 are used up on 27 November.')
    await fill(field(), '30')
    field().dispatchEvent(new Event('change', { bubbles: true }))
    field().dispatchEvent(new FocusEvent('blur'))
    await settle(8)
    expect(text(root.querySelector('.out'))).toContain('Its €30.00 were used up on 12 November.')
    await press(undo())
    expect(field().value).toBe('70.00')
  })

  test('a budget that is no amount stays as it was typed and says so, also when it began as one', async () => {
    const { root } = await open('/costs')
    const field = () => root.querySelector<HTMLInputElement>('[name="budget.site"]')!
    // As it is typed: 2, 25, and then no number any more.
    for (const typed of ['2', '25', '25o']) await fill(field(), typed)
    field().dispatchEvent(new Event('change', { bubbles: true }))
    field().dispatchEvent(new FocusEvent('blur'))
    await settle(8)
    expect([field().value, text(field().closest('.ui-field')!.querySelector('.ui-field__error'))]).toEqual(['25o', 'Write an amount, like 1,234.50 EUR.'])
    expect(undo()).toBeUndefined()
    await fill(field(), '250')
    field().dispatchEvent(new FocusEvent('blur'))
    await settle(8)
    expect([field().value, text(root.querySelector('tfoot'))]).toEqual(['250.00', expect.stringContaining('€590.00')])
  })

  test('a day that is none in the address is the whole month', async () => {
    for (const day of ['2026-11-1', '2026-11-31', '2026-11-20']) expect(text((await open(`/costs?day=${day}`)).root.querySelector('.ui-table h2'))).toBe('By agent')
  })

  test('a budget that does not last stands before what is over', async () => {
    const { root } = await open('/costs')
    await fill(root.querySelector('[name="budget.site"]'), '120')
    root.querySelector('[name="budget.site"]')!.dispatchEvent(new Event('change', { bubbles: true }))
    root.querySelector('[name="budget.site"]')!.dispatchEvent(new FocusEvent('blur'))
    await settle(8)
    expect(all(root, '.out li .name').map(text)[0]).toBe('Site mechanic')
  })

  test('a day has its own table, with the dearest run of each; a month before it only sums', async () => {
    const { root } = await open('/costs?day=2026-11-12')
    expect(text(root.querySelector('.ui-table h2'))).toBe('On 12 November')
    expect(text(row(root, 'Site mechanic'))).toContain('Checkout test fails at random')
    expect(text(root.querySelector('tfoot'))).toContain('€47.59')
    await press(named(root, 'The whole month'))
    expect(text(root.querySelector('tfoot'))).toContain('€244.54')
    const october = (await open('/costs?month=2026-10')).root
    expect(text(october.querySelector('tfoot'))).toContain('€412.87')
    // On a phone, too, it says how far off an agent was.
    const off = all(row(october, 'Site mechanic'), '[data-phone="detail"]').map((cell) => text(cell))
    expect(off).toContainEqual(expect.stringContaining('€11.40 over €160.00'))
    expect(october.querySelector('.ui-chart')).toBeNull()
  })

  test('a test of the day stands beside the runs, and an agent opens with everything of that day', async () => {
    const { root, go, router } = await open('/tests/refund-cases')
    await press(all(root, '[data-action="runTest"]')[0])
    await go('/costs?day=2026-11-19')
    const cells = (agent: string) => text(row(root, agent))
    expect(cells('Refund clerk')).toContain('2 and 1 test')
    expect(named(row(root, 'Refund clerk'), 'Test of version 14')!.getAttribute('href')).toStartWith('/tests/refund-cases?test=')
    await go('/costs?day=2026-11-12')
    await press(row(root, 'Site mechanic').querySelector('[data-phone="title"]'))
    const sheet = document.querySelector<HTMLElement>('dialog[open]')!
    expect(text(sheet.querySelector('h3'))).toBe('On 12 November: €38.69')
    expect(all(sheet, 'section tbody tr')).toHaveLength(3)
    // Of October there are only sums.
    await go('/costs?month=2026-10&agent=site')
    expect(router.currentRoute.value.query['agent']).toBe('site')
    expect(document.querySelector('dialog[open]')).toBeNull()
  })

  test('a company without agents has spent nothing yet, and there is no month to go back to', async () => {
    const { root } = await open('/costs', 'empty')
    expect(text(root.querySelector('main'))).toContain('Nothing spent yet')
    expect(root.querySelector('.ui-period-picker')).toBeNull()
  })

  test('as long as the provider has not reported today, the page says that today is missing', async () => {
    const { root, go } = await open('/costs', 'slow')
    await later(2600)
    expect(text(root.querySelector('.sum'))).toContain('€234.65')
    expect(text(root.querySelector('.sum'))).toContain('Up to 18 November: the provider has not reported today yet.')
    // Its page counts the same days.
    await go('/agents/site?tab=limits')
    await later(2600)
    expect(text(root.querySelector('.limits'))).toContain('€92.11')
    expect(text(root.querySelector('.limits'))).toContain('Up to 18 November: the provider has not reported today yet.')
    await go('/costs?agent=site')
    await later(2600)
    const sheet = document.querySelector<HTMLElement>('dialog[open]')!
    expect(text(sheet)).toContain('€92.11 of €160.00')
    expect(text(sheet)).toContain('Up to 18 November')
  }, 30_000)

  test('what could not be read opens nothing either, and opens once it has been read', async () => {
    const { context } = await open('/costs?agent=site', 'error')
    expect(document.querySelector('dialog[open]')).toBeNull()
    ;(context.show as Ref<Showing>).value = 'normal'
    await press(named(document, 'Retry'))
    await later(900)
    expect(text(document.querySelector('dialog[open]'))).toContain('€98.16 of €160.00')
  })

  test('an agent opens with its days and its dearest runs', async () => {
    const { root, router } = await open('/costs')
    await press(row(root, 'Site mechanic').querySelector('[data-phone="title"]'))
    expect(router.currentRoute.value.query['agent']).toBe('site')
    const sheet = document.querySelector<HTMLElement>('dialog[open]')!
    expect(text(sheet.querySelector('h3'))).toBe('What cost most')
    expect(all(sheet, 'section tbody tr')).toHaveLength(5)
    expect(text(sheet)).toContain('€98.16 of €160.00')
    expect(text(sheet.querySelector('.ui-chart'))).toContain('An ordinary day')
    // A step of its own: Back leads to the month again.
    router.back()
    await later(100)
    expect([router.currentRoute.value.path, router.currentRoute.value.query['agent']]).toEqual(['/costs', undefined])
  })
})
