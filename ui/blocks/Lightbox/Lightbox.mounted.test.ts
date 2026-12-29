// Lightbox mounted: from one to the next by keys, what happens when the one that is shown goes, what
// stands there without a picture, and where the focus is afterwards. The flight is arithmetic.
import { afterEach, expect, test } from 'bun:test'
import { createCommentVNode, defineComponent, h, reactive, ref, type Component } from 'vue'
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
  const ground = dialog().querySelector<HTMLElement>('.ui-lightbox__ground')!
  // With keys and by ear there is Close.
  expect([ground.tagName, ground.tabIndex, ground.getAttribute('aria-hidden')]).toEqual(['BUTTON', -1, 'true'])
  const press = async (target: Element, to = 0): Promise<void> => {
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }))
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 5 + to, clientY: 5 }))
    await settle()
  }
  await press(dialog().querySelector('.ui-lightbox__picture')!)
  await press(ground, 40)
  expect(shown.value).toBe('a')
  await press(ground)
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

test('the strip is one stop for Tab, and the arrows take the focus along', async () => {
  mountPage()
  shown.value = 'a'
  await settle()
  const strip = (): HTMLElement[] => [...dialog().querySelectorAll<HTMLElement>('.ui-lightbox__small')]
  expect(strip().map(({ tabIndex }) => tabIndex)).toEqual([0, -1, -1])
  strip()[0]!.focus()
  key(document.activeElement!, 'ArrowRight')
  await settle()
  expect(document.activeElement).toBe(strip()[1]!)
  expect(strip().map(({ tabIndex }) => tabIndex)).toEqual([-1, 0, -1])
  // Gone on by something else, the focus stays where it is.
  dialog().querySelector<HTMLElement>('.ui-lightbox__stage')!.focus()
  shown.value = 'c'
  await settle()
  expect(document.activeElement).toBe(dialog().querySelector('.ui-lightbox__stage'))
})

test('closed, nothing of it stays: what was in the slot is gone, and the same picture loads again', async () => {
  let there = 0
  const Film = defineComponent({ mounted: () => { there += 1 }, unmounted: () => { there -= 1 }, render: () => h('p', 'A film') })
  mountPage({ item: () => h(Film) })
  shown.value = 'b'
  await settle()
  expect(there).toBe(1)
  shown.value = undefined
  await settle()
  expect([there, dialog().childElementCount]).toEqual([0, 0])
  const image = (): HTMLElement => dialog().querySelector<HTMLElement>('.ui-lightbox__picture > img:last-of-type')!
  shown.value = 'a'
  await settle()
  const first = image()
  shown.value = undefined
  await settle()
  shown.value = 'a'
  await settle()
  // Another element: the old one had said long ago that it is there, and would not say it again.
  expect(image()).not.toBe(first)
})

test('asked for a file that is not there yet it closes, and shows that one when it comes', async () => {
  mountPage()
  items.value = files.slice(0, 2)
  shown.value = 'a'
  await settle()
  shown.value = 'c'
  await settle()
  expect([dialog().open, shown.value]).toEqual([false, 'c'])
  items.value = files
  await settle()
  expect([dialog().open, title()]).toEqual([true, 'after.jpg3 of 3'])
})

test('opened again while it still leaves, the picture that is there does not wait for itself', async () => {
  mountPage()
  let left!: () => void
  const leaving = new Promise<void>((resolve) => { left = resolve })
  shown.value = 'c'
  await settle()
  const image = dialog().querySelector<HTMLImageElement>('.ui-lightbox__picture > img:last-of-type')!
  image.dispatchEvent(new Event('load'))
  await settle()
  expect(dialog().querySelector('.ui-lightbox__wait')).toBeNull()
  Object.assign(dialog(), { getAnimations: (of?: { subtree: boolean }) => (of?.subtree ? [] : [{ finished: leaving }]) })
  shown.value = undefined
  await settle()
  shown.value = 'c'
  await settle()
  expect(dialog().querySelector('.ui-lightbox__picture > img:last-of-type')).toBe(image)
  expect(dialog().querySelector('.ui-lightbox__wait')).toBeNull()
  left()
  await settle()
})

test('a swipe that began on one that has gone since pushes nothing on', async () => {
  mountPage()
  shown.value = 'a'
  await settle()
  const send = (type: string, clientX: number, target: EventTarget = window): void => {
    target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY: 5 }), { pointerId: 1, isPrimary: true, pointerType: 'touch' }))
  }
  send('pointerdown', 300, dialog().querySelector('.ui-lightbox__picture')!)
  send('pointermove', 200)
  items.value = files.slice(1)
  await settle()
  expect(shown.value).toBe('b')
  send('pointermove', 20)
  send('pointerup', 20)
  await settle()
  expect(shown.value).toBe('b')
})

test('a picture that does not load is said, and Retry keeps the focus', async () => {
  mountPage()
  shown.value = 'a'
  await settle()
  dialog().querySelector('.ui-lightbox__picture > img:last-of-type')!.dispatchEvent(new Event('error'))
  await settle()
  expect(dialog().querySelector('[role=status]')?.textContent).toBe('before.jpg, The picture did not load.')
  ;[...dialog().querySelectorAll('button')].find((one) => one.textContent?.trim() === 'Retry')!.click()
  await settle()
  expect(dialog().querySelector('[role=status]')?.textContent).toBe('before.jpg, 1 of 3')
  expect(document.activeElement).toBe(dialog().querySelector('.ui-lightbox__stage'))
})

test('read from right to left the next one is on the left, for the arrows too', async () => {
  mountPage()
  document.documentElement.dir = 'rtl'
  dialog().style.direction = 'rtl'
  try {
    shown.value = 'a'
    await settle()
    dialog().querySelector<HTMLElement>('.ui-lightbox__stage')!.focus()
    key(document.activeElement!, 'ArrowLeft')
    await settle()
    expect(shown.value).toBe('b')
  } finally {
    document.documentElement.removeAttribute('dir')
  }
})

test('one that is taken out of the same list goes, too', async () => {
  mountPage()
  items.value = reactive([...files]) as LightboxItem[]
  shown.value = 'b'
  await settle()
  items.value.splice(1, 1)
  await settle()
  expect(shown.value).toBe('c')
})

test('the picture the server made of a HEIC is one like any other: where it does not load, Retry. For the HEIC itself another try does not help', async () => {
  mountPage()
  items.value = [{ id: 'h', name: 'attic.heic', type: 'image/heic', src: '/attic.jpg', href: '/attic.heic' }]
  shown.value = 'h'
  await settle()
  expect(dialog().querySelector('.ui-lightbox__picture > img')!.getAttribute('src')).toBe('/attic.jpg')
  expect(dialog().querySelectorAll('a[download]')).toHaveLength(1)
  dialog().querySelector('.ui-lightbox__picture > img')!.dispatchEvent(new Event('error'))
  await settle()
  expect(dialog().textContent).toContain('The picture did not load.')
  expect(dialog().textContent).toContain('Retry')
  // Once: the bar steps back while the file itself offers it.
  expect(dialog().querySelectorAll('a[download]')).toHaveLength(1)
  items.value = [{ id: 'i', name: 'cellar.heic', type: 'image/heic', src: '/cellar.heic', href: '/cellar.heic' }]
  shown.value = 'i'
  await settle()
  dialog().querySelector('.ui-lightbox__picture > img')!.dispatchEvent(new Event('error'))
  await settle()
  expect(dialog().textContent).toContain('No preview')
  expect(dialog().textContent).not.toContain('Retry')
})

test('a link to a file that is not in the list opens nothing empty; it opens when its file is there', async () => {
  mountPage()
  shown.value = 'z'
  await settle()
  expect(dialog().open).toBe(false)
  items.value = [files[0]!]
  await settle()
  expect([shown.value, dialog().open]).toEqual(['z', false])
  items.value = [...files, { id: 'z', name: 'late.jpg', src: '/z.jpg' }]
  await settle()
  expect([dialog().open, title()]).toEqual([true, 'late.jpg4 of 4'])
})

/** jsdom has no layout: every box is as large as the screen of a phone. */
function onPhone(): () => void {
  const sizes = { clientWidth: 390, clientHeight: 640 }
  for (const [name, value] of Object.entries(sizes)) Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value })
  return () => { for (const name of Object.keys(sizes)) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name] }
}

test('a photograph of twelve megapixels: one step larger, and one step back is the whole of it', async () => {
  const restore = onPhone()
  try {
    mountPage()
    items.value = [{ id: 'l', name: 'large.jpg', src: '/l.jpg', width: 4000, height: 3000 }]
    shown.value = 'l'
    await settle()
    const wide = (): number => Math.round(parseFloat(dialog().querySelector<HTMLElement>('.ui-lightbox__picture')!.style.inlineSize))
    const [minus, plus] = [...dialog().querySelectorAll<HTMLButtonElement>('.ui-lightbox__near button')]
    const whole = wide()
    expect([whole <= 390, minus!.disabled]).toEqual([true, true])
    plus!.click()
    await settle()
    expect([wide(), minus!.disabled]).toEqual([1000, false])
    minus!.click()
    await settle()
    expect([wide(), minus!.disabled]).toEqual([whole, true])
    // The same for the bar and the key of a wide screen.
    key(dialog().querySelector('.ui-lightbox__stage')!, '+')
    await settle()
    expect(wide()).toBe(1000)
    key(dialog().querySelector('.ui-lightbox__stage')!, '-')
    await settle()
    expect(wide()).toBe(whole)
  } finally { restore() }
})

test('the arrows belong to a document that is wider than its place, as long as the focus is in it', async () => {
  mountPage({ item: () => h('div', { class: 'pages', tabindex: 0, style: 'overflow: auto' }) })
  shown.value = 'b'
  await settle()
  const pages = dialog().querySelector<HTMLElement>('.pages')!
  Object.defineProperty(pages, 'scrollWidth', { configurable: true, value: 900 })
  pages.focus()
  expect(key(pages, 'ArrowRight').defaultPrevented).toBe(false)
  await settle()
  expect(shown.value).toBe('b')
  dialog().querySelector<HTMLElement>('.ui-lightbox__small')!.focus()
  key(document.activeElement!, 'ArrowRight')
  await settle()
  expect(shown.value).toBe('c')
})

test('two lists with the same file: it goes back to the one it came from', async () => {
  const open = ref<string>()
  view = mount(defineComponent(() => () => h('div', [
    h('ul', [h('li', { 'data-lightbox': 'a' }, h('button', 'first'))]),
    h('section', [
      h('ul', files.map((file) => h('li', { 'data-lightbox': file.id }, h('button', { onClick: () => { open.value = file.id } }, `second ${file.id}`)))),
      h(Lightbox as Component, { items: files, label: 'Second', modelValue: open.value, 'onUpdate:modelValue': (id?: string) => { open.value = id } }),
    ]),
  ])))
  const button = [...view.root.querySelectorAll<HTMLElement>('button')].find(({ textContent }) => textContent === 'second c')!
  button.focus()
  button.click()
  await settle()
  open.value = 'a'
  await settle()
  open.value = undefined
  await settle()
  expect(document.activeElement?.textContent).toBe('second a')
})

test('a large picture covers its tile as the tile covers itself: the middle, the rest cut off', () => {
  const flight = covering({ left: 0, top: 0, width: 100, height: 100 }, { left: 200, top: 100, width: 600, height: 400 })
  // 400 high becomes 100: a quarter. Of 600, that is 150, and 50 too much: 25 each side, 100 at full size.
  expect(flight).toEqual({ x: -450, y: -250, scale: 0.25, cut: { x: 100, y: 0 } })
})

test('what is drawn over the page knows whether the details stand beside it', async () => {
  mountPage({ item: ({ details }: { details: boolean }) => h('p', { class: 'own' }, details ? 'beside' : 'alone'), aside: () => h('p', 'By Petra'), actions: ({ details }: { details: boolean }) => (details ? undefined : h('button', { class: 'share' }, 'Share')) })
  shown.value = 'b'
  await settle()
  const own = (): string | null | undefined => dialog().querySelector('.own')?.textContent
  const before = own()
  dialog().querySelector<HTMLElement>('button[aria-pressed]')!.click()
  await settle()
  expect([before, own()].sort()).toEqual(['alone', 'beside'])
  expect(dialog().querySelector('.ui-lightbox__aside') !== null).toBe(own() === 'beside')
  expect(dialog().querySelector('.share') !== null).toBe(own() === 'alone')
})
