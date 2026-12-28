// One run as a person follows it: what it did in order, a word to it, stopping and going on.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'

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
/** One of the two takes the other's place once that one has faded. */
async function until(there: () => boolean): Promise<void> {
  for (let tries = 0; !there() && tries < 100; tries += 1) await new Promise((resolve) => setTimeout(resolve, 10))
  expect(there()).toBe(true)
}
const head = (root: ParentNode): string => text(root.querySelector('.ui-page-header'))

describe('a run', () => {
  test('says what it is doing, for whom, for how much, and how far its plan is', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    expect(text(root.querySelector('h1'))).toBe('Update the payment library to 8.3')
    for (const part of ['Working', 'Running the checkout tests', '131 of 218', 'Site mechanic, version 22', '09:18 by Jonas Eide', '24 min', '€1.93, no limit set']) expect(head(root)).toContain(part)
    expect(text(root.querySelector('.plan summary'))).toContain('4 of 8')
    expect(root.querySelector('a[aria-current="page"], a[data-current]')?.textContent).toContain('Desk')
  })

  test('a word to it stands there until it is read, and can be taken back', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    const field = root.querySelector<HTMLTextAreaElement>('textarea[name="message"]')!
    await press(named(root, 'Tell it after this step'))
    expect(text(root.querySelector('.tell'))).toContain('Write something first.')
    field.value = 'Leave the vouchers for tomorrow'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    await press(named(root, 'Tell it after this step'))
    await until(() => text(root.querySelector('.told')).includes('Leave the vouchers for tomorrow'))
    await press(named(root, 'Take back'))
    await until(() => root.querySelector('.told') === null && root.querySelector('textarea[name="message"]') !== null)
  })

  test('stopped, it keeps what it changed; it goes on where it was', async () => {
    const { root } = await openSample('agents', '/runs/R-2419')
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="stopRun"]'))
    expect(head(root)).toContain('Stopped by you, 3 changed files are kept')
    expect(root.querySelector('.tell')).toBeNull()
    await press(root.querySelector<HTMLElement>('.ui-page-header [data-action="continueRun"]'))
    expect(head(root)).toContain('131 of 218')
  })

  test('one that waits for a person leads to the decision', async () => {
    const { root, router } = await openSample('agents', '/runs/R-2418')
    await press(root.querySelector<HTMLElement>('.waiting a'))
    expect(router.currentRoute.value.fullPath).toBe('/?item=A-322')
  })

  test('an address without a run says so', async () => {
    const { root } = await openSample('agents', '/runs/R-1')
    expect(text(root.querySelector('main'))).toContain('There is no run R-1')
  })
})
