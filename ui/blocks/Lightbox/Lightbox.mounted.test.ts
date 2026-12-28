// Lightbox mounted: from one to the next by keys, what happens when the one that is shown goes, what
// stands there without a picture, and where the focus is afterwards. The flight is arithmetic.
import { afterEach, expect, test } from 'bun:test'
import { createCommentVNode, defineComponent, h, ref, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { covering } from './flight'
import Lightbox, { type LightboxItem } from './Lightbox.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

const files: LightboxItem[] = [
  { id: 'a', name: 'before.jpg', src: '/a.jpg', width: 1200, height: 800 },
  { id: 'b', name: 'plan.dwg', size: 2000, href: '/plan' },
  { id: 'c', name: 'after.jpg', src: '/c.jpg' },
]
const items = ref<LightboxItem[]>(files)
const shown = ref<string>()
function mountPage(slots: Record<string, unknown> = {}): Mounted {
  items.value = files
  shown.value = undefined
  view = mount(defineComponent(() => () => h('div', [
    ...items.value.map((item) => h('button', { 'data-lightbox': item.id, onClick: () => { shown.value = item.id } }, item.name)),
    h(Lightbox as Component, { items: items.value, label: 'Job 2214', modelValue: shown.value, 'onUpdate:modelValue': (id?: string) => { shown.value = id } }, slots as never),
  ])))
  return view
}
const dialog = (): HTMLDialogElement => view!.root.querySelector('dialog')!
const title = (): string | null | undefined => dialog().querySelector('.ui-lightbox__title')?.textContent

test('arrows go from one to the next and stop at the ends', async () => {
  mountPage()
  view!.root.querySelector<HTMLElement>('[data-lightbox=a]')!.click()
  await settle()
  expect(dialog().open).toBe(true)
  // The browser puts the focus there by `autofocus`; the dialog of jsdom does not.
  dialog().querySelector<HTMLElement>('.ui-lightbox__stage')!.focus()
  expect(title()).toBe('before.jpg1 of 3')
  key(document.activeElement!, 'ArrowLeft')
  await settle()
  expect(shown.value).toBe('a')
  key(document.activeElement!, 'ArrowRight')
  await settle()
  expect(title()).toBe('plan.dwg2 of 3')
  // Nothing to show of it: it says so, and can be had.
  expect(dialog().textContent).toContain('No preview')
  expect(dialog().querySelector<HTMLAnchorElement>('.ui-lightbox__face a')!.getAttribute('download')).toBe('plan.dwg')
  expect(dialog().querySelector('.ui-lightbox__zoom')).toBeNull()
  // Back to the file that was shown last, not to the one it was opened with.
  shown.value = undefined
  await settle()
  expect(document.activeElement).toBe(view!.root.querySelector('[data-lightbox=b]'))
})

test('the one that is shown is taken away: the next one moves up, after the last one it closes', async () => {
  mountPage()
  shown.value = 'b'
  await settle()
  items.value = files.filter(({ id }) => id !== 'b')
  await settle()
  expect(shown.value).toBe('c')
  items.value = files.filter(({ id }) => id === 'a')
  await settle()
  expect(shown.value).toBe('a')
  items.value = []
  await settle()
  expect(shown.value).toBeUndefined()
  expect(dialog().open).toBe(false)
})

test('a picture that does not load says so and is asked for again', async () => {
  mountPage()
  shown.value = 'c'
  await settle()
  dialog().querySelector('.ui-lightbox__picture > img')!.dispatchEvent(new Event('error'))
  await settle()
  expect(dialog().textContent).toContain('The picture did not load.')
  ;[...dialog().querySelectorAll('button')].find(({ textContent }) => textContent?.trim() === 'Retry')!.click()
  await settle()
  expect(dialog().querySelector('.ui-lightbox__picture > img')!.getAttribute('src')).toBe('/c.jpg')
})

test('a press beside the picture closes, one on it or the end of a pull does not', async () => {
  mountPage()
  shown.value = 'a'
  await settle()
  const stage = dialog().querySelector<HTMLElement>('.ui-lightbox__stage')!
  const press = async (target: Element, to = 0): Promise<void> => {
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }))
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 5 + to, clientY: 5 }))
    await settle()
  }
  await press(stage.querySelector('.ui-lightbox__picture')!)
  await press(stage, 40)
  expect(shown.value).toBe('a')
  await press(stage)
  expect(shown.value).toBeUndefined()
})

test('a slot that draws nothing for a file leaves the place to what the file is', async () => {
  mountPage({ item: ({ item }: { item: LightboxItem }) => [item.id === 'b' ? createCommentVNode('v-if') : h('p', 'A film')] })
  shown.value = 'b'
  await settle()
  expect(dialog().querySelector('.ui-lightbox__face')?.textContent).toContain('No preview')
  expect(dialog().querySelector('.ui-lightbox__strip .ui-file-sheet')?.textContent).toBe('DWG')
})

test('the strip takes a small page where the slot draws one', async () => {
  mountPage({ thumb: ({ item }: { item: LightboxItem }) => [item.id === 'b' ? h('i', 'page') : createCommentVNode('v-if')] })
  shown.value = 'a'
  await settle()
  expect([...dialog().querySelectorAll('.ui-lightbox__small')].map((one) => one.firstElementChild?.tagName)).toEqual(['IMG', 'I', 'IMG'])
})

test('after the flight home a document is cut off at the edge of its room again', async () => {
  mountPage()
  shown.value = 'a'
  await settle()
  shown.value = undefined
  await settle()
  const stage = dialog().querySelector<HTMLElement>('.ui-lightbox__stage')!
  stage.dataset['flying'] = ''
  shown.value = 'b'
  await settle()
  expect(stage.dataset['flying']).toBeUndefined()
})

test('a large picture covers its tile as the tile covers itself: the middle, the rest cut off', () => {
  const flight = covering({ left: 0, top: 0, width: 100, height: 100 }, { left: 200, top: 100, width: 600, height: 400 })
  // 400 high becomes 100: a quarter. Of 600, that is 150, and 50 too much: 25 each side, 100 at full size.
  expect(flight).toEqual({ x: -450, y: -250, scale: 0.25, cut: { x: 100, y: 0 } })
})
