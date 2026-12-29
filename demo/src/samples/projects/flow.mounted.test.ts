// Flow: how long issues take, the issues behind a bar, what is open for too long, and the cycles.
import { describe, expect, test } from 'bun:test'
import { key, onUnmountAll, settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'

type Open = OpenSample<Tables, Shown>
const open = (path = '/reports/flow', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const headline = ({ root }: Open): string => said(root.querySelector('main h1'))
const title = ({ root }: Open): string => said(root.querySelector('.issues h2'))
const rows = ({ root }: Open): string[] => [...root.querySelectorAll<HTMLElement>('.issues [data-row]:not([data-row-head])')].map((row) => row.dataset['row']!)
const bars = ({ root }: Open): string[] => [...root.querySelectorAll('.ui-distribution__count')].map(said)
const bar = ({ root }: Open, days: number): HTMLElement => root.querySelectorAll<HTMLElement>('button.ui-distribution__bin')[days - 1]!

/** jsdom lays nothing out. */
function asWideAs(px: number): void {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => px })
  onUnmountAll(() => Object.defineProperty(Element.prototype, 'clientWidth', own))
}

async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(10)
}

describe('how long an issue takes', () => {
  test('stands in the headline, in the bars and in the list of what takes longer', async () => {
    const app = await open()
    expect(headline(app)).toBe('Half of the issues are done within 3 days, 51 of 56 within 5')
    expect(said(app.root.querySelector('main'))).toContain('56 issues finished since 18 Jan')
    expect(bars(app)).toEqual(['5', '17', '12', '12', '5', '2', '1', '0', '2', '0'])
    expect([title(app), rows(app)]).toEqual(['Under way for more than 5 days', ['FW-214', 'HW-88', 'APP-131']])
    expect(said(app.root.querySelector('.issues'))).toContain('waits for HW-88, due tomorrow')
    // The one to see to first: two others wait for it, and today is its day.
    expect(said(app.root.querySelector('.issues [data-row="HW-88"]'))).toContain('FW-214 and HW-91 wait for it, due today')
    expect(said(app.root.querySelector('.issues'))).toContain('with Priya for review')
  })

  test('without room for the names each bar says how many are open there, and an empty one says that nothing took so long', async () => {
    asWideAs(390)
    const app = await open()
    const last = [...app.root.querySelectorAll('.ui-distribution__column')].at(-1)!
    expect([said(last.querySelector('.ui-visually-hidden')), said(last.querySelector('.ui-distribution__item'))]).toEqual(['10 days: Finished 0, Under way 1', '1'])
    await press(bar(app, 8))
    expect(said(app.root.querySelector('.issues'))).toContain('No issue took 8 days, and none has been under way for 8 days.')
  })

  test('a bar shows its issues, the open ones first, and lets go of them', async () => {
    const app = await open()
    await press(bar(app, 2))
    expect([title(app), app.router.currentRoute.value.query['days']]).toEqual(['Issues of 2 days', '2'])
    expect([rows(app).length, rows(app).slice(0, 3).sort()]).toEqual([20, ['APP-134', 'FW-211', 'FW-212']])
    expect(said(app.root.querySelector('.issues'))).toMatch(/Finished ?17/)
    await press(bar(app, 2))
    expect([title(app), app.router.currentRoute.value.query['days']]).toEqual(['Under way for more than 5 days', undefined])
  })

  test('a team has its own figures; the cycles are those of all', async () => {
    const app = await open('/reports/flow?team=HW')
    expect(headline(app)).toBe('Half of the issues are done within 3 days, 15 of 17 within 4')
    expect(rows(app)).toEqual(['HW-88'])
    expect(said(app.root.querySelector('.cycles'))).toContain('All teams finish 59 days a cycle')
    expect(app.root.querySelector('.cycles a')!.getAttribute('href')).toContain('/cycles/29')
    // A cycle that is chosen keeps its link until somebody has pressed it.
    await app.go('/reports/flow?cycle=28')
    expect(app.root.querySelector('.cycles a')!.getAttribute('href')).toContain('/cycles/28')
    await app.go('/reports/flow?cycle=27')
    expect(app.root.querySelector('.cycles a')).toBeNull()
  })

  test('what a colleague finishes goes up into its bar', async () => {
    const app = await open()
    app.engine.context.update('issues', 'APP-131', { status: 'done', finished: '2027-02-10' })
    await settle(10)
    expect([bars(app)[5], rows(app)]).toEqual(['3', ['FW-214', 'HW-88']])
  })

  test('an open issue stands over its bar, and one that is approved goes up into it', async () => {
    const app = await open()
    await press([...app.root.querySelectorAll<HTMLElement>('.ui-distribution__item a')].find((link) => said(link) === 'FW-209'))
    expect([app.router.currentRoute.value.path, app.router.currentRoute.value.query['item']]).toEqual(['/reports/flow', 'FW-209'])
    await new Promise((resolve) => setTimeout(resolve, 5))
    await press([...app.root.querySelectorAll<HTMLElement>('button')].find((button) => said(button) === 'Approve'))
    expect([bars(app)[3], app.engine.store.tables.issues.find(({ id }) => id === 'FW-209')!.status]).toEqual(['13', 'done'])
  })

  test('an issue of the list opens over the page, and there the next of the list follows', async () => {
    asWideAs(1100)
    const app = await open()
    const shown = (): unknown => app.router.currentRoute.value.query['item']
    const rowLink = (id: string): HTMLElement => app.root.querySelector<HTMLElement>(`.issues [data-row="${id}"] .ui-item__press`)!
    rowLink('FW-214').focus()
    key(rowLink('FW-214'), 'ArrowDown')
    await settle(4)
    expect(shown()).toBeUndefined()
    await press(rowLink('FW-214'))
    expect(document.querySelector('.ui-detail-drawer__record')!.closest('.flow')).toBeNull()
    key(document.activeElement!, 'j')
    await settle(10)
    expect([shown(), rows(app)]).toEqual(['HW-88', ['FW-214', 'HW-88', 'APP-131']])
    // Opened from the bars it goes on through all that are open, also past one that stands in the list, too.
    await press(document.querySelector<HTMLElement>('dialog[open] button[aria-label="Close"]'))
    await press([...app.root.querySelectorAll<HTMLElement>('.ui-distribution__item a')].find((link) => said(link) === 'FW-206'))
    const steps: unknown[] = []
    for (let step = 0; step < 4; step++) { key(document.activeElement!, 'k'); await settle(10); steps.push(shown()) }
    expect(new Set(steps).size).toBe(4)
    // One that stands in both is stepped from where it was pressed.
    await press(document.querySelector<HTMLElement>('dialog[open] button[aria-label="Close"]'))
    const all = [...app.root.querySelectorAll<HTMLElement>('.ui-distribution__item a')].map((link) => said(link).split(',')[0]!)
    await press([...app.root.querySelectorAll<HTMLElement>('.ui-distribution__item a')].find((link) => said(link).startsWith('HW-88')))
    key(document.activeElement!, 'k')
    await settle(10)
    expect(shown()).toBe(all[all.indexOf('HW-88') - 1])
    await press(document.querySelector<HTMLElement>('dialog[open] button[aria-label="Close"]'))
    await press(rowLink('HW-88'))
    key(document.activeElement!, 'k')
    await settle(10)
    expect(shown()).toBe('FW-214')
  })

  test('one that took very long shares the last bar and says its own days', async () => {
    const app = await open()
    app.engine.context.update('issues', 'APP-131', { started: '2026-12-07' })
    await settle(10)
    const last = [...app.root.querySelectorAll('.ui-distribution__column')].at(-1)!
    expect([bars(app).length, said(last.querySelector('.ui-visually-hidden'))]).toEqual([16, '16 days and more: Finished 0, Under way 1'])
    await press(bar(app, 16))
    expect([title(app), said(app.root.querySelector('.issues [data-row="APP-131"]'))]).toEqual(['Issues of 16 days and more', expect.stringContaining('48 days') as never])
  })

  test('on a phone the list of a pressed bar comes into sight, and how many it has is said', async () => {
    asWideAs(390)
    const app = await open()
    const shown: string[] = []
    const own = HTMLElement.prototype.scrollIntoView
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) { shown.push(said(this)) }
    onUnmountAll(() => { HTMLElement.prototype.scrollIntoView = own })
    app.root.querySelector<HTMLElement>('.issues h2')!.getBoundingClientRect = () => ({ bottom: 1200 }) as DOMRect
    await press(bar(app, 2))
    expect([shown, said(app.root.querySelector('.flow > [aria-live]'))]).toEqual([['Issues of 2 days'], 'Issues of 2 days: 20 issues'])
  })

  test('with a key the focus goes along to the list, and stays there when that is closed again', async () => {
    asWideAs(390)
    const app = await open()
    const own = HTMLElement.prototype.scrollIntoView
    HTMLElement.prototype.scrollIntoView = () => undefined
    onUnmountAll(() => { HTMLElement.prototype.scrollIntoView = own })
    app.root.querySelector<HTMLElement>('.issues h2')!.getBoundingClientRect = () => ({ bottom: 1200 }) as DOMRect
    bar(app, 2).focus()
    await press(bar(app, 2))
    expect(said(document.activeElement)).toBe('Issues of 2 days')
    const back = app.root.querySelector<HTMLElement>('.issues button')!
    back.focus()
    await press(back)
    expect(said(document.activeElement)).toBe('Under way for more than 5 days')
  })

  test('a team that has none leads to all of them', async () => {
    const app = await open('/reports/flow?team=HW')
    for (const { id } of app.engine.store.tables.issues.filter(({ team }) => team === 'HW')) app.engine.context.remove('issues', id)
    await settle(10)
    expect([headline(app), app.root.querySelector('.spread'), app.root.querySelector('.issues')]).toEqual(['Nothing of Hardware is finished or under way', null, null])
    await press([...app.root.querySelectorAll<HTMLElement>('main button')].find((each) => said(each) === 'Show all teams'))
    expect(headline(app)).toContain('Half of the issues')
  })

  test('what is under way is shown also before the first one is finished', async () => {
    const app = await open()
    for (const { id } of app.engine.store.tables.issues.filter(({ status }) => status === 'done')) app.engine.context.remove('issues', id)
    await settle(10)
    expect([headline(app), title(app), rows(app)[0]]).toEqual(['Nothing is finished yet', 'Under way', 'FW-214'])
  })

  test('says so when there are too few to say something', async () => {
    const app = await open()
    for (const { id } of app.engine.store.tables.issues.filter(({ status }) => status === 'done').slice(4)) app.engine.context.remove('issues', id)
    await settle(10)
    expect(headline(app)).toBe('4 issues are finished so far')
    expect(said(app.root.querySelector('.ui-distribution'))).toContain('Too few finished issues for a statement (4 of 10).')
    expect(app.root.querySelector('.ui-distribution__mark')).toBeNull()
    // What takes long is not known yet; what is open is, the oldest first.
    expect([title(app), rows(app)[0], said(app.root.querySelector('.issues')).includes('were done by then')]).toEqual(['Under way', 'FW-214', false])
  })
})

test('states: nothing finished yet, a fault that can be tried again, German', async () => {
  const empty = await open('/reports/flow', { show: 'empty' })
  expect(headline(empty)).toBe('Nothing is finished yet')
  expect(empty.root.querySelector('main a[href*="/cycles"]')).toBeTruthy()
  const failed = await open('/reports/flow', { show: 'error' })
  expect(failed.root.querySelector('main [data-action="retry"]')).toBeTruthy()
  const german = await open('/reports/flow', { locale: 'de' })
  expect(headline(german)).toBe('Die Hälfte der Aufgaben ist in 3 Tagen fertig, 51 von 56 in 5')
})
