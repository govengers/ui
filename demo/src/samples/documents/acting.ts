// What a person does with a view, in a mounted test: press, type, send. Text is read as one reads it.
import { expect } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Tables } from './model/types'
import type { Shown } from './world'

export type Open = OpenSample<Tables, Shown>
export const openView = (path: string, options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('documents', path, options)
export const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
export const all = (selector: string, root: ParentNode = document): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
/** By what it says, or by its name. */
export const button = (name: string, root: ParentNode = document): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a')].find((each) => text(each) === name || each.getAttribute('aria-label') === name)!
/** Vue drops an event of the millisecond its listener was attached in. */
export async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element === null || element === undefined).toBe(false)
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}
export async function key(name: string, more: KeyboardEventInit = {}): Promise<void> {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))
  await settle(8)
}
export async function write(name: string, value: string, root: ParentNode = document): Promise<void> {
  const control = root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
  control.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(2)
}
export async function submit(form: string): Promise<void> {
  document.querySelector(form)!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(8)
}
/** jsdom lays nothing out: every box is this wide, so that a record stands beside its list as on a desk. Gives it back. */
export function wide(width = 1100): () => void {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
  return () => { Object.defineProperty(Element.prototype, 'clientWidth', own) }
}
/** And every element and every run of words is as large as a page: only what has a size can carry a mark. Gives it back. */
export function sized(): () => void {
  const page = { left: 0, top: 0, right: 800, bottom: 1000, width: 800, height: 1000, x: 0, y: 0, toJSON: () => null }
  const [element, range] = [Element.prototype.getBoundingClientRect, Range.prototype.getBoundingClientRect]
  Element.prototype.getBoundingClientRect = Range.prototype.getBoundingClientRect = () => page
  return () => { Element.prototype.getBoundingClientRect = element; Range.prototype.getBoundingClientRect = range }
}
/** The marks that stand out on the pages, by the id of their block. */
export const marked = (root: ParentNode, how = ':not([data-quiet])'): (string | undefined)[] => [...root.querySelectorAll<HTMLElement>(`[data-mark-box]${how}`)].map(({ dataset }) => dataset['markBox'])
/** The words of the toast on top. */
export const said = (): string => text(document.querySelector('.ui-toast'))
