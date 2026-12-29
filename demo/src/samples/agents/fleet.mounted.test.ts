// The Fleet as a person uses it: the lanes say what the rows say, a planned run is moved, left out or
// started, a rule is changed, and a pause says what it does before it does it.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'
import type { Showing } from '../sample'
import { useStore } from './store'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const named = (root: ParentNode, name: string): HTMLElement | undefined => all(root, 'button').find((each) => text(each) === name)
async function press(element: Element | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  ;(element as HTMLElement).click()
  await settle(8)
}
const open = (path = '/fleet', show: Showing = 'normal') => openSample('agents', path, { show })
const bar = (root: ParentNode, id: string) => root.querySelector<HTMLElement>(`[data-lane-item="${id}"]`)
const facts = (root: ParentNode): Record<string, string> => Object.fromEntries(all(root, '.ui-page-header__fact').map((fact) => [text(fact.querySelector('dt')), text(fact.querySelector('dd'))]))
const running = (root: ParentNode): number => all(root, '[data-lane-item][data-state="running"]').length
const undo = (): HTMLElement | undefined => all(document, '.ui-toast button').find((each) => text(each) === 'Undo')

let wide = true
const narrow = globalThis.matchMedia
beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: wide && query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
afterAll(() => { globalThis.matchMedia = narrow })

describe('the Fleet', () => {
  test('answers first what one looks at it for, and has a lane for every agent', async () => {
    const { root } = await open()
    expect(facts(root)).toEqual({
      Stuck: 'Freight checker, since 08:46', Tonight: 'Night watch, 20:00 to 06:00', 'Next by itself': '15:10, Freight checker',
      'Booking system overlap': '24 Nov, 02:00, Site mechanic and Night watch, and 1 more',
    })
    // The link leads to what lets it go on, not to whatever is first on the Desk.
    expect(root.querySelector('.ui-page-header__fact a')?.getAttribute('href')).toBe('/?item=A-321')
    // One fact leads, and the bar it speaks of says so itself.
    expect(all(root, '.ui-page-header__fact dd[data-tone]').map(text)).toEqual(['Freight checker, since 08:46'])
    expect(text(bar(root, 'R-2417'))).toBe('Stuck')
    expect(bar(root, 'R-2417')?.getAttribute('aria-label')).toStartWith('13:20 to Tarnholm: 12 declarations')
    expect(all(root, '[data-lane-row]').map((row) => row.dataset['laneRow'])).toEqual(['refunds', 'invoices', 'timetable', 'site', 'night', 'freight', 'handbook', 'reviews'])
    expect(text(root.querySelector('[data-lane-row="reviews"]'))).toContain('Paused by Oskar Lind, 10 Nov')
  })

  test('the day is named once: around today in words, since the lanes have the date', async () => {
    const { root } = await open()
    const when = (): string => text(root.querySelector('.when h2'))
    expect(when()).toBe('Today')
    await press(root.querySelector('.when button[aria-label="Next day"]'))
    expect(when()).toBe('Tomorrow')
    await press(root.querySelector('.when button[aria-label="Next day"]'))
    expect(when()).toBe('Saturday 21 November')
  })

  test('a bar opens its run beside the lanes, with the way to decide; the address says so', async () => {
    const { root, router } = await open()
    await press(bar(root, 'R-2418'))
    expect(router.currentRoute.value.query['item']).toBe('R-2418')
    const glance = root.querySelector('[data-pane="side"]')!
    expect(text(glance)).toContain('Waits for your yes to 14 refunds')
    expect(all(glance, 'footer a').map((link) => [text(link), link.getAttribute('href')])).toEqual([['Decide now', '/?item=A-322'], ['Open run', '/runs/R-2418']])
  })

  test('a night belongs to both of its days: the watch of the evening before is drawn until it ends', async () => {
    const { root, router } = await open('/fleet?day=2026-11-20')
    const watches = (): (string | undefined)[] => all(root, '[data-lane-row="night"] [data-lane-item]').map((item) => item.dataset['laneItem'])
    expect(watches()).toEqual(['S-2@2026-11-19T20:00', 'S-2@2026-11-20T20:00'])
    await router.push('/fleet?day=2026-11-24&item=S-3@2026-11-24T02:00')
    await settle(8)
    // What the warning speaks of stands in the lane.
    expect(text(root.querySelector('[data-pane="side"]'))).toContain('Night watch runs then, too, until 06:00.')
    expect(watches()).toEqual(['S-2@2026-11-23T20:00', 'S-2@2026-11-24T20:00'])
  })

  test('from a planned run to its rule: the one that is meant opens, also from a link', async () => {
    const { root, router } = await open('/fleet?item=S-4@2026-11-19T15:10')
    await press(named(root.querySelector('[data-pane="side"]')!, 'Change the rule'))
    expect(router.currentRoute.value.query).toEqual({ view: 'rules', rule: 'S-4' })
    const sheet = (): string => text(document.querySelector('dialog[open]'))
    expect(sheet()).toContain('When Freight checker runs')
    expect(document.querySelectorAll('dialog[open] input').length).toBeGreaterThan(2)
    await press(named(document.querySelector('dialog[open]')!, 'Cancel'))
    // Nothing was changed, so nobody is asked.
    expect(router.currentRoute.value.query).toEqual({ view: 'rules' })
    const linked = await open('/fleet?view=rules&rule=S-1')
    expect(linked.router.currentRoute.value.query['rule']).toBe('S-1')
    expect(sheet()).toMatch(/When .+ runs/)
  })

  test('no button of a form is out of use: one says what is missing, the other has nothing to save and closes', async () => {
    const { root } = await open('/fleet?item=S-4@2026-11-19T15:10')
    root.querySelector('[data-pane="side"] form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(4)
    expect(text(root.querySelector('[data-pane="side"] form [role="alert"]'))).toBe('It is planned for then already. Choose another time.')
    const { router } = await open('/fleet?view=rules&rule=S-1')
    const save = named(document.querySelector('dialog[open]')!, 'Save the rule') as HTMLButtonElement
    expect(save.disabled).toBe(false)
    document.querySelector('dialog[open] form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(4)
    expect(router.currentRoute.value.query).toEqual({ view: 'rules' })
  })

  test('two on one system: said on the bar and beside it, and one press moves the run out of the way', async () => {
    const { root } = await open('/fleet?view=week&day=2026-11-24&item=S-3@2026-11-24T02:00')
    const side = () => root.querySelector('[data-pane="side"]')!
    expect(text(side())).toContain('Night watch runs then, too, until 06:00.')
    await press(named(side(), 'Move to 06:00'))
    expect(text(side())).not.toContain('Night watch runs then')
    expect(text(side())).toContain('Moved once, from 24 Nov, 02:00')
    expect(named(side(), 'From now on every Tuesday and Thursday at 06:00')).toBeTruthy()
    // The next one is told instead.
    expect(facts(root)['Booking system overlap']).toBe('26 Nov, 02:00, Site mechanic and Night watch')
    await press(undo())
    expect(text(side())).toContain('Night watch runs then, too')
  })

  test('a rule says before it is saved whom it meets on the booking system, and says so no more at another time', async () => {
    await open('/fleet?view=rules&rule=S-3')
    const sheet = () => document.querySelector<HTMLElement>('dialog[open]')!
    const said = 'Night watch runs then, too, until 06:00. Both read the booking system, which slows the counter down.'
    expect(text(sheet())).toContain(said)
    const field = sheet().querySelector<HTMLInputElement>('input[name="time-1"]')!
    field.value = '07:00'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.dispatchEvent(new Event('change', { bubbles: true }))
    field.dispatchEvent(new Event('blur'))
    await settle(8)
    expect(text(sheet())).toContain('Every Tuesday and Thursday at 07:00')
    expect(text(sheet())).not.toContain('Night watch runs then')
  })

  test('on a slow connection the button that was pressed turns, and no other; a second press waits for its turn', async () => {
    const { root } = await open('/fleet?item=S-4@2026-11-19T15:10', 'slow')
    await new Promise((resolve) => setTimeout(resolve, 2600))
    await settle(8)
    const turning = (): (string | undefined)[] => all(root, '[data-pane="side"] button[data-action]').filter((each) => each.dataset['state'] === 'loading').map((each) => each.dataset['action'])
    await press(root.querySelector('[data-pane="side"] [data-action="skipOnce"]'))
    expect(turning()).toEqual(['skipOnce'])
    await press(root.querySelector('[data-pane="side"] [data-action="runNow"]'))
    expect([...turning()].sort()).toEqual(['runNow', 'skipOnce'])
    await new Promise((resolve) => setTimeout(resolve, 1700))
    await settle(8)
    expect(turning()).toEqual(['runNow'])
    await new Promise((resolve) => setTimeout(resolve, 1600))
    await settle(8)
    expect(all(root, '[data-pane="side"] button[data-state="loading"]')).toEqual([])
    expect(useStore().state.value.entries.slice(-2).map((entry) => entry.text)).toEqual(['Leaves out: Check the declarations of the next sailing, 19 Nov 15:10', 'Started R-2424 by hand'])
  }, 15_000)

  test('a planned run is left out and comes back, or begins now', async () => {
    const { root } = await open('/fleet?item=S-4@2026-11-19T15:10')
    await press(root.querySelector('[data-pane="side"] [data-action="skipOnce"]'))
    expect(facts(root)['Next by itself']).toBe('20:00, Night watch')
    expect(bar(root, 'S-4@2026-11-19T15:10')?.dataset['state'] ?? bar(root, 'S-4@2026-11-19T15:10')?.getAttribute('aria-label')).toMatch(/skipped/i)
    await press(root.querySelector('[data-pane="side"] [data-action="skipOnce"]'))
    expect(facts(root)['Next by itself']).toBe('15:10, Freight checker')
    await press(root.querySelector('[data-pane="side"] [data-action="runNow"]'))
    expect(running(root)).toBe(6)
  })

  test('a watch is not moved out of the night: the way leads to the other one', async () => {
    const { root, router } = await open('/fleet?day=2026-11-23&item=S-2@2026-11-23T20:00')
    const side = (): HTMLElement => root.querySelector<HTMLElement>('[data-planned]')!
    expect(all(side(), 'button').map(text).filter((name) => name.startsWith('Move to'))).toEqual([])
    await press(named(side(), 'Show Site mechanic'))
    expect(router.currentRoute.value.query['item']).toBe('S-3@2026-11-24T02:00')
  })

  test('a pause says what it does, and then nothing comes by itself', async () => {
    const { root } = await open()
    await press(named(root, 'Pause the fleet'))
    const dialog = document.querySelector('dialog[open]')!
    expect(all(dialog, 'li').map(text)).toEqual(['5 runs stop where they are, and go on from there afterwards.', 'It lasts until somebody lets the fleet go on. If that is later than the next planned run, it is left out: Freight checker, 15:10. By tomorrow, 09:42, that would be 5 runs.', 'What waits for you stays on the Desk, and can be decided.'])
    await press(dialog.querySelector('[data-action="pauseFleet"]'))
    expect(facts(root)['Next by itself']).toBe('Nothing, the fleet is paused')
    expect(facts(root)['Tonight']).toBe('No night watch')
    expect(all(root, '.ui-page-header__fact dd[data-tone]').map(text)).toContain('No night watch')
    // What was planned says so itself; that all of them rest is said once, over the page.
    expect(bar(root, 'S-4@2026-11-19T15:10')?.getAttribute('aria-label')).toContain('Skipped, Paused since 09:42')
    expect(all(root, '.ui-lanes__away').map(text).filter(Boolean)).toEqual(['Paused by Oskar Lind, 10 Nov'])
    // One way back, in the bar over every page.
    expect(all(root, '[data-action="resumeFleet"]')).toHaveLength(1)
  })

  test('a rule goes off and on in its row; the lanes follow', async () => {
    const { root, router } = await open('/fleet?view=rules')
    expect(all(root, 'tbody tr')).toHaveLength(8)
    const night = root.querySelector('tr[data-key="S-2"]')!
    expect(text(night)).toContain('Every day at 20:00')
    await press(night.querySelector('[role="switch"]'))
    expect(facts(root)['Tonight']).toBe('No night watch')
    await router.push('/fleet')
    await settle(8)
    expect(bar(root, 'S-2@2026-11-19T20:00')).toBeNull()
  })

  test('without agents, while it is read, and when it could not be read', async () => {
    const empty = await open('/fleet', 'empty')
    expect(text(empty.root.querySelector('[data-page="fleet.day"]'))).toContain('No agents yet')
    expect(all(empty.root, '.ui-page-header button')).toHaveLength(0)
    const loading = await open('/fleet', 'loading')
    expect(text(loading.root.querySelector('h1'))).toBe('Fleet')
    expect(all(loading.root, '[data-lane-row]')).toHaveLength(8)
    expect(all(loading.root, '[data-lane-item]')).toHaveLength(0)
    const failed = await open('/fleet', 'error')
    // Not a run, a figure or a date of any of them stands there, also not beside a run the address names.
    expect(text(failed.root.querySelector('.fleet [data-pane="main"]'))).toContain('The runs could not be read.Retry')
    expect(all(failed.root, '[data-lane-row], [data-lane-item], .ui-page-header__fact')).toHaveLength(0)
    expect((await open('/fleet?item=R-2418', 'error')).root.querySelector('[data-run]')).toBeNull()
  })

  test('on a phone it is one list by time', async () => {
    wide = false
    const { root, router } = await open()
    expect(all(root, 'main h3').map(text)).toEqual(['Your turn', 'Working5', 'Planned2', 'Finished3'])
    // What cannot go on is the first line, and says so.
    expect(all(root, 'main [data-row^="R-"]').map(({ dataset }) => dataset['row']).slice(0, 2)).toEqual(['R-2417', 'R-2418'])
    expect(text(root.querySelector('[data-row="R-2417"]'))).toContain('Stuck')
    await press(root.querySelector('[data-row="S-2@2026-11-19T20:00"] button'))
    expect(router.currentRoute.value.query['item']).toBe('S-2@2026-11-19T20:00')
    // Back closes what is open, and does not leave the Fleet.
    router.back()
    await new Promise((resolve) => setTimeout(resolve, 20))
    await settle(8)
    expect([router.currentRoute.value.path, router.currentRoute.value.query['item']]).toEqual(['/fleet', undefined])
    // The week begins with what comes, day by day; tomorrow has the end of tonight in it.
    await router.push('/fleet?view=week')
    await settle(8)
    expect(all(root, 'main h3').map(text).slice(0, 5)).toEqual(['Thursday 19 November2', 'Friday 20 November5', 'Saturday 21 November4', 'Sunday 22 November4', 'Your turn'])
    await router.push('/fleet?day=2026-11-20')
    await settle(8)
    expect(text(root.querySelector('[data-row="S-2@2026-11-19T20:00"]'))).toContain('until 06:00')
    // A day that is over: what began then and still waits is in it.
    await router.push('/fleet?day=2026-11-18')
    await settle(8)
    expect(text(all(root, 'main h3')[0])).toBe('Still open3')
    expect(all(root, 'main [data-row^="R-"]').map(({ dataset }) => dataset['row']).slice(0, 3)).toEqual(['R-2410', 'R-2411', 'R-2413'])
    wide = true
  })

  test('a planned run that has begun meanwhile is that run, with the way to it', async () => {
    const { root } = await open('/fleet?item=S-1@2026-11-19T09:30')
    expect(text(root.querySelector('[data-pane="side"]'))).toContain('Match 31 supplier invoices of 18 Nov')
  })
})
