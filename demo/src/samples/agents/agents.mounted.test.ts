// An agent as a person teaches it: every right with what it did this month, a draft that is not live until it
// is published, and limits that say what they would have done before anybody sets them.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import type { Showing } from '../sample'
import { openSample } from '../testing'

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
    expect(all(root, '[data-pane="list"] .ui-pane-head__subtitle').map(text)).toEqual(['Their work in November'])
    await press(root.querySelector('[data-pane="list"] a[href="/agents/refunds"]'))
    expect(text(root.querySelector('.job'))).toBe('Its job is to pay back guests of cancelled sailings. €6.88 this month')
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
    expect(text(tool(root, 'pay'))).toContain('Of the 14 refunds it asks you about now, 13 would have gone out alone. It would still ask about Tarnholm School')
    expect(text(tool(root, 'pay'))).toContain('Live: Asks every time')
    expect(text(bar(root))).toContain('Draft 15: 2 changes')
    expect(all(bar(root)!, '.acts > .ui-button[data-variant="primary"]').map(text)).toEqual(['Test the draft, €0.64'])
    await press(named(tool(root, 'pay'), 'Put back'))
    expect(bar(root)).toBeNull()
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
    await press(undo())
    expect(bar(root)).toBeNull()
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
    expect(verdict()).toBe('Better overall, but 2 cases are newly wrong.')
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
    expect(text(root.querySelector('.sum'))).toContain('of €500.00 for the month. October was €412.87.')
    expect(text(root.querySelector('.sum'))).toContain('Day 19 of 30. At this pace €391.08 by 30 November.')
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
    expect(text(root.querySelector('.sum'))).toContain('of €480.00')
    expect(text(root.querySelector('.out'))).toContain('At this pace its €70.00 are used up on 27 November.')
    await press(undo())
    expect(field().value).toBe('90.00')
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
    expect(october.querySelector('.ui-chart')).toBeNull()
  })

  test('a company without agents has spent nothing yet, and there is no month to go back to', async () => {
    const { root } = await open('/costs', 'empty')
    expect(text(root.querySelector('main'))).toContain('Nothing spent yet')
    expect(root.querySelector('.ui-period-picker')).toBeNull()
  })

  test('as long as the provider has not reported today, the page says that today is missing', async () => {
    const { root } = await open('/costs', 'slow')
    await later(2600)
    expect(text(root.querySelector('.sum'))).toContain('€234.65')
    expect(text(root.querySelector('.sum'))).toContain('Without today: the provider reports with a delay of an hour.')
  }, 30_000)

  test('an agent opens with its days and its dearest runs', async () => {
    const { root, router } = await open('/costs')
    await press(row(root, 'Site mechanic').querySelector('[data-phone="title"]'))
    expect(router.currentRoute.value.query['agent']).toBe('site')
    const sheet = document.querySelector<HTMLElement>('dialog[open]')!
    expect(text(sheet)).toContain('The 5 dearest runs')
    expect(text(sheet)).toContain('€98.16 of €160.00')
    expect(text(sheet.querySelector('.ui-chart'))).toContain('An ordinary day')
  })
})
