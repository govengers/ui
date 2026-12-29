// What the tests of the views share: reading words off the page, and pressing and typing like a person does.
import { expect } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { unread } from '../../../../ui/steady'
import { openSample, type OpenSample } from '../testing'
import type { Tables } from './data/model'
import type { Shown } from './world/calls'

export type Open = OpenSample<Tables, Shown>
type Options = Parameters<typeof openSample>[2]
export const open = (path = '/', options: Options = {}): Promise<Open> => openSample<Tables, Shown>('erp', path, options)
/** The same for the tests of one view: `const open = opens('/sales')`. */
export const opens = (home: string) => (path = home, options: Options = {}): Promise<Open> => open(path, options)

export const plain = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim()
export const read = (element: Element | null | undefined): string => plain(element?.textContent)
export const text = (root: ParentNode, selector: string): string => read(root.querySelector(selector))
export const texts = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map(read)
/** The sentence under the title of the page. */
export const line = (root: ParentNode): string => text(root, '.ui-page-header__subtitle')
export const button = (name: string, root: ParentNode = document): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a, [role="menuitem"]')].find((each) => read(each) === name)!
/** The number behind an area in the navigation, 0 without one. */
export const waits = (root: ParentNode, area: string): number => Number([...root.querySelectorAll('.ui-app-shell__nav a')].map(read).find((each) => each.startsWith(area))?.slice(area.length) || 0)

/** Vue drops an event of the millisecond its listener was attached in. */
export async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(12)
}
/** Into a field, as typing and leaving it does. */
export async function enter(input: HTMLInputElement, value: string): Promise<void> {
  input.focus()
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(4)
}
export async function key(name: string, options: KeyboardEventInit = {}): Promise<void> {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true, ...options }))
  await settle(8)
}
/** As long as somebody takes to read what stands there now: until then a press counts as the second half of the one before. */
export const readIt = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, unread + 20))
export const undo = (): Promise<void> => key('z', { code: 'KeyZ', ctrlKey: true })
export const redo = (): Promise<void> => key('z', { code: 'KeyZ', ctrlKey: true, shiftKey: true })
