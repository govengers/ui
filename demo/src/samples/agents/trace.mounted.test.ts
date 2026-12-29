// Where the time and money of a run went, as a person looks for it: the sentence on top, the step that
// was repeated, what one of them said, and the limit against it.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'
import type { Showing } from '../sample'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const named = (root: ParentNode, name: string): HTMLElement | undefined => all(root, 'button').find((each) => text(each) === name)
async function press(element: Element | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  ;(element as HTMLElement).click()
  await settle(8)
}
async function key(name: string): Promise<void> {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, composed: true, cancelable: true }))
  await settle(8)
}
const open = (path: string, show: Showing = 'normal') => openSample('agents', path, { show })
const side = (root: ParentNode): HTMLElement | null => root.querySelector('[data-pane="side"]')
const lanes = (root: ParentNode): (string | undefined)[] => all(root, '[data-lane-row]').map((row) => row.dataset['laneRow'])

const narrow = globalThis.matchMedia
beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
afterAll(() => { globalThis.matchMedia = narrow })

describe('the trace of a run', () => {
  test('says what stands out, and has one row for each kind of step', async () => {
    const { root } = await open('/runs/R-2334/trace')
    expect(text(root.querySelector('.finding strong'))).toBe('It ran the checkout tests 38 times. That is €27.36 of €31.40.')
    expect(lanes(root)).toEqual(['R-2334.1', 'kind:R-2334.2', 'kind:R-2334.5', 'R-2334.51'])
    expect(text(root.querySelector('[data-lane-row="kind:R-2334.2"]'))).toContain('×38')
    // What the run itself found out in the end is the reason, and stands with it.
    expect(text(root.querySelector('.finding'))).toContain('"The wait time is not the cause.')
    // Next to it no second loud button: what this side is about is the limit.
    expect(all(root, '.ui-button[data-variant="primary"]').filter((each) => each.closest('dialog') === null).map(text)).toEqual(['Limit repeated steps'])
  })

  test('what failed comes before what took long, with what came back; a run that somebody took up again leads there', async () => {
    const { root, go } = await open('/runs/R-2417/trace')
    expect(text(root.querySelector('.finding strong'))).toBe('It failed at 08:45, reading the scan of TN 4471 again.')
    expect(text(root.querySelector('.finding'))).toContain('The lower third is missing in the file itself')
    await go('/runs/R-2334')
    expect(text(root.querySelector('.ui-page-header'))).toContain('Checkout test fails at random')
    const link = all(root, '.ui-page-header__fact').find((fact) => text(fact).startsWith('Goes on in'))!.querySelector('a')!
    // The head has just changed: a press meant for what stood there before does nothing.
    await new Promise((resolve) => setTimeout(resolve, 520))
    await press(link)
    expect(text(root.querySelector('h1'))).toBe('Checkout test waits for the voucher field')
  })

  test('what was searched is still there after a look at the other side', async () => {
    const { root, router } = await open('/runs/R-2334/trace?q=1500&order=longest')
    await key('t')
    expect(router.currentRoute.value.name).toBe('runs.detail')
    await key('t')
    expect(router.currentRoute.value.fullPath).toBe('/runs/R-2334/trace?q=1500&order=longest')
    expect(text(root.querySelector('.found'))).toBe('1 step')
  })

  test('on a phone the search is a button until somebody asks for it, and then only what it finds is there', async () => {
    const before = globalThis.matchMedia
    globalThis.matchMedia = narrow
    const { root, router } = await open('/runs/R-2334/trace')
    expect(root.querySelector('input[name="q"]')).toBeNull()
    await press(root.querySelector('button[aria-label="Find a step"]'))
    expect((document.activeElement as HTMLInputElement).name).toBe('q')
    await router.push('/runs/R-2334/trace?q=1500')
    await settle(8)
    expect(text(root.querySelector('.steps'))).toContain('Changed the wait time')
    expect(text(root.querySelector('.steps'))).not.toContain('Wrote a note')
    // What was found stands open, and can be closed.
    const group = (): HTMLElement => root.querySelector<HTMLElement>('.steps [aria-expanded]')!
    expect(group().getAttribute('aria-expanded')).toBe('true')
    await press(group().matches('button') ? group() : group().querySelector('.ui-lanes__fold'))
    expect(group().getAttribute('aria-expanded')).toBe('false')
    globalThis.matchMedia = before
  })

  test('Back on a phone leads from a step to the steps, not out of the run', async () => {
    const before = globalThis.matchMedia
    globalThis.matchMedia = narrow
    const { root, router } = await open('/runs/R-2334/trace')
    await press(all(root, '.steps button').find((each) => text(each) === 'Looked at the failing test'))
    expect(router.currentRoute.value.query['step']).toBe('R-2334.1')
    router.back()
    await new Promise((resolve) => setTimeout(resolve, 20))
    await settle(8)
    expect([router.currentRoute.value.path, router.currentRoute.value.query['step']]).toEqual(['/runs/R-2334/trace', undefined])
    globalThis.matchMedia = before
  })

  test('the limit says what it would have changed, counts at once and can be taken back', async () => {
    const { root } = await open('/runs/R-2334/trace')
    await press(named(root, 'Limit repeated steps'))
    const dialog = document.querySelector('dialog[open]')!
    expect(all(dialog, 'form > p').map(text)).toEqual(['This month it would have stopped R-2334 at €10.57 instead of €31.40.', 'It counts at once, for what is at work now too: R-2419.'])
    await press(dialog.querySelector('[data-action="setLimit"]'))
    expect(text(root.querySelector('.finding'))).toContain('From now on it stops when it does the same step more than 12 times.')
    await press(all(document, '.ui-toast button').find((each) => text(each) === 'Undo'))
    expect(named(root, 'Limit repeated steps')).toBeTruthy()
  })

  test('a kind opens its numbers and each of its steps; J and K go on, N to the next one that failed, Escape closes', async () => {
    const { root, router } = await open('/runs/R-2334/trace?all=R-2334.2')
    expect(text(side(root))).toContain('€27.36, 87.1% of the run')
    await router.push('/runs/R-2334/trace?step=R-2334.19')
    await settle(8)
    // The keys go through all of them, so the head counts all of them too.
    expect(text(side(root)?.querySelector('.ui-pane-head'))).toContain('Step 19 of 51, 14 of 38 alike')
    expect(text(side(root))).toContain('1 of 54 failed: "pays with a voucher"')
    await key('j')
    expect(router.currentRoute.value.query['step']).toBe('R-2334.20')
    await key('n')
    expect(router.currentRoute.value.query['step']).toBe('R-2334.21')
    await key('Escape')
    expect(router.currentRoute.value.query['step']).toBeUndefined()
    expect(router.currentRoute.value.name).toBe('runs.trace')
  })

  test('the first and the last step are an end, and say so', async () => {
    const { root, router } = await open('/runs/R-2334/trace?step=R-2334.1')
    const ends = (): (string | null)[] => all(side(root)!, '.ui-pane-head button').slice(0, 2).map((each) => each.getAttribute('aria-disabled') ?? String((each as HTMLButtonElement).disabled))
    expect(ends()).toEqual(['true', 'false'])
    await router.push('/runs/R-2334/trace?step=R-2334.51')
    await settle(8)
    expect(ends()).toEqual(['false', 'true'])
  })

  test('the search looks through every line that came back, says when there is nothing, and goes along', async () => {
    const { root, go, router } = await open('/runs/R-2419/trace?q=RefundTooHigh')
    const field = root.querySelector<HTMLInputElement>('input[name="q"]')!
    expect(field.value).toBe('RefundTooHigh')
    await go('/runs/R-2334/trace?q=nothing%20within%20the%20wait%20time')
    expect(text(root.querySelector('.found'))).toBe('32 steps')
    await go('/runs/R-2334/trace?q=zeppelin')
    expect(root.querySelector('.steps')).toBeNull()
    expect(text(root.querySelector('.ui-empty-state'))).toContain('zeppelin')
    await press(named(root, 'Clear the search'))
    expect(lanes(root)).toHaveLength(4)
    await go('/runs/R-2334/trace?q=1500&order=longest&step=R-2334.24')
    await press(all(side(root)!, 'a').find((each) => text(each) === 'Show in the activity'))
    expect(router.currentRoute.value.query).toEqual({ q: '1500', order: 'longest', step: 'R-2334.24' })
  })

  test('while somebody searches the keys, the arrows and the count of what failed go through what was found', async () => {
    const { root, router, go } = await open('/runs/R-2334/trace?q=passed.')
    expect(text(root.querySelector('.found'))).toBe('6 steps')
    expect(named(root, '32 failed')).toBeUndefined()
    await key('j')
    expect(router.currentRoute.value.query['step']).toBe('R-2334.6')
    expect(all(side(root)!, '.ui-pane-head button')[0]!.getAttribute('aria-disabled')).toBe('true')
    await key('j')
    expect(router.currentRoute.value.query['step']).toBe('R-2334.12')
    // From one that was not found to the next that was.
    await go('/runs/R-2334/trace?q=passed.&step=R-2334.8')
    await key('k')
    expect(router.currentRoute.value.query['step']).toBe('R-2334.6')
  })

  test('only a step that failed is tried again', async () => {
    const { root, go } = await open('/runs/R-2334/trace?step=R-2334.2')
    expect(side(root)!.querySelector('[data-action="retryFrom"]')).toBeTruthy()
    for (const step of ['R-2334.6', 'R-2334.51']) {
      await go(`/runs/R-2334/trace?step=${step}`)
      expect(side(root)!.querySelector('[data-action="retryFrom"]')).toBeNull()
    }
  })

  test('the step that runs is named by what it is doing; stopped, nothing runs any more', async () => {
    const { root } = await open('/runs/R-2419/trace')
    const last = (): HTMLElement => all(root, '[data-lane-item]').at(-1)!
    expect([last().dataset['state'], last().getAttribute('aria-label')]).toEqual(['running', expect.stringContaining('Running the checkout tests')])
    await press(root.querySelector('[data-action="stopRun"]'))
    expect([last().dataset['state'], last().getAttribute('aria-label')]).toEqual(['skipped', expect.stringContaining('Stopped at 131 of 218')])
  })

  test('a run is kept as a test case once; then its step leads to the case', async () => {
    const { root, router } = await open('/runs/R-2418/trace?step=R-2418.5')
    await press(named(side(root)!, 'Keep as a test case'))
    const dialog = document.querySelector('dialog[open]')!
    const right = dialog.querySelector<HTMLInputElement>('input[name="right"]')!
    right.value = '705.40'
    right.dispatchEvent(new Event('input', { bubbles: true }))
    right.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(4)
    await press(dialog.querySelector('[data-action="keepAsCase"]'))
    expect(named(side(root)!, 'Keep as a test case')).toBeUndefined()
    await press(all(side(root)!, 'a').find((each) => text(each) === 'Kept as case 41'))
    expect(router.currentRoute.value.fullPath).toMatch(/^\/tests\/[^?]+\?case=41$/)
    // And the case back to the run.
    await press(all(root, 'article.case a').find((each) => text(each) === 'R-2418'))
    expect(router.currentRoute.value.fullPath).toBe('/runs/R-2418')
  })

  test('the same step stands open on the other side', async () => {
    const { root, router } = await open('/runs/R-2418/trace?step=R-2418.5')
    await key('t')
    expect(router.currentRoute.value.fullPath).toBe('/runs/R-2418?step=R-2418.5')
    expect(root.querySelector('[data-entry="R-2418.5"] details')?.hasAttribute('open')).toBe(true)
  })

  test('longest and dearest put that on top, and a search leaves only what it finds bright', async () => {
    const { root, router, go } = await open('/runs/R-2418/trace')
    await press(all(root, 'input[name="order"]').find((radio) => (radio as HTMLInputElement).value === 'longest'))
    expect(router.currentRoute.value.query['order']).toBe('longest')
    expect(lanes(root)[0]).toBe('R-2418.6')
    await go('/runs/R-2418/trace?q=58213')
    expect(text(root.querySelector('.found'))).toBe('8 steps')
  })

  test('a handful of steps is read, not searched: no field before the first of them', async () => {
    const { root, go } = await open('/runs/R-2418/trace')
    expect(root.querySelector('input[name="q"]')).toBeNull()
    await go('/runs/R-2334/trace')
    expect(root.querySelector('input[name="q"]')).not.toBeNull()
  })

  test('a run of which only the sums are kept says so; one that is read, and one that is not there', async () => {
    const { root, go } = await open('/runs/R-2300/trace?step=R-2300.2')
    expect(text(side(root))).toContain('What it was asked and what came back is not kept of this run')
    expect(side(root)?.querySelector('[data-action="retryFrom"]')).toBeNull()
    await go('/runs/R-1/trace')
    expect(text(root.querySelector('main'))).toContain('There is no run R-1')
    const loading = await open('/runs/R-2334/trace', 'loading')
    expect(all(loading.root, '[data-lane-item]')).toHaveLength(0)
    expect(loading.root.querySelector('.finding .ui-skeleton')).not.toBeNull()
  })
})
