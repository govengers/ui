// Changelog mounted (D69): the address brings a change on the page from wherever it is folded away or
// filtered out, the buttons copy such addresses, and the notes say what is new to this person.
import { afterEach, expect, test } from 'bun:test'
import type { Component } from 'vue'
import { releases } from '../../demo/src/fake/changelog'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import Changelog from './Changelog.vue'

let view: Mounted | undefined
const seen: string[] = []
const scroll = HTMLElement.prototype.scrollIntoView
afterEach(() => {
  view?.unmount()
  view = undefined
  seen.splice(0)
  HTMLElement.prototype.scrollIntoView = scroll
})

async function open(props: Record<string, unknown> = {}): Promise<HTMLElement> {
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) { seen.push(this.id) }
  view = mount(Changelog as Component, () => ({ releases, version: '2.4.1', ...props }))
  await settle()
  return view.root
}
const texts = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map((each) => (each.textContent ?? '').replace(/\s+/g, ' ').trim())
const versions = (root: HTMLElement): string[] => texts(root, '.release__version')
async function search(root: HTMLElement, value: string): Promise<void> {
  const input = root.querySelector<HTMLInputElement>('input[name="changes"]')!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
}
const go = async (hash: string): Promise<void> => {
  await view!.router.push({ hash })
  await settle(2)
}

test('says what runs, and marks it', async () => {
  const root = await open()
  expect(texts(root, '.ui-page-header')[0]).toContain('You are on 2.4.1, released Nov 10, 2026.')
  expect(texts(root, '.release:has(.ui-badge) .release__version')).toEqual(['2.4.1'])
})

test('the three newest lines stand open; a press, a search and an address reach the others', async () => {
  const root = await open()
  expect(versions(root)).toEqual(['2.4.1', '2.4.0', '2.3.2', '2.3.0', '2.2.0'])
  await search(root, 'invoice')
  expect(versions(root)).toEqual(['2.1.0', '2.0.0'])
  expect(texts(root, 'mark')).toEqual(['invoice', 'Invoice'])
  expect(texts(root, '.changelog__count')).toEqual(['2 changes'])

  // Folded away and filtered out at once: the address clears both.
  await search(root, 'dark')
  await go('#v2-0-0-1')
  expect(root.querySelector<HTMLInputElement>('input[name="changes"]')!.value).toBe('')
  expect(versions(root)).toContain('2.0.0')
  expect(seen).toEqual(['v2-0-0-1'])
  expect(texts(root, '[data-target]')).toEqual(['Search across customers and orders with one key.'])
})

test('an address nobody knows changes nothing', async () => {
  const root = await open()
  await go('#v9-9-9')
  await go('#elsewhere')
  expect(seen).toEqual([])
  expect(root.querySelector('[data-target]')).toBeNull()
})

test('a search for nothing that is there names it and leads back', async () => {
  const root = await open()
  await search(root, 'zebra')
  expect(texts(root, '.changelog__nothing')[0]).toContain('zebra')
  // Vue drops an event of the millisecond its listener was attached in.
  await new Promise((resolve) => setTimeout(resolve, 2))
  root.querySelector<HTMLButtonElement>('.changelog__nothing button')!.click()
  await settle(1)
  expect(versions(root)).toHaveLength(5)
})

test('the button of a change copies its address on this page', async () => {
  const copied: string[] = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => void copied.push(text) } })
  const root = await open()
  root.querySelector<HTMLButtonElement>('[id="v2-4-0-2"] button')!.click()
  await settle(2)
  expect(new URL(copied[0]!).hash).toBe('#v2-4-0-2')
  Reflect.deleteProperty(navigator, 'clipboard')
})

test('a line under what is new to this person; none when all of it is, or nothing', async () => {
  const above = async (version: string | undefined): Promise<string | undefined> => {
    view?.unmount()
    const root = await open({ seen: version })
    return root.querySelector('.changelog__seen')?.previousElementSibling?.id
  }
  expect(await above('2.3')).toBe('v2-4-0')
  expect(await above('2.3.0')).toBe('v2-3-2')
  expect(await above('2.4.0')).toBe('v2-4-1')
  for (const none of ['2.4.1', '2.4', '1.9', undefined]) expect(await above(none)).toBeUndefined()
})

test('without notes it says so', async () => {
  const root = await open({ releases: [] })
  expect(texts(root, '.ui-empty-state')[0]).toContain('No release notes yet')
  expect(root.querySelector('input')).toBeNull()
})
