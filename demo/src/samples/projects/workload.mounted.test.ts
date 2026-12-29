// The workload as a lead uses it: one issue goes to somebody who has time for it, a suggestion is looked
// at before it is applied, and the heading says what each of it comes to.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'
import { unanswered } from './testing'

type Open = OpenSample<Tables, Shown>
const open = (query = '', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', `/workload${query}`, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const heading = (root: ParentNode): string[] => [said(root.querySelector('main h1')), said(root.querySelector('.ui-page-header__subtitle'))]
const button = (label: string, within: ParentNode = document): HTMLButtonElement | undefined => [...within.querySelectorAll<HTMLButtonElement>('button')].find((each) => (each.getAttribute('aria-label') ?? said(each)) === label)
const piece = (root: ParentNode, id: string): HTMLElement => root.querySelector(`button[data-load-item="${id}"]`)!
const sum = (root: ParentNode, row: string, week: string): string => said(root.querySelector(`td[data-load-row="${row}"][data-load-period="${week}"] .ui-load__figures`))
const issue = ({ engine }: Open, id: string) => engine.store.tables.issues.find((each) => each.id === id)

/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(12)
}
async function keys(...names: string[]): Promise<void> {
  for (const name of names) {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
    await settle(3)
  }
  await settle(12)
}
// As wide as a desk: jsdom lays nothing out.
const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
beforeEach(() => { Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 1184 }) })
afterEach(() => { Object.defineProperty(Element.prototype, 'clientWidth', own) })

describe('who has time for it?', () => {
  test('the heading names who has too much, and says it anew while an issue is in the hand', async () => {
    const page = await open()
    const { root } = page
    expect(heading(root)).toEqual(['Tomasz and Priya have more this week than fits', 'Leyla is away next week and has 2 days planned.'])
    piece(root, 'FW-219').focus()
    await keys(' ', 'ArrowDown', 'ArrowDown')
    expect(heading(root)[0]).toBe('Priya has more this week than fits')
    expect(issue(page, 'FW-219')?.assignee).toBe('tomasz')
    await keys(' ')
    expect([issue(page, 'FW-219')?.assignee, sum(root, 'jonas', '2027-02-08'), said(document.querySelector('[data-toast]'))]).toEqual(['jonas', '4 of 4', 'FW-219 goes to Jonas RiedmüllerUndo'])
    await press(button('Undo'))
    expect([issue(page, 'FW-219')?.assignee, heading(root)[0]]).toEqual(['tomasz', 'Tomasz and Priya have more this week than fits'])
  })

  test('another week takes the issue along into its cycle, and the toast names the week', async () => {
    const page = await open()
    piece(page.root, 'APP-139').focus()
    await keys(' ', 'ArrowRight', ' ')
    expect(issue(page, 'APP-139')).toMatchObject({ assignee: 'priya', week: '2027-02-15', cycle: 30 })
    expect(said(document.querySelector('[data-toast]'))).toBe('APP-139 is planned next weekUndo')
  })

  test('somebody of another team is refused in words, and nothing is counted for them', async () => {
    const page = await open()
    piece(page.root, 'FW-219').focus()
    // Down past Jonas is Henrike, of Hardware.
    await keys(' ', 'ArrowDown', 'ArrowDown', 'ArrowDown')
    expect(heading(page.root)[0]).toBe('Tomasz and Priya have more this week than fits')
    await keys(' ')
    expect(said(page.root.querySelector('.ui-load__card'))).toContain('Henrike Vossen is not in the Firmware team.')
    expect(issue(page, 'FW-219')?.assignee).toBe('tomasz')
  })

  test('what goes out of the plan is in the backlog again, also when it had begun', async () => {
    const page = await open('?team=APP')
    piece(page.root, 'APP-137').focus()
    await keys(' ', 'ArrowDown', ' ')
    expect(issue(page, 'APP-137')).toMatchObject({ status: 'backlog', assignee: null, week: null, cycle: null, started: null })
    expect(page.root.querySelector('[data-load-tray] [data-load-item="APP-137"]')).toBeTruthy()
  })
})

describe('a suggestion', () => {
  test('is drawn and counted before anything is saved, and one move can be left out', async () => {
    const page = await open()
    const { root } = page
    await press(button('Suggest moves'))
    expect(page.router.currentRoute.value.query).toEqual({ suggest: '1' })
    expect(heading(root)).toEqual(['Nobody has more than fits', 'Free: 0.5 days this week, 10.5 days next week.'])
    const boxes = [...root.querySelectorAll<HTMLInputElement>('[data-suggested] input[type="checkbox"]')]
    expect(boxes).toHaveLength(3)
    boxes[1]!.click()
    await settle(5)
    expect([heading(root)[0], said(root.querySelector('[data-action="applyPlan"]'))]).toEqual(['Priya has more this week than fits', 'Apply 2 moves'])
    expect(issue(page, 'FW-219')?.assignee).toBe('tomasz')
    await press(root.querySelector<HTMLElement>('[data-action="applyPlan"]'))
    expect([issue(page, 'FW-219')?.assignee, issue(page, 'FW-223')?.assignee, issue(page, 'APP-139')?.week]).toEqual(['jonas', 'jonas', '2027-02-08'])
    expect([page.router.currentRoute.value.query, root.querySelector('[data-suggested]')]).toEqual([{}, null])
    await press(button('Undo'))
    expect(issue(page, 'FW-223')?.assignee).toBe('leyla')
  })
  test('what is left out stays left out when another team is looked at, and nothing is moved by hand meanwhile', async () => {
    const page = await open('?suggest=1')
    const { root } = page
    const box = (id: string): HTMLInputElement => [...root.querySelectorAll<HTMLElement>('[data-suggested] label')].find((label) => said(label).includes(id))!.querySelector('input') ?? root.querySelector<HTMLInputElement>(`[data-suggested] input[value="${id}"]`)!
    box('FW-219').click()
    await settle(5)
    piece(root, 'FW-212').focus()
    await keys(' ', 'ArrowRight', ' ')
    expect(issue(page, 'FW-212')?.week).toBe('2027-02-08')
    await page.go('/workload?suggest=1&team=APP')
    box('APP-139').click()
    await settle(5)
    await page.go('/workload?suggest=1')
    expect([box('FW-219').checked, box('APP-139').checked]).toEqual([false, false])
  })
  test('what comes to it while one looks is not ticked: only what was seen is moved', async () => {
    const page = await open()
    const { root } = page
    const ticks = (): [string, boolean][] => [...root.querySelectorAll<HTMLInputElement>('[data-suggested] input')].map((box) => [box.value, box.checked])
    // Jonas has no room next week, so nothing of Leyla's can go to him.
    page.engine.context.update('issues', 'FW-207', { estimate: 5 })
    await settle(12)
    await press(button('Suggest moves'))
    expect(ticks()).toEqual([['FW-219', true], ['APP-139', true]])
    page.engine.context.update('issues', 'FW-207', { estimate: 2 })
    await settle(12)
    expect(ticks()).toEqual([['FW-219', true], ['APP-139', true], ['FW-223', false]])
    await press(root.querySelector<HTMLElement>('[data-action="applyPlan"]'))
    expect([issue(page, 'FW-219')?.assignee, issue(page, 'FW-223')?.assignee]).toEqual(['jonas', 'leyla'])
  })
  test('one that could not be read says so, not that there is nothing to move', async () => {
    const { root } = await open('?suggest=1', { show: 'error' })
    expect(said(root.querySelector('main'))).not.toContain('There is nothing to move')
  })
  test('what was left out is found left out on the way back from an issue, and nobody is offered moves of another team', async () => {
    const page = await open('?suggest=1')
    const { root } = page
    const ticks = (): [string, boolean][] => [...root.querySelectorAll<HTMLInputElement>('[data-suggested] input')].map((box) => [box.value, box.checked])
    root.querySelector<HTMLInputElement>('[data-suggested] input[value="APP-139"]')!.click()
    await settle(5)
    const { fullPath } = page.router.currentRoute.value
    expect(page.router.currentRoute.value.query).toEqual({ suggest: 'FW-219,FW-223' })
    await page.go('/issues/FW-219')
    await page.go(fullPath)
    expect(ticks()).toEqual([['FW-219', true], ['APP-139', false], ['FW-223', true]])
    // The tab is another one at once, the plan of all teams still stands under it.
    const answer = await unanswered(page.engine, () => press([...root.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) => said(tab) === 'Firmware')))
    expect(ticks().map(([id]) => id)).toEqual(['FW-219', 'FW-223'])
    answer()
  })
  test('what was sent is not changed while it is on its way', async () => {
    const page = await open('?suggest=1')
    const { root } = page
    const answer = await unanswered(page.engine, () => press(root.querySelector<HTMLElement>('[data-action="applyPlan"]')))
    expect([...root.querySelectorAll<HTMLInputElement>('[data-suggested] input')].every((box) => box.disabled || box.getAttribute('aria-disabled') === 'true')).toBe(true)
    root.querySelector('[data-suggested]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle(5)
    expect(root.querySelector('[data-suggested]')).not.toBeNull()
    answer()
    await settle(12)
    expect([issue(page, 'FW-219')?.assignee, root.querySelector('[data-suggested]')]).toEqual(['jonas', null])
  })
  test('put away, it leaves the plan as it was', async () => {
    const { root } = await open('?suggest=1')
    await press(button('Discard'))
    expect([heading(root)[0], sum(root, 'tomasz', '2027-02-08')]).toEqual(['Tomasz and Priya have more this week than fits', '6 of 4'])
  })
})

test('what nobody has estimated is said: the sums do not count it', async () => {
  const page = await open()
  page.engine.context.update('issues', 'FW-219', { estimate: null })
  await settle(12)
  expect(heading(page.root)).toEqual(['Priya has more this week than fits', 'Leyla is away next week and has 2 days planned. 1 issue is not estimated.'])
  expect(piece(page.root, 'FW-219').getAttribute('aria-label')).toContain('no estimate yet')
})

test('on a phone the week that is seen stands in the address, so the way back leads to it', async () => {
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 390 })
  const { root, router } = await open()
  await press(button('Next: Next week', root))
  expect([router.currentRoute.value.query['week'], said(root.querySelector('thead'))]).toEqual(['2027-02-15', expect.stringContaining('Next week') as never])
  await press(button('Previous: This week', root))
  expect(router.currentRoute.value.query['week']).toBeUndefined()
})

test('what is still open from a week that is over waits to be planned again, it is not gone', async () => {
  const page = await open()
  page.engine.context.update('issues', 'FW-219', { week: '2027-02-01' })
  await settle(10)
  expect(page.root.querySelector('[data-load-tray] [data-load-item="FW-219"]')).toBeTruthy()
})

test('the name of a person leads to all that is open for them', async () => {
  const { root, router } = await open()
  await press([...root.querySelectorAll<HTMLElement>('main tbody th button')].find((each) => said(each).includes('Leyla')))
  expect(router.currentRoute.value).toMatchObject({ path: '/issues', query: { tab: 'open', assignee: 'leyla' } })
})

test('while the figures are on their way the people stand where they stay', async () => {
  const page = await openSample<Tables, Shown>('projects', '/issues')
  const rows = (): (string | undefined)[] => [...page.root.querySelectorAll<HTMLElement>('tr[data-load-row]')].map((row) => row.dataset['loadRow'])
  const answer = await unanswered(page.engine, () => page.go('/workload'))
  const [busy, before] = [page.root.querySelector('.ui-load')?.getAttribute('aria-busy'), rows()]
  answer()
  await settle(12)
  expect([busy, page.root.querySelector('.ui-load')?.hasAttribute('aria-busy'), before]).toEqual(['true', false, rows()])
  expect(before).toHaveLength(10)
})

test('one team has its own heading; nothing planned yet has a way on; a failure can be tried again', async () => {
  const team = await open('?team=APP')
  expect(heading(team.root)).toEqual(['Priya has more this week than fits', 'After that nobody has more than fits.'])
  const empty = await open('', { show: 'empty' })
  expect([heading(empty.root)[0], empty.root.querySelector('[data-load-tray]'), said(empty.root.querySelector('main [data-action="createIssue"]'))]).toEqual(['Nothing is planned yet', null, 'New issue'])
  const failed = await open('', { show: 'error' })
  expect(button('Retry', failed.root.querySelector('main')!)).toBeTruthy()
  // Nothing was read, so there is nothing to move: a second button would lead nowhere.
  expect(button('Suggest moves', failed.root)).toBeUndefined()
})
