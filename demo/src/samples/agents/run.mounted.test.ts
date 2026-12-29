// One run as a person follows it: what it did in order, a word to it, stopping and going on.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'
import { commands } from './commands'
import { useStore } from './store'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const named = (root: ParentNode, name: string): HTMLElement => all(root, 'button').find((each) => text(each) === name)!
/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}
// As wide as a tablet: on a phone the facts are on the other side.
const narrow = globalThis.matchMedia
beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
afterAll(() => { globalThis.matchMedia = narrow })
const head = (root: ParentNode): string => text(root.querySelector('.ui-page-header'))

describe('a run', () => {
  test('says what it is doing, for whom, for how much, and how far its plan is', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    expect(text(root.querySelector('h1'))).toBe('Update the payment library to 8.3')
    for (const part of ['RunR-2419', 'Working', 'Running the checkout tests', '131 of 218', 'Site mechanic, version 22', '09:18 by Jonas Eide', '24m', '€1.93, no limit set']) expect(head(root)).toContain(part)
    expect(text(root.querySelector('.plan .ui-checklist__count'))).toBe('4 of 8 done')
    expect(all(root, '[data-file]').map(text)).toEqual(['checkout/pay.ts+5-4', 'checkout/refund.ts+2-2', 'package.json+1-1'])
    expect(root.querySelector('a[aria-current="page"], a[data-current]')?.textContent).toContain('Desk')
  })

  test('a word to it stands over the field until it is read, a second one goes along, and both can be taken back', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    const field = root.querySelector<HTMLTextAreaElement>('textarea[name="message"]')!
    const tell = async (words: string): Promise<void> => {
      field.value = words
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await settle(4)
      await press(root.querySelector<HTMLElement>('.tell [data-action="steerRun"]'))
    }
    await tell('Leave the vouchers for tomorrow')
    expect(text(root.querySelector('.told p'))).toContain('Leave the vouchers for tomorrow')
    expect(field.value).toBe('')
    await tell('And tell Oskar')
    expect(root.querySelector('.told p')?.textContent).toContain('Leave the vouchers for tomorrow\nAnd tell Oskar')
    await press(named(root, 'Take back'))
    expect(root.querySelector('.told')).toBeNull()
  })

  test('what a tool gave back is behind the entry: the first lines, and all of them', async () => {
    const { root } = await openSample('agents', '/runs/R-2419?step=R-2419.4')
    const entry = root.querySelector('[data-entry="R-2419.4"]')!
    expect(entry.querySelector('details')?.hasAttribute('open')).toBe(true)
    expect(all(entry, 'details li')).toHaveLength(12)
    await press(named(entry, 'Show all 164 lines'))
    expect(all(entry, 'details li')).toHaveLength(164)
  })

  test('an entry says how it came out, not how long it took, and what it changed is one press away', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    const entry = (nth: number): string => text(root.querySelector(`[data-entry="R-2419.${nth}"]`))
    expect(entry(3)).toContain('+8 -7')
    expect(entry(4)).toContain('164 passed')
    // The number has said it.
    expect(entry(4)).not.toContain('164 of 164')
    expect(all(root, '[data-entry="R-2419.3"] details [data-lines-of]').map((file) => file.dataset['linesOf'])).toEqual(['checkout/pay.ts', 'checkout/refund.ts', 'package.json'])
  })

  test('the plan can be changed where it has not begun', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    const plan = (): (string | undefined)[] => all(root, '.plan [data-check]').map((step) => text(step.querySelector('.ui-check__label')))
    expect(all(root, '.plan [data-check] button[aria-haspopup]')).toHaveLength(2)
    await press(named(root, 'Step'))
    const field = root.querySelector<HTMLInputElement>('input[name="step"]')!
    field.value = 'Tell Oskar'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    await press(root.querySelector<HTMLElement>('.plan form button'))
    expect(plan().slice(-2)).toEqual(['Tell Oskar', 'Ask for a review'])
  })

  test('a step somebody is writing stands there again after a look at the trace', async () => {
    const { root, go } = await openSample('agents', '/runs/R-2419')
    const field = (): HTMLInputElement | null => root.querySelector<HTMLInputElement>('input[name="step"]')
    await press(named(root, 'Step'))
    field()!.value = 'Tell Osk'
    field()!.dispatchEvent(new Event('input', { bubbles: true }))
    await go('/runs/R-2419/trace')
    await go('/runs/R-2419')
    expect(field()?.value).toBe('Tell Osk')
    await go('/runs/R-2420')
    expect(field()).toBeNull()
  })

  test('what it has not read stays in sight while it stands still, and can be taken back', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    const field = root.querySelector<HTMLTextAreaElement>('textarea[name="message"]')!
    field.value = 'Tell Oskar'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    await press(root.querySelector<HTMLElement>('.tell [data-action="steerRun"]'))
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="stopRun"]'))
    expect(text(root.querySelector('.told p'))).toBe('It reads this when it goes onTell Oskar')
    await press(named(root, 'Take back'))
    expect(root.querySelector('.told')).toBeNull()
  })

  test('stopped, it keeps what it changed; it goes on where it was', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="stopRun"]'))
    expect(head(root)).toContain('Stopped by you, 3 changed files are kept')
    // It can be told something before it goes on, but there is nothing to interrupt.
    expect(root.querySelector('.tell textarea')).toBeTruthy()
    expect(root.querySelector('.tell [aria-haspopup="menu"]')).toBeNull()
    // How far it was is what one wants to know before it goes on.
    expect(text(root.querySelector('.story'))).toContain('131 of 218')
    expect(text(root.querySelector('.plan [data-state="open"]'))).toContain('Stopped')
    // A second press on the same spot was meant for Stop.
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="continueRun"]'))
    expect(head(root)).toContain('Stopped by you')
    await new Promise((resolve) => setTimeout(resolve, 520))
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="continueRun"]'))
    expect(head(root)).toContain('131 of 218')
  })

  test('while live updates rest one acts on what is there now, and sees why it is refused', async () => {
    const { root, context } = await openSample('agents', '/runs/R-2419')
    await press(root.querySelector<HTMLElement>('[data-action="hold"]'))
    context.clock.set(context.clock.now() + 120_000)
    await settle(8)
    expect(head(root)).toContain('Running the checkout tests')
    // It was over with its tests long ago: there is nothing left to stop, and it stays with the review.
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="stopRun"]'))
    expect(head(root)).toContain('Tested, waits for a review')
    expect(head(root)).toContain('There is nothing to stop any more: it waits for you.')
    expect(text(root)).toContain('Live updates rest since 09:44')
  })

  test('what somebody writes stays when the run is over meanwhile, and says why it cannot be sent', async () => {
    const { root, context } = await openSample('agents', '/runs/R-2420')
    const field = (): HTMLTextAreaElement | null => root.querySelector<HTMLTextAreaElement>('textarea[name="message"]')
    field()!.value = 'Look at 88502 again'
    field()!.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    context.clock.set(context.clock.now() + 60_000)
    await settle(8)
    expect(head(root)).toContain('31 of 31 matched and released')
    expect(field()?.value).toBe('Look at 88502 again')
    await press(root.querySelector<HTMLElement>('.tell [data-action="steerRun"]'))
    expect(text(root.querySelector('.tell'))).toContain('This run is over and reads nothing more.')
  })

  test('without its changes there is nothing to go on with, and nothing offers it', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="stopRun"]'))
    // The focus goes to what takes the press back.
    expect((document.activeElement as HTMLElement).dataset['action']).toBe('continueRun')
    await new Promise((resolve) => setTimeout(resolve, 520))
    await press(all(document, '[role="menuitem"], button').find((each) => text(each) === 'Discard 3 changed files'))
    await press(document.querySelector<HTMLElement>('dialog[open] [data-action="discardChanges"]'))
    expect(head(root)).toContain('Stopped by you, the changes are gone')
    expect(root.querySelector('[data-action="continueRun"]')).toBeNull()
    expect(root.querySelector('.tell')).toBeNull()
    const loop = await openSample('agents', '/runs/R-2334')
    expect(loop.root.querySelector('[data-action="continueRun"]')).toBeNull()
  })

  test('what began by itself leads to the rule that says so; what no rule began says no more than it knows', async () => {
    const { root, go } = await openSample('agents', '/runs/R-2418')
    const started = (): HTMLElement => all(root, '.ui-page-header__fact').find((fact) => text(fact).startsWith('Started'))!
    expect(text(started())).toBe('Started09:00 by its rule')
    expect(started().querySelector('a')?.getAttribute('href')).toBe('/fleet?view=rules&rule=S-6')
    await go('/runs/R-2421')
    expect(text(started())).toBe('Started09:33 by an event')
    expect(started().querySelector('a')).toBeNull()
  })

  test('one that waits for a person leads to the decision', async () => {
    const { root, router } = await openSample('agents', '/runs/R-2418')
    expect(head(root)).toContain('Worked for4mWaits for you38m, due 10:00')
    await press(all(root, '.ui-page-header a').find((link) => text(link) === 'Decide now'))
    expect(router.currentRoute.value.fullPath).toBe('/?item=A-322')
  })

  test('a question from the chat leads to its conversation, and the way up leads back there', async () => {
    const { root, router } = await openSample('agents', '/runs/R-2423')
    await press(all(root, '.ui-page-header a').find((each) => text(each) === 'in the chat'))
    expect(router.currentRoute.value.fullPath).toBe('/chat/T-2')
  })

  test('trying again begins a new run and comes to it; the two know each other, and taking it back leads back', async () => {
    const { root, router } = await openSample('agents', '/runs/R-2417')
    await press(root.querySelector<HTMLElement>('[data-action="retryFrom"]'))
    expect(router.currentRoute.value.params['id']).toBe('R-2424')
    expect(head(root)).toContain('Started09:42 by Maren ToftRuns forunder a minute')
    expect(head(root)).toContain('Goes on fromR-2417')
    expect(text(root.querySelector('.plan .ui-checklist__count'))).toBe('1 of 3 done')
    await router.push('/runs/R-2417')
    await settle(8)
    expect(head(root)).toContain('Goes on inR-2424, working')
    expect(root.querySelector('[data-action="retryFrom"]')).toBeNull()
    await press(all(root, '[data-entry] a').find((each) => text(each) === 'R-2424'))
    expect(router.currentRoute.value.params['id']).toBe('R-2424')
    await press(all(document, 'button').filter((each) => text(each) === 'Undo').at(-1))
    expect(router.currentRoute.value.params['id']).toBe('R-2417')
    expect(head(root)).not.toContain('Goes on in')
  })

  test('a second try does not hide where it was solved', async () => {
    const { root, go } = await openSample('agents', '/runs/R-2334/trace?step=R-2334.3')
    await press(root.querySelector<HTMLElement>('[data-action="retryFrom"]'))
    await go('/runs/R-2334')
    expect(head(root)).toContain('Goes on inR-2337, done')
    expect(head(root)).toContain('Tried again inR-2424, working')
  })

  test('while the fleet rests it is paused, on its page, on the Desk and in its plan, and works again afterwards', async () => {
    const { root, go } = await openSample('agents', '/runs/R-2419')
    const { state, commit, now } = useStore()
    const set = (command: 'pauseFleet' | 'resumeFleet'): void => { const next = commands[command](state.value, {}, now()); if ('state' in next) commit(next.state) }
    const turning = (): number => all(root, '.plan [data-state="running"]').length
    expect([text(root.querySelector('.ui-page-header .state')), turning() > 0]).toEqual(['Working', true])
    set('pauseFleet')
    await settle(8)
    expect([text(root.querySelector('.ui-page-header .state')), turning(), head(root)]).toEqual(['Paused', 0, expect.stringContaining('Worked for24m')])
    expect(text(root.querySelector('.plan'))).toContain('Paused')
    expect(text(root.querySelector('main'))).not.toContain('Working')
    await go('/')
    expect(all(root, '.ui-item-list__name').map(text)[1]).toBe('Paused5')
    set('resumeFleet')
    await settle(8)
    expect(all(root, '.ui-item-list__name').map(text)[1]).toBe('Working5')
  })
  test('without a connection nothing turns: it says when it was seen last', async () => {
    const { root } = await openSample('agents', '/runs/R-2419', { show: 'offline' })
    expect(text(root.querySelector('[data-entry="R-2419.5"]'))).toContain('131 of 218, last seen 09:42')
    expect(all(root, 'main [data-busy], main .ui-icon[aria-busy="true"]')).toHaveLength(0)
  })

  test('an address without a run says so', async () => {
    const { root } = await openSample('agents', '/runs/R-1')
    expect(text(root.querySelector('main'))).toContain('There is no run R-1')
  })
})
