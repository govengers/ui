// What a test of a view does with its hands: presses, types and reads what stands there.
import { afterAll, beforeAll, expect, onTestFinished } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample } from '../../testing'
import { latency } from '../server'

/** Loftbell at an address. */
export const open = (path: string, options: Parameters<typeof openSample>[2] = {}): ReturnType<typeof openSample> => openSample('chat', path, options)
/** Answers come at once, in the whole file. */
export function withoutWaiting(): void {
  const usual = { ...latency }
  beforeAll(() => void Object.assign(latency, { normal: 0, slow: 0 }))
  afterAll(() => void Object.assign(latency, usual))
}

/** As narrow as a phone for this test: every query that asks for at most so wide is met. */
export function onAPhone(): void {
  const usual = globalThis.matchMedia
  onTestFinished(() => { globalThis.matchMedia = usual })
  globalThis.matchMedia = ((media: string) => ({ media, matches: media.includes('max-width'), onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof matchMedia
}

export const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
/** The last button or link with these words or this name: what lies on top comes last. */
export const labelled = (root: ParentNode, label: string): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a')].filter((each) => said(each) === label || each.getAttribute('aria-label') === label).at(-1)!

/** The server has said something, and it is on the screen. */
export async function answered(): Promise<void> {
  await settle(8)
  await new Promise((resolve) => setTimeout(resolve, 4))
  await settle(12)
}
export async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  element!.click()
  await answered()
}
export async function type(field: HTMLInputElement, text: string): Promise<void> {
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await answered()
}
export async function key(name: string, on: Element): Promise<void> {
  on.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name === ' ' ? 'Space' : name, bubbles: true, cancelable: true }))
  await answered()
}
