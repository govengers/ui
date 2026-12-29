// The timeline as somebody uses it in a meeting: the heading answers while a phase is in the hand, a
// booked date is never moved without being asked, and every step can be taken back.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'
import { unanswered } from './testing'

type Open = OpenSample<Tables, Shown>
const open = (query = '', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', `/timeline${query}`, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const heading = (root: ParentNode): string => said(root.querySelector('main h1'))
const button = (label: string | RegExp, within: ParentNode = document): HTMLButtonElement | undefined =>
  [...within.querySelectorAll<HTMLButtonElement>('button')].find((each) => { const name = each.getAttribute('aria-label') ?? said(each); return typeof label === 'string' ? name === label : label.test(name) })
const pane = (root: ParentNode): HTMLElement | null => root.querySelector('[data-pane="side"]')
const title = (root: ParentNode): string => said(pane(root)?.querySelector('h2'))
const bar = (root: ParentNode, id: string): HTMLElement => root.querySelector(`[data-lane-item="${id}"]`)!
const phase = ({ engine }: Open, id: string) => engine.store.tables.phases.find((each) => each.id === id)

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
  await settle(10)
}

describe('can the radio freeze slip?', () => {
  test('the heading answers at every step, and nothing is saved until it is put down', async () => {
    const page = await open()
    const { root } = page
    expect(heading(root)).toBe('Test lab on 8 March: 5 working days to spare')
    bar(root, 'fw-radio').focus()
    await keys(' ', 'ArrowRight', 'ArrowRight')
    expect(heading(root)).toBe('Test lab on 8 March: no day to spare')
    expect(said(root.querySelector('[data-page="timeline"] > [aria-live="polite"]'))).toBe(heading(root))
    await keys('ArrowRight')
    expect(heading(root)).toBe('Test lab on 8 March: 5 working days short')
    expect(button(/off track/)).toBeUndefined()
    expect(phase(page, 'fw-radio')?.end).toBe('2027-02-12')
    await keys('Escape')
    expect(heading(root)).toBe('Test lab on 8 March: 5 working days to spare')
  })

  test('put down it is saved with all that gives way, and one press takes it back', async () => {
    const page = await open()
    bar(page.root, 'fw-radio').focus()
    await keys(' ', 'ArrowRight', 'ArrowRight', 'ArrowRight', ' ')
    expect([phase(page, 'fw-radio')?.end, phase(page, 'ce-scan')?.end, phase(page, 'ce-lab')?.start]).toEqual(['2027-03-05', '2027-03-12', '2027-03-08'])
    expect(button(/Move Test lab/, page.root.querySelector('.ui-page-header')!)).toBeTruthy()
    // One way out beside the title; more would break it into two lines and move the plan under the hand.
    expect([button(/off track/)!.role, button(/Move Test lab/)!.role]).toEqual(['menuitem', null])
    expect(said(bar(page.root, 'ce-lab'))).toBe('5 working days too early')
    await press(button('Undo'))
    expect(said(bar(page.root, 'ce-lab'))).toBe('5 working days to spare')
    expect([phase(page, 'fw-radio')?.end, heading(page.root)]).toEqual(['2027-02-12', 'Test lab on 8 March: 5 working days to spare'])
  })

  test('tried in the pane, the same is said and drawn, and putting it back leaves nothing behind', async () => {
    const page = await open('?phase=fw-radio')
    const { root } = page
    const side = pane(root)!
    for (let week = 0; week < 3; week++) await press(button('A week later', side))
    expect(heading(root)).toBe('Test lab on 8 March: 5 working days short')
    // Nobody pays for another slot because of dates nobody has saved.
    expect(button(/Move Test lab/, root.querySelector('.ui-page-header')!)).toBeUndefined()
    expect(said(side.querySelector('.follows'))).toContain('Release candidate and Pre-scan in house move along.')
    expect(bar(root, 'fw-radio').getAttribute('aria-label')).toContain('5 Mar')
    // What waits for it is measured from the dates that are tried, and so is what is left of it.
    expect([said(side.querySelector('.behind')), said(side.querySelector('.state'))]).toEqual([expect.stringMatching(/^Release candidate.*the day after/) as never, expect.stringContaining('18 working days left') as never])
    await press(button('Put it back', side))
    expect([heading(root), phase(page, 'fw-radio')?.end]).toEqual(['Test lab on 8 March: 5 working days to spare', '2027-02-12'])
    await press(button('A week later', side))
    await press(button('Move it', side))
    expect([phase(page, 'fw-radio')?.end, button('Move it', side)]).toEqual(['2027-02-19', undefined])
    // It runs: it can end a week earlier once, but not in the past.
    await press(button('A week earlier', side))
    expect(button(/^A week earlier/, side)!.getAttribute('aria-disabled')).toBe('true')
  })
})

test('dates that are tried stay when a colleague saves others meanwhile, and that is said', async () => {
  const page = await open('?phase=fw-radio')
  const side = pane(page.root)!
  const end = (): string => side.querySelector<HTMLInputElement>('input[name="end"]')!.value
  await press(button('A week later', side))
  const tried = end()
  page.engine.context.update('phases', 'fw-radio', { end: '2027-02-15' })
  await settle(10)
  expect([end(), said(side.querySelector('.follows'))]).toEqual([tried, expect.stringMatching(/The saved dates are .*15 Feb.* by now\./) as never])
  await press(button('Put it back', side))
  expect([end() === tried, said(side.querySelector('.follows'))]).toEqual([false, 'It has begun, so only its last day moves.'])
  // Nothing is tried: it follows without a word.
  page.engine.context.update('phases', 'fw-radio', { end: '2027-02-19' })
  await settle(10)
  expect([end(), said(side.querySelector('.follows'))]).toEqual([tried, 'It has begun, so only its last day moves.'])
})

test('while dates are tried in the pane no bar is moved: it would be saved among dates nobody has saved', async () => {
  const page = await open('?phase=fw-radio')
  const side = pane(page.root)!
  for (let week = 0; week < 2; week++) await press(button('A week later', side))
  bar(page.root, 'ce-scan').focus()
  await keys(' ', 'ArrowRight', ' ')
  expect(phase(page, 'ce-scan')).toMatchObject({ start: '2027-02-22' })
  expect(said(page.root.querySelector('.ui-lanes'))).toContain('Radio freeze stands on dates that are not saved. Save them or put them back first.')
  await press(button('Put it back', side))
  bar(page.root, 'ce-scan').focus()
  await keys(' ', 'ArrowRight', ' ')
  expect(phase(page, 'ce-scan')).toMatchObject({ start: '2027-03-01' })
})

test('moved from its menu, the heading goes along before the server has answered', async () => {
  const page = await open()
  bar(page.root, 'fw-radio').focus()
  await settle(3)
  bar(page.root, 'fw-radio').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
  await settle(6)
  const answer = await unanswered(page.engine, async () => {
    await press([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => /^End later by 1 week/.test(said(item))))
  })
  expect([heading(page.root), phase(page, 'fw-radio')?.end]).toEqual(['Test lab on 8 March: 5 working days to spare', '2027-02-12'])
  answer()
  await settle(12)
  expect(phase(page, 'fw-radio')?.end).toBe('2027-02-19')
})

test('a slot that is booked outside is not deleted here', async () => {
  const { root } = await open('?phase=ce-lab')
  await press(button(/^Actions/, pane(root)!) ?? pane(root)!.querySelector<HTMLElement>('[aria-haspopup]'))
  const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].map(said)
  expect([items.includes('Rename'), items.includes('Delete phase')]).toEqual([true, false])
})

test('what runs does not end in the past, by hand either', async () => {
  const page = await open()
  bar(page.root, 'fw-radio').focus()
  await keys(' ', 'ArrowLeft', ' ')
  expect(phase(page, 'fw-radio')?.end).toBe('2027-02-12')
  expect(said(page.root.querySelector('.ui-lanes'))).toContain('It runs, so it cannot end before today.')
})

describe('when it does not fit', () => {
  const late = async (): Promise<Open> => {
    const page = await open('?phase=fw-radio')
    for (let week = 0; week < 3; week++) await press(button('A week later', pane(page.root)!))
    await press(button('Move it', pane(page.root)!))
    return page
  }
  test('the project is marked with a note that is written already', async () => {
    const page = await late()
    await press(button('Mark Radio certification as off track'))
    expect(title(page.root)).toBe('Radio certification')
    const field = pane(page.root)!.querySelector('textarea')!
    expect(field.value).toBe('Pre-scan in house ends 5 working days too late for Test lab.')
    await press(button('Post note'))
    expect(page.engine.store.tables.projects.find(({ id }) => id === 'cert')?.health).toBe('offTrack')
    expect(button(/off track/)).toBeUndefined()
  })
  test('another slot is booked only after its cost and what follows were said', async () => {
    const page = await late()
    await press(button(/Move Test lab/))
    const dialog = document.querySelector('dialog[open]')!
    expect(said(dialog)).toContain('Moving it costs €4,800.00')
    expect([...dialog.querySelectorAll('tbody th')].map(said)).toEqual(['Test lab', 'Report and declaration', 'Release for sale', 'First deliveries'])
    expect(phase(page, 'ce-lab')?.start).toBe('2027-03-08')
    await press(button(/Move Test lab/, dialog))
    expect([phase(page, 'ce-lab')?.start, heading(page.root)]).toEqual(['2027-04-19', 'Test lab on 19 April: 25 working days to spare'])
  })
})

test('a new phase is open at once; deleted, it is gone from the address too', async () => {
  const page = await open('?phase=fw-rc')
  await press(button('New phase'))
  const dialog = document.querySelector('dialog[open]')!
  const name = dialog.querySelector<HTMLInputElement>('[name="name"]')!
  name.value = 'Hand-over'
  name.dispatchEvent(new Event('input', { bubbles: true }))
  await press(button('Add phase', dialog))
  expect(title(page.root)).toBe('Hand-over')
  await press(button('More for Hand-over'))
  await press([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((entry) => said(entry) === 'Delete phase'))
  expect([page.engine.store.tables.phases.some((each) => each.name === 'Hand-over'), page.router.currentRoute.value.query]).toEqual([false, {}])
})

test('a link that is refused keeps the dates open with the reason, and moves nothing', async () => {
  const page = await open()
  bar(page.root, 'fw-rc').focus()
  await keys('d')
  const dialog = document.querySelector<HTMLElement>('dialog[open]')!
  const field = dialog.querySelector<HTMLInputElement>('input[name="after"]')!
  field.focus()
  const find = async (name: string): Promise<void> => {
    field.value = name
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(6)
  }
  // Nothing begins after a gate: it is not offered.
  await find('Release for pilot')
  expect(dialog.querySelectorAll('[role="option"]').length).toBe(0)
  await find('Board rev C')
  await keys('Enter')
  // Deleted by a colleague at the moment it is saved.
  page.engine.store.tables.phases.splice(page.engine.store.tables.phases.findIndex(({ id }) => id === 'pi-board'), 1)
  dialog.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(12)
  expect(document.querySelector('dialog[open]')).toBe(dialog)
  expect(dialog.querySelector('[role="alert"]')).not.toBeNull()
  expect(phase(page, 'fw-rc')).toMatchObject({ after: ['fw-radio'], start: '2027-02-22' })
})

test('a gate says what is still open, who signs and that it waits', async () => {
  const { root } = await open('?gate=g-pilot')
  expect(title(root)).toBe('Release for pilot')
  expect(said(pane(root)!.querySelector('footer'))).toBe('It can be signed once 2 more things are true.')
  expect(button(/^Sign/, pane(root)!)).toBeUndefined()
})

test('without a plan there is one way on, and a failure can be tried again', async () => {
  const { root } = await open('', { show: 'empty' })
  expect([heading(root), said(root.querySelector('main .ui-empty-state [data-action="createPhase"]'))]).toEqual(['Timeline', 'New phase'])
  const failed = await open('', { show: 'error' })
  expect(button('Retry', failed.root.querySelector('main')!)).toBeTruthy()
})
