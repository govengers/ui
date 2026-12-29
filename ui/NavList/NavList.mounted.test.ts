// NavList mounted: what folding hides and what it must not, that it is remembered, the arrow keys,
// the mark that travels from the old entry to the new, and a group where only an icon has room.
// How it looks on its way is a browser check.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import type { NavEntry, NavGroup } from './nav'
import NavList from './NavList.vue'

const entries: NavEntry[] = [
  { label: 'Catch up', icon: 'inbox', to: '/', count: 4, countLabel: '4 conversations' },
  { label: 'Files', icon: 'folder', to: '/files' },
  { label: 'Channels', items: [
    { label: 'workshop', to: '/c/workshop', count: 3 },
    { label: 'general', to: '/c/general', unread: true },
    { label: 'lunch', to: '/c/lunch', count: 2, mark: { icon: 'bell-off', label: 'Muted' } },
  ] },
]
usePopovers()
let view: Mounted | undefined
let router: Router
const rect = Element.prototype.getBoundingClientRect
afterEach(() => { view?.unmount(); view = undefined; Element.prototype.getBoundingClientRect = rect })

async function list(path = '/files', props: Record<string, unknown> = {}): Promise<HTMLElement> {
  const Host = defineComponent({ setup() { router = useRouter(); return () => h(NavList as Component, { entries, ...props }) } })
  view = mount(Host)
  await router.push(path)
  await settle()
  return view.root
}
const head = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('.ui-nav-list__head')!
const away = (root: HTMLElement) => [...root.querySelectorAll('[data-away] .ui-nav-entry__label')].map(label => label.textContent)
const entry = (root: HTMLElement, text: string) => [...root.querySelectorAll<HTMLElement>('.ui-nav-entry')].find(each => each.textContent!.includes(text))!

test('folding hides the read ones, keeps what is unread and says what waits in the hidden', async () => {
  const root = await list()
  expect(head(root).getAttribute('aria-expanded')).toBe('true')
  expect(away(root)).toEqual([])
  head(root).click()
  await settle()
  expect(head(root).getAttribute('aria-expanded')).toBe('false')
  expect(away(root)).toEqual(['workshop', 'lunch'])
  expect([...root.querySelector('.ui-nav-list__waiting')!.children].map(each => each.textContent)).toEqual(['+5', '5 waiting in the folded entries'])
})

test('one that failed stays in sight in a folded group, read or not', async () => {
  const jobs = { label: 'Jobs', folded: true, items: [
    { label: 'labels', to: '/j/labels', unread: false, mark: { icon: 'circle-exclamation-point', label: 'Failed', tone: 'danger' } },
    { label: 'count', to: '/j/count', unread: false, mark: { icon: 'clock', label: 'Still working' } },
  ] } satisfies NavEntry
  expect(away(await list('/files', { entries: [jobs] }))).toEqual(['count'])
})

test('entries made anew keep the chosen one: it is told by its key, not by its object', async () => {
  const root = await list('/', { entries: [{ label: 'Rope', id: 'a', to: '/x' }, { label: 'Rope', id: 'b', to: '/y' }], current: { label: 'Rope', id: 'b', to: '/y' } })
  expect([...root.querySelectorAll('a')].map(link => link.getAttribute('aria-current'))).toEqual([null, 'page'])
})

test('what an entry stands for is said on it, and its panel has the slots and attributes of the list', async () => {
  const group = { label: 'Channels', items: [
    { label: 'general', to: '/c/general', unread: true, count: 2 },
    { label: 'gate', to: '/c/gate', count: 1, mark: { icon: 'triangle-exclamation-point', label: 'One is late', tone: 'warning' } },
  ] } satisfies NavEntry
  const Host = defineComponent({ setup: () => () => h(NavList as Component, { entries: [group], shape: 'rail', rowAttrs: () => ({ 'data-drag-item': '' }) }, { lead: ({ item }: { item: { label: string } }) => h('i', item.label[0]) }) })
  view = mount(Host)
  await settle()
  const [head, ...inside] = [...view.root.querySelectorAll<HTMLElement>('.ui-nav-entry')]
  expect([head!.querySelector('.ui-nav-entry__count')?.textContent, [...head!.querySelectorAll('.ui-visually-hidden')].map(each => each.textContent)]).toEqual(['3', ['Unread', 'One is late']])
  expect(inside.map(each => [each.querySelector('i')?.textContent, each.hasAttribute('data-drag-item')])).toEqual([['g', true], ['g', true]])
})

test('an entry that is read elsewhere folds away under the keyboard: it goes on at the next one, else at the one before', async () => {
  const now = reactive({ unread: true })
  const Host = defineComponent({ setup: () => () => h(NavList as Component, { entries: [
    { label: 'Last week', folded: true, items: [{ label: 'Shifts', to: '/s' }, { label: 'Oil', to: '/o', unread: now.unread }] },
  ] }) })
  view = mount(Host)
  await settle()
  entry(view.root, 'Oil').focus()
  now.unread = false
  await settle()
  expect(document.activeElement === head(view.root)).toBe(true)
})

test('a group keeps the Button of its heading where it has none: in the panel, and under the entries', async () => {
  const groups: NavEntry[] = [{ label: 'Projects', items: [{ label: 'New hall', to: '/p/hall' }] }, { label: 'Stock', items: [{ label: 'Items', icon: 'package', to: '/items' }] }]
  const Host = defineComponent({ setup: () => () => h(NavList as Component, { entries: groups, shape: 'rail' }, { groupEnd: ({ group }: { group: NavGroup }) => h('button', { class: 'add' }, group.label) }) })
  view = mount(Host)
  await settle()
  expect([...view.root.querySelectorAll('.add')].map(each => [each.textContent, !!each.closest('[role="dialog"]')])).toEqual([['Projects', true], ['Stock', false]])
})

test('the page one is on stays in sight in a folded group', async () => {
  const root = await list('/c/workshop')
  head(root).click()
  await settle()
  expect(away(root)).toEqual(['lunch'])
  await router.push('/files')
  await settle()
  expect(away(root)).toEqual(['workshop', 'lunch'])
})

test('what is folded is remembered under the key, and starts folded when the group says so', async () => {
  head(await list('/files', { remember: 'chat.groups' })).click()
  await settle()
  view!.unmount()
  expect(JSON.parse(localStorage.getItem('chat.groups')!)).toEqual({ Channels: true })
  expect(head(await list('/files', { remember: 'chat.groups' })).getAttribute('aria-expanded')).toBe('false')
  view!.unmount()
  localStorage.setItem('chat.groups', 'not json')
  expect(head(await list('/files', { remember: 'chat.groups' })).getAttribute('aria-expanded')).toBe('true')
  view!.unmount()
  expect(head(await list('/files', { entries: [{ ...entries[2], folded: true }] })).getAttribute('aria-expanded')).toBe('false')
})

test('with an `id` a group stays folded when its label changes with the language', async () => {
  const group = (label: string): NavEntry[] => [{ id: 'channels', label, items: [{ label: 'general', to: '/c/general' }] }]
  head(await list('/files', { remember: 'chat.groups', entries: group('Channels') })).click()
  await settle()
  view!.unmount()
  expect(head(await list('/files', { remember: 'chat.groups', entries: group('Kanäle') })).getAttribute('aria-expanded')).toBe('false')
})

test('arrow keys walk over headings and entries, not over folded ones, and stop at the ends', async () => {
  const root = await list()
  head(root).click()
  await settle()
  entry(root, 'Files').focus()
  expect(key(entry(root, 'Files'), 'ArrowDown').defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(head(root))
  key(head(root), 'ArrowDown')
  expect(document.activeElement).toBe(entry(root, 'general'))
  key(entry(root, 'general'), 'ArrowDown')
  expect(document.activeElement).toBe(entry(root, 'general'))
  key(entry(root, 'general'), 'Home')
  expect(document.activeElement).toBe(entry(root, 'Catch up'))
})

test('one entry is current and carries the mark; a mark and a count are read with the name', async () => {
  const root = await list('/files/contract.pdf')
  const current = [...root.querySelectorAll('[aria-current]')]
  expect(current.map(each => [each.textContent!.trim(), each.getAttribute('aria-current')])).toEqual([['Files', 'true']])
  expect(root.querySelectorAll('[data-nav-mark]').length).toBe(1)
  expect(entry(root, 'lunch').textContent).toContain('Muted')
})

test('the mark travels from where it stood to the new entry; the first one that is current does not move', async () => {
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const all = [...document.querySelectorAll('.ui-nav-entry')]
    const top = all.indexOf(this.closest('.ui-nav-entry')!) * 40
    return { left: 12, top, width: 200, height: 40, right: 212, bottom: top + 40 } as DOMRect
  }
  const root = await list('/files')
  const mark = () => root.querySelector<HTMLElement>('[data-nav-mark]')!
  expect(mark().dataset['travels']).toBeUndefined()
  await router.push('/c/lunch')
  await settle()
  expect(mark().dataset['travels']).toBe('')
  expect(mark().style.getPropertyValue('--_y')).toBe('-120px')
  await router.push('/nowhere')
  await settle()
  expect(mark()).toBeNull()
  await router.push('/files')
  await settle()
  expect([mark().dataset['travels'], mark().dataset['arrives']]).toEqual([undefined, ''])
})

test('on the rail a group without icons is one entry that opens its list; one with icons stands open', async () => {
  const stock = { label: 'Stock', items: [{ label: 'Articles', icon: 'package', to: '/articles' }] }
  const root = await list('/c/lunch', { shape: 'rail', entries: [...entries, stock] })
  const group = entry(root, 'Channels')
  expect([group.tagName, group.getAttribute('aria-haspopup'), group.getAttribute('aria-current')]).toEqual(['BUTTON', 'dialog', 'true'])
  expect(group.querySelector('.ui-nav-entry__count')?.textContent).toBe('5')
  expect(root.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('Channels')
  expect(entry(root, 'Articles').closest('[role="dialog"]')).toBeNull()
})

test('in the panel of a group the arrow keys walk its entries, and the chosen one is the one of the list', async () => {
  const chosen = (entries[2] as NavGroup).items[1]!
  const root = await list('/files', { shape: 'rail', current: chosen })
  entry(root, 'Channels').click()
  await settle()
  const panel = root.querySelector<HTMLElement>('[role="dialog"]')!
  const [first, second] = [...panel.querySelectorAll<HTMLElement>('.ui-nav-entry')]
  first!.focus()
  key(first!, 'ArrowDown')
  expect(document.activeElement).toBe(second!)
  expect([...panel.querySelectorAll('[aria-current]')].map(each => each.querySelector('.ui-nav-entry__label')!.textContent)).toEqual(['general'])
  // The list outside goes past the panel.
  key(entry(root, 'Files'), 'End')
  expect(document.activeElement).toBe(entry(root, 'Channels'))
})

test('what the eye sees in the weight and in a sign is said, and shown to the keyboard', async () => {
  const root = await list()
  const words = (label: string) => [...entry(root, label).querySelectorAll('.ui-visually-hidden')].map(each => each.textContent)
  expect([words('general'), words('workshop'), words('lunch')]).toEqual([['Unread'], [], ['Muted']])
  expect(entry(root, 'lunch').querySelector('.ui-tooltip')).not.toBeNull()
  // A number that says what it counts is read out with its word, once.
  expect([words('Catch up'), entry(root, 'Catch up').querySelector('.ui-nav-entry__count')!.getAttribute('aria-hidden')]).toEqual([['4 conversations'], 'true'])
  expect(entry(root, 'Catch up').querySelector('.ui-tooltip')).not.toBeNull()
  expect(entry(root, 'workshop').querySelector('.ui-nav-entry__count')!.hasAttribute('aria-hidden')).toBe(false)
})

test('a page that scrolls in a box stays where it is: only a list scrolls to its entry', async () => {
  const boxes: HTMLElement[] = []
  const height = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')!
  Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, get(this: Element) { return this.matches('.box') ? 900 : 0 } })
  try {
    for (const inside of [true, false]) {
      const Host = defineComponent({ setup() { router = useRouter(); return () => h('div', { class: 'box', style: 'overflow: auto', ref: (box) => { if (box) boxes.push(box as HTMLElement) } }, [h(NavList as Component, { entries }), inside ? h('main') : null]) } })
      Element.prototype.getBoundingClientRect = function (this: Element) { return { left: 0, top: this.matches('.box') ? 0 : 700, bottom: this.matches('.box') ? 300 : 740, width: 200, height: this.matches('.box') ? 300 : 40 } as DOMRect }
      view = mount(Host)
      await router.push('/files')
      await settle()
      expect([inside, boxes.at(-1)!.scrollTop > 0]).toEqual([inside, !inside])
      view.unmount()
    }
  } finally { Object.defineProperty(Element.prototype, 'scrollHeight', height) }
})

test('what `rowAttrs` gives lands on the link of its entry, beside what the entry says itself', async () => {
  const root = await list('/c/lunch', { rowAttrs: ({ label }: { label: string }) => (label === 'lunch' ? { 'data-drag-item': label, 'data-lifted': 'keyboard' } : {}) })
  expect([...root.querySelectorAll('[data-drag-item]')].map(each => [each.tagName, each.getAttribute('aria-current'), each.getAttribute('data-lifted')])).toEqual([['A', 'page', 'keyboard']])
})

test('a label makes it a landmark; `current` overrules the address, null marks nothing', async () => {
  const root = await list('/files', { label: 'Conversations', current: (entries[2] as NavGroup).items[1] })
  expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Conversations')
  expect(root.querySelector('[aria-current]')?.textContent).toContain('general')
  view!.unmount()
  expect((await list('/files', { current: null })).querySelector('[aria-current]')).toBeNull()
})

test('under an icon a sign hangs on it as the number does, and both are there together', async () => {
  const root = await list('/files', { shape: 'rail', entries: [{ label: 'Trucks', icon: 'truck', to: '/trucks', count: 2, mark: { icon: 'triangle-exclamation-point', label: 'One is late' } }] })
  const corners = [...entry(root, 'Trucks').querySelectorAll('.ui-nav-entry__corner')]
  expect(corners.map(corner => corner.textContent)).toEqual(['One is late', '2'])
  // The Tooltip around the sign has no box of its own: a place given to it would place nothing.
  expect(corners.every(corner => !corner.matches('.ui-tooltip'))).toBe(true)
})
