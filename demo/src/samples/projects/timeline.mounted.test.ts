// The timeline as somebody uses it in a meeting: the heading answers while a phase is in the hand, a
// booked date is never moved without being asked, and every step can be taken back.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Shown, Tables } from './model'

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
    expect(heading(root)).toBe('Test lab on March 8: 5 working days to spare')
    bar(root, 'fw-radio').focus()
    await keys(' ', 'ArrowRight', 'ArrowRight')
    expect(heading(root)).toBe('Test lab on March 8: no day to spare')
    await keys('ArrowRight')
    expect(heading(root)).toBe('Test lab on March 8: 5 working days short')
    expect(button(/off track/)).toBeUndefined()
    expect(phase(page, 'fw-radio')?.end).toBe('2027-02-12')
    await keys('Escape')
    expect(heading(root)).toBe('Test lab on March 8: 5 working days to spare')
  })

  test('put down it is saved with all that gives way, and one press takes it back', async () => {
    const page = await open()
    bar(page.root, 'fw-radio').focus()
    await keys(' ', 'ArrowRight', 'ArrowRight', 'ArrowRight', ' ')
    expect([phase(page, 'fw-radio')?.end, phase(page, 'ce-scan')?.end, phase(page, 'ce-lab')?.start]).toEqual(['2027-03-05', '2027-03-12', '2027-03-08'])
    // One way out beside the title; more would break it into two lines and move the plan under the hand.
    expect([button(/off track/)!.role, button(/Move Test lab/)!.role]).toEqual(['menuitem', null])
    expect(said(bar(page.root, 'ce-lab'))).toBe('5 working days too early')
    await press(button('Undo'))
    expect(said(bar(page.root, 'ce-lab'))).toBe('5 working days to spare')
    expect([phase(page, 'fw-radio')?.end, heading(page.root)]).toEqual(['2027-02-12', 'Test lab on March 8: 5 working days to spare'])
  })

  test('tried in the pane, the same is said and drawn, and putting it back leaves nothing behind', async () => {
    const page = await open('?phase=fw-radio')
    const { root } = page
    const side = pane(root)!
    for (let week = 0; week < 3; week++) await press(button('A week later', side))
    expect(heading(root)).toBe('Test lab on March 8: 5 working days short')
    expect(said(side.querySelector('.follows'))).toContain('Release candidate and Pre-scan in house move along.')
    expect(bar(root, 'fw-radio').getAttribute('aria-label')).toContain('Mar 5')
    await press(button('Put it back', side))
    expect([heading(root), phase(page, 'fw-radio')?.end]).toEqual(['Test lab on March 8: 5 working days to spare', '2027-02-12'])
    await press(button('A week later', side))
    await press(button('Move it', side))
    expect([phase(page, 'fw-radio')?.end, button('Move it', side)]).toEqual(['2027-02-19', undefined])
  })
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
    expect(said(dialog)).toContain('Another slot costs €4,800.00')
    expect([...dialog.querySelectorAll('tbody th')].map(said)).toEqual(['Test lab', 'Report and declaration', 'Release for sale', 'First deliveries'])
    expect(phase(page, 'ce-lab')?.start).toBe('2027-03-08')
    await press(button(/Move Test lab/, dialog))
    expect([phase(page, 'ce-lab')?.start, heading(page.root)]).toEqual(['2027-04-19', 'Test lab on April 19: 25 working days to spare'])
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
