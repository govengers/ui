// What the tests of the views share: reading words off the page, and pressing like a person does.
import { expect, onTestFinished, spyOn } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'

export const open = (path = '/', options: Parameters<typeof openSample>[2] = {}): Promise<OpenSample<never, never>> => openSample('accounting', path, options)
export const words = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
export const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
export const button = (root: ParentNode, name: string): HTMLElement => all(root, 'button, a').find((each) => words(each) === name || each.getAttribute('aria-label') === name)!

/** For this test every element is as wide as this (a phone has 390): jsdom lays nothing out, and the page asks how much room it has. */
export function wide(px: number): void {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => px })
  onTestFinished(() => { delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth })
}

/** What a page hands the browser to save, in place of saving it. The test restores the mocks. */
export function downloads(): { names: string[]; texts: Blob[] } {
  const taken = { names: [] as string[], texts: [] as Blob[] }
  spyOn(URL, 'createObjectURL').mockImplementation((file) => { taken.texts.push(file as Blob); return 'blob:it' })
  spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { taken.names.push(this.download) })
  return taken
}

/** A press gives the focus, as in a browser. Vue drops an event of the millisecond its listener was attached in. */
export async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.focus()
  element!.click()
  await settle(8)
}
/** Answers whether the browser would go on with the key. */
export async function key(name: string, more: KeyboardEventInit = {}): Promise<boolean> {
  await new Promise((resolve) => setTimeout(resolve, 2))
  const goesOn = (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true, ...more }))
  await settle(8)
  return goesOn
}
export async function type(field: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(8)
}
