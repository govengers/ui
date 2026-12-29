// Changelog mounted (D69): the address brings a change on the page from wherever it is folded away or
// filtered out, the buttons copy such addresses, and the notes say what is new to this person.
import { afterEach, expect, test } from 'bun:test'
import { h, reactive, ref, type Component } from 'vue'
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
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) { seen.push(this.id || this.className) }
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

const addressNow = (): string => view!.router.currentRoute.value.fullPath

test('says what runs', async () => {
  const root = await open()
  expect(texts(root, '.ui-page-header')[0]).toContain('You are on 2.4.1, released Nov 10, 2026.')
})

test('the three newest lines stand open; a press, a search and an address reach the others', async () => {
  const root = await open()
  expect(versions(root)).toEqual(['2.4.1', '2.4.0', '2.3.2', '2.3.0', '2.2.0'])
  await search(root, 'invoice')
  expect(versions(root)).toEqual(['2.1.0', '2.0.0'])
  expect(texts(root, 'mark')).toEqual(['invoice', 'invoice', 'Invoice'])
  expect(texts(root, '.changelog__count')).toEqual(['2 changes'])

  // Folded away and filtered out at once: the address clears both.
  await search(root, 'dark')
  await go('#v2-0-0-1')
  await settle(2)
  expect(addressNow()).toBe('/#v2-0-0-1')
  expect(root.querySelector<HTMLInputElement>('input[name="changes"]')!.value).toBe('')
  expect(versions(root)).toContain('2.0.0')
  expect(seen).toEqual(['v2-0-0-1'])
  expect(texts(root, '[data-target]')).toEqual(['Search across customers and orders with one key.'])
})

test('an address nobody knows changes nothing, and a version nobody knows leads to the line that says so', async () => {
  const root = await open()
  await go('#elsewhere')
  expect(seen).toEqual([])
  await go('#v9-9-9')
  expect(seen).toEqual(['changelog__unknown'])
  expect(root.querySelector('[data-target]')).toBeNull()
})

test('a search for nothing that is there names it and leads back', async () => {
  const root = await open()
  await search(root, 'zebra')
  expect(texts(root, '.changelog__nothing')[0]).toContain('zebra')
  // Vue drops an event of the millisecond its listener was attached in.
  await new Promise((resolve) => setTimeout(resolve, 2))
  root.querySelector<HTMLButtonElement>('.changelog__nothing button')!.click()
  await settle(2)
  expect(versions(root)).toHaveLength(5)
  // The button went with the empty state: the next search is typed at once.
  expect(document.activeElement).toBe(root.querySelector('input[name="changes"]'))
})

test('search and audience stand in the address, and come back with it', async () => {
  const root = await open()
  await search(root, 'number')
  await settle(2)
  expect(addressNow()).toBe('/?search=number')
  const some = versions(root)
  expect(some.length).toBeLessThan(5)

  // Following a link and coming back; an audience the notes do not name is none.
  await view!.router.push('/')
  await settle(2)
  expect(versions(root)).toHaveLength(5)
  await view!.router.push('/?search=number&audience=Nobody')
  await settle(2)
  expect(root.querySelector<HTMLInputElement>('input[name="changes"]')!.value).toBe('number')
  expect(versions(root)).toEqual(some)
})

test('a link to a version this build does not know yet says so, and leads there once the new build is here', async () => {
  const given = reactive({ version: '2.3.2' })
  const root = await open(given)
  expect(root.querySelector('.ui-banner')).toBeNull()
  await go('#v2-4-1')
  expect(root.querySelector('.ui-banner')!.textContent).toContain('leads to 2.4.1, and there are no notes for that here yet')
  given.version = '2.4.1'
  await settle(3)
  expect([root.querySelector('.ui-banner'), document.activeElement?.id]).toEqual([null, 'v2-4-1-title'])
})

test('a version that was never written about says so, and of a change that is not there its release is shown', async () => {
  const root = await open()
  await go('#v2-3-1')
  expect(root.querySelector('.ui-banner')!.textContent).toContain('leads to 2.3.1, and there are no notes for that.')
  // Not to the line it would belong to: the sentence would be out of sight.
  expect(seen).toEqual(['changelog__unknown'])
  await go('#v2-3-2-99')
  expect([root.querySelector('.ui-banner'), document.activeElement?.id]).toEqual([null, 'v2-3-2-title'])
})

test('the way back out of nothing says all that it clears', async () => {
  const root = await open()
  await search(root, 'zebra')
  await view!.router.push(`/?search=zebra&audience=Administrators`)
  await settle(2)
  expect(texts(root, '.changelog__nothing button')).toEqual(['Clear search and filters'])
})

test('what was searched for after a link was followed is there after a reload', async () => {
  const there = ref(false)
  view = mount({ render: () => (there.value ? h(Changelog, { releases, version: '2.4.1' }) : null) })
  const { root, router } = view
  await router.push('/?search=zebra#v2-4-1')
  there.value = true
  await settle()
  expect(root.querySelector<HTMLInputElement>('input[name="changes"]')!.value).toBe('zebra')
  expect(root.querySelector('.changelog__count')!.textContent).toBe('No changes')
})

test('the older ones stay open for the way back, and the keyboard goes on where they begin', async () => {
  const root = await open()
  root.querySelector<HTMLButtonElement>('.changelog__older')!.click()
  await settle(2)
  expect(addressNow()).toBe('/?older=open')
  expect(versions(root)).toContain('2.0.0')
  expect(document.activeElement?.id).toBe('v2-1-title')
})

test('the list leads to a version and says which one the address names, no other', async () => {
  const root = await open()
  const links = (): HTMLAnchorElement[] => [...root.querySelectorAll<HTMLAnchorElement>('.changelog__versions a')]
  expect(links().filter((link) => link.hasAttribute('aria-current'))).toEqual([])
  links().at(-1)!.click()
  await settle(2)
  expect(seen).toEqual([links().at(-1)!.hash.slice(1)])
  expect(links().filter((link) => link.getAttribute('aria-current') === 'location')).toEqual([links().at(-1)!])
  // Tab goes on there, not behind the list.
  expect(document.activeElement?.id).toBe(`${seen[0]}-title`)
  await go('#v2-4-0-2')
  expect(links().filter((link) => link.hasAttribute('aria-current'))).toEqual([links()[0]!])
  expect(document.activeElement?.id).toBe('v2-4-0-2')

  // With a search it holds what was found, and keeps the search.
  await search(root, 'invoice')
  expect(links().map((link) => new URL(link.href).search)).toEqual(['?search=invoice', '?search=invoice'])
})

test('the list marks what is on the screen', async () => {
  const observed: Element[] = []
  let see: (entries: Partial<IntersectionObserverEntry>[]) => void = () => undefined
  ;(globalThis as Record<string, unknown>)['IntersectionObserver'] = class {
    private readonly callback: typeof see
    constructor(callback: typeof see) {
      this.callback = callback
    }
    observe(line: Element): void { if (line.matches('.changelog__line')) { observed.push(line); see = this.callback } }
    disconnect(): void { if (see === this.callback) observed.splice(0) }
  }
  const root = await open()
  expect(observed.map(({ id }) => id)).toEqual(['v2-4', 'v2-3', 'v2-2'])
  const marked = (): string[] => texts(root, '.changelog__versions a[data-in-sight] span')
  see([{ target: observed[0]!, isIntersecting: true }, { target: observed[1]!, isIntersecting: true }, { target: observed[2]!, isIntersecting: false }])
  await settle(1)
  expect(marked()).toEqual(['2.4', '2.3'])
  see([{ target: observed[0]!, isIntersecting: false }])
  await settle(1)
  expect(marked()).toEqual(['2.3'])
  delete (globalThis as Record<string, unknown>)['IntersectionObserver']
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
