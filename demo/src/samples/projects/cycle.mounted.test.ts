// The page of a cycle: the pace, what can wait and what that changes, closing it and taking it back.
import { describe, expect, test } from 'bun:test'
import { key, onUnmountAll, settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'

type Open = OpenSample<Tables, Shown>
const open = (path: string, options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const headline = ({ root }: Open): string => said(root.querySelector('main h1'))
const button = (label: string, root: ParentNode = document): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a, [role="menuitem"]')].filter((each) => !each.closest('[data-away], [aria-hidden="true"]')).find((each) => said(each) === label || each.getAttribute('aria-label') === label)!
const stored = ({ engine }: Open, id: string) => engine.store.tables.issues.find((issue) => issue.id === id)!
const row = ({ root }: Open, id: string): HTMLElement => root.querySelector<HTMLElement>(`.issues [data-row="${id}"]`)!
const undo = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('button')].filter((each) => said(each) === 'Undo').at(-1)!

async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(10)
}
const tick = (app: Open, id: string): Promise<void> => press(row(app, id).querySelector<HTMLElement>('input[type="checkbox"]'))

describe('the running cycle', () => {
  test('says where the pace leads, and how much has to go', async () => {
    const app = await open('/cycles')
    expect(headline(app)).toBe('At this pace 54 of 70 days will be done on Friday')
    expect(said(app.root.querySelector('main'))).toMatch(/Cycle 29, 1 .{1,4}12 Feb, 3 working days left/)
    expect(said(app.root.querySelector('.wish'))).toBe('16 days must go for the rest to be done on Friday. Cycle 30 has room for 33 days.')
    expect(said(app.root.querySelector('.changes'))).toContain('6 days more than the 64 at the start')
  })

  test('what is ticked changes only the forecast, until it is moved; and that can be taken back', async () => {
    const app = await open('/cycles/29')
    const wish = (): string => said(app.root.querySelector('.wish')).split('.')[0]!
    await tick(app, 'APP-138')
    // One figure in the title, over the list, in the chart and in the bar.
    expect([headline(app), wish()]).toEqual(['Without APP-138, 54 of 67 days will be done on Friday', 'Another 13 days must go for the rest to be done on Friday'])
    expect(said(app.root.querySelector('.burn-up'))).toContain('38 of 67 days done')
    expect([said(app.root.querySelector('.burn-up')).includes('13 days left open'), app.root.querySelector('.outcome > p')!.className]).toEqual([true, 'ui-visually-hidden'])
    expect(app.router.currentRoute.value.query['out']).toBe('APP-138')
    expect(said(app.root.querySelector('.outcome'))).toContain('Then 13 days will be open on Friday.')
    expect(app.root.querySelector('.outcome [role="meter"]')!.getAttribute('aria-valuetext')!.replace(/\s+/g, ' ')).toBe('34 of 67 days, 37 days with this change')
    expect(stored(app, 'APP-138').cycle).toBe(29)
    await tick(app, 'APP-138')
    expect([headline(app), wish()]).toEqual(['At this pace 54 of 70 days will be done on Friday', '16 days must go for the rest to be done on Friday'])
    await tick(app, 'APP-138')
    await press(button('Move to cycle 30', app.root))
    expect([headline(app), stored(app, 'APP-138').cycle, stored(app, 'APP-138').week]).toEqual(['At this pace 54 of 67 days will be done on Friday', 30, '2027-02-15'])
    expect([row(app, 'APP-138'), app.router.currentRoute.value.query['out']]).toEqual([null as never, undefined])
    await press(undo())
    expect([headline(app), stored(app, 'APP-138').cycle]).toEqual(['At this pace 54 of 70 days will be done on Friday', 29])
  })

  test('says for whom the next cycle would be too much, and Y moves', async () => {
    const app = await open('/cycles/29?out=FW-219')
    expect(said(app.root.querySelector('.outcome'))).toContain('Tomasz would have 6 of 4 days in the week of 15 Feb.')
    row(app, 'FW-219').querySelector<HTMLElement>('a, button, input')!.focus()
    key(document.activeElement!, 'y')
    await settle(10)
    expect(stored(app, 'FW-219').cycle).toBe(30)
  })

  test('says what cannot be done any more once what it waits for goes', async () => {
    const app = await open('/cycles/29?out=HW-90')
    const stuck = (): string => said(app.root.querySelector('.stuck'))
    expect(stuck()).toBe('')
    await tick(app, 'HW-88')
    // FW-221 waits for FW-214, which waits for HW-88.
    expect(stuck()).toBe('FW-221, HW-91 and FW-214 wait for work outside this cycle, and stay open.')
    await tick(app, 'FW-214')
    expect(stuck()).toBe('FW-221 and HW-91 wait for work outside this cycle, and stay open.')
  })

  test('no pace gets the rest done when some of it waits for what goes', async () => {
    const app = await open('/cycles/29?out=HW-90,APP-139,FW-218,FW-219,APP-138,HW-88,FW-211,FW-206,FW-209')
    expect(headline(app)).toBe('Without 9 issues, 48 of 54 days will be done on Friday')
    expect(said(app.root.querySelector('.outcome'))).toContain('Then 6 days will be open on Friday.')
  })

  test('a row says what it waits for and until when it is due; what nobody has estimated is said under the figures', async () => {
    const app = await open('/cycles/29')
    expect(said(row(app, 'FW-221'))).toContain('waits for FW-214, due Friday')
    app.engine.context.update('issues', 'APP-138', { estimate: null })
    await settle(10)
    expect(headline(app)).toBe('At this pace 54 of 67 days will be done on Friday')
    expect(said(app.root.querySelector('main'))).toContain('3 working days left, 1 not estimated')
    expect(said(row(app, 'APP-138'))).toContain('no estimate')
  })

  test('an address with a day that is none of the cycle shows what came in', async () => {
    const app = await open('/cycles/29?day=wrong')
    expect(said(app.root.querySelector('.changes'))).toContain('6 days more than the 64 at the start')
  })

  test('two pulled aside one right after the other both go', async () => {
    const app = await open('/cycles/29')
    let at = 1000
    const send = (target: EventTarget, type: string, x: number): void => {
      const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: x, clientY: 20 })
      Object.defineProperty(event, 'timeStamp', { value: at += 100 })
      target.dispatchEvent(event)
    }
    for (const id of ['HW-90', 'APP-139']) {
      Object.defineProperty(row(app, id), 'offsetWidth', { value: 300 })
      send(row(app, id).querySelector('.ui-item__press')!, 'pointerdown', 200)
      for (const x of [120, 40, 40]) send(window, 'pointermove', x)
      send(window, 'pointerup', 40)
    }
    await settle(20)
    expect(['HW-90', 'APP-139'].map((id) => stored(app, id).cycle)).toEqual([30, 30])
  })

  test('a team has its own pace, and its own ticks', async () => {
    const app = await open('/cycles/29?team=FW&out=APP-138,FW-219')
    expect(headline(app)).toBe('Without FW-219, 23 of 29 days will be done on Friday')
    expect(said(app.root.querySelector('.outcome'))).toContain('Then 6 days will be open')
    await press(button('Move to cycle 30', app.root))
    expect([stored(app, 'FW-219').cycle, stored(app, 'APP-138').cycle, app.router.currentRoute.value.query['out']]).toEqual([30, 29, 'APP-138'])
  })

  test('an issue opens over the page, J goes on through the list, and the focus is on its row afterwards', async () => {
    const app = await open('/cycles/29')
    await press(row(app, 'FW-219').querySelector<HTMLElement>('.ui-item__press'))
    expect([app.router.currentRoute.value.path, app.router.currentRoute.value.query['item'], said(document.querySelector('dialog[open] h2'))]).toEqual(['/cycles/29', 'FW-219', 'Keep the last 20 faults across a reset'])
    key(document.activeElement!, 'j')
    await settle(10)
    expect(app.router.currentRoute.value.query['item']).toBe('APP-138')
    await press(document.querySelector<HTMLElement>('dialog[open] button[aria-label="Close"]'))
    expect([app.router.currentRoute.value.query['item'], document.activeElement?.closest('[data-row]')?.getAttribute('data-row')]).toEqual([undefined, 'APP-138'])
  })

  test('a day of the chart shows what was finished on it', async () => {
    const app = await open('/cycles/29?day=2027-02-09')
    const { engine } = app
    const done = engine.store.tables.issues.filter(({ cycle, finished }) => cycle === 29 && finished === '2027-02-09')
    expect(said(app.root.querySelector('.changes h2'))).toBe('Done yesterday')
    expect(app.root.querySelectorAll('.changes tbody tr')).toHaveLength(done.length)
    await press(button('What has changed', app.root))
    expect(app.router.currentRoute.value.query['day']).toBeUndefined()
  })
})

test('closing sends the ticked issues on and the rest to the backlog, and undo opens the cycle again', async () => {
  const app = await open('/cycles/29')
  button('Close cycle', app.root).focus()
  await press(button('Close cycle', app.root))
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')!
  expect(said(dialog.querySelector('h2'))).toBe('Close cycle 29 with 19 issues open?')
  // It fits as a whole, and three people would have too much all the same.
  expect(said(dialog)).toContain('Fits with 1 day to spare. The last three cycles got 59 days done on average. Too much for Tomasz (10 of 8), Leyla (9 of 4) and Daniel (9 of 8).')
  // The row is the box. What a colleague adds meanwhile goes on like the others.
  await press(dialog.querySelector<HTMLElement>('[data-row="HW-90"] .ui-item__press'))
  app.engine.context.update('issues', 'FW-227', { cycle: 29, status: 'todo' })
  await settle(10)
  await press(button('1 new', dialog))
  const box = (id: string): string | null => dialog.querySelector(`[data-row="${id}"] [role="checkbox"]`)!.getAttribute('aria-checked')
  expect([box('HW-90'), box('FW-227')]).toEqual(['false', 'true'])
  app.engine.context.update('issues', 'FW-227', { cycle: 30 })
  await settle(10)
  await press(button('Close cycle', dialog))
  expect([app.router.currentRoute.value.path, headline(app)]).toEqual(['/cycles/30', '65 of 67 days are planned'])
  expect(document.activeElement?.tagName).toBe('MAIN')
  expect([stored(app, 'HW-90').cycle, stored(app, 'APP-138').cycle]).toEqual([null, 30])
  await press(undo())
  expect([app.router.currentRoute.value.path, headline(app)]).toEqual(['/cycles/29', 'At this pace 54 of 70 days will be done on Friday'])
  expect([stored(app, 'HW-90').cycle, stored(app, 'APP-138').cycle]).toEqual([29, 29])
})

describe('the other cycles', () => {
  test('the next one shows who has room, and takes issues back to where one is working', async () => {
    const app = await open('/cycles/30')
    expect(headline(app)).toBe('34 of 67 days are planned')
    expect(app.root.querySelectorAll('[role="meter"]').length).toBeGreaterThan(9)
    const [first] = app.engine.store.tables.issues.filter(({ cycle }) => cycle === 30)
    await tick(app, first!.id)
    expect([headline(app), said(app.root.querySelector('.course'))]).toEqual([`Without ${first!.id}, ${34 - first!.estimate!} of 67 days are planned`, expect.stringContaining(`${33 + first!.estimate!} days are free in this cycle.`) as never])
    expect(button('Move to the backlog', app.root)).toBeTruthy()
  })
  test('a closed one shows what became of its issues, one before only its sums', async () => {
    const app = await open('/cycles/28')
    expect(headline(app)).toBe('60 of 69 days were done')
    expect(said(app.root.querySelector('.issues'))).toContain('What became of it')
    await app.go('/cycles/27')
    expect(headline(app)).toBe('61 of 66 days were done')
    expect(said(app.root.querySelector('main'))).toContain('Only the sums of this cycle are known')
  })
  test('one that does not exist leads to the one that runs', async () => {
    const app = await open('/cycles/99')
    expect(headline(app)).toBe('Cycle 99 does not exist')
    expect(button('Open cycle 29', app.root).getAttribute('href')).toContain('/cycles/29')
  })
  test('what comes later is measured as well: from one that does not exist to one column on a phone, the day that is asked about at its chart', async () => {
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 390 })
    onUnmountAll(() => Object.defineProperty(Element.prototype, 'clientWidth', own))
    const app = await open('/cycles/99')
    await press(button('Open cycle 29', app.root))
    const parts = (): string[] => [...app.root.querySelectorAll('.cycle :is(.burn-up, .issues, .changes)')].map(({ classList }) => ['burn-up', 'issues', 'changes'].find((name) => classList.contains(name))!)
    expect([app.root.querySelector('.cycle')!.hasAttribute('data-beside'), parts()]).toEqual([false, ['burn-up', 'issues', 'changes']])
    // The title is out of sight over a long list: there the bar says what stays open.
    await tick(app, 'APP-138')
    expect([app.root.querySelector('.outcome > p')!.className, said(app.root.querySelector('.outcome > p'))]).toEqual(['', 'Then 13 days will be open on Friday.'])
    await tick(app, 'APP-138')
    await app.go('/cycles/29?day=2027-02-09')
    expect(parts()).toEqual(['burn-up', 'changes', 'issues'])
  })
})

test('states: nothing planned, a fault that can be tried again, German', async () => {
  const empty = await open('/cycles/29', { show: 'empty' })
  expect([headline(empty), said(empty.root.querySelector('main'))]).toEqual(['Cycle 29', expect.stringContaining('Nothing is planned for cycle 29 yet') as never])
  expect(button('New issue', empty.root.querySelector('main')!)).toBeTruthy()
  // With a backlog the first ones come from there.
  const bare = await open('/cycles/30')
  for (const { id, cycle } of [...bare.engine.store.tables.issues]) if (cycle === 30) bare.engine.context.update('issues', id, { cycle: null, status: 'backlog' })
  await settle(10)
  expect(button('Open the backlog', bare.root).getAttribute('href')).toContain('/issues?tab=backlog')
  // One team without any: the cycle is not empty, and the way to the others stays.
  const alone = await open('/cycles/30?team=APP')
  for (const { id, cycle, team } of [...alone.engine.store.tables.issues]) if (cycle === 30 && team === 'APP') alone.engine.context.update('issues', id, { cycle: null, status: 'backlog' })
  await settle(10)
  expect(said(alone.root.querySelector('main .ui-empty-state'))).toMatch(/^No App issue is in cycle 30.*The other teams have \d+ issues in it\./)
  expect(alone.root.querySelectorAll('main [role="tab"]')).toHaveLength(4)
  await press(button('Show all teams', alone.root))
  expect(headline(alone)).toMatch(/of 67 days are planned/)
  const failed = await open('/cycles/29', { show: 'error' })
  expect(button('Retry', failed.root)).toBeTruthy()
  const german = await open('/cycles/29', { locale: 'de' })
  expect(headline(german)).toBe('In diesem Tempo sind am Freitag 54 von 70 Tagen fertig')
})
