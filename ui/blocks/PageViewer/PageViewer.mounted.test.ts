// PageViewer mounted: a field and its place light up from both sides, a note is put down without a
// mouse, another document starts at its first page, and each state says what it is.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component, type Ref } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { useModal } from '../../modal'
import { onTheWay } from '../../scroll'
import PageViewer from './PageViewer.vue'
import { useMarkLink, type MarkLink, type PageMark } from './pages'
import { copyOf } from './printing'

const { getClientRects } = Range.prototype
let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON: () => null })
const drawn = ({ number }: { number: number }) => h('p', `Page ${number} says rent`)
const viewer = (props: Record<string, unknown>, slots: Record<string, unknown> = { page: drawn }): Mounted => mount(PageViewer as Component, () => ({ title: 'Lease', pages: 3, ...props }), slots as never)
const find = <T extends HTMLElement>(selector: string): T => view!.root.querySelector<T>(selector)!
const press = (label: string): void => find<HTMLButtonElement>(`[aria-label="${label}"]`).click()

test('the focus in a field lights its place, a press on the place puts the focus into the field', async () => {
  let link!: MarkLink
  const pressed: string[] = []
  const marks: PageMark[] = [{ id: 'total', label: 'Total', page: 1, box: { x: 0.5, y: 0.5, width: 0.1, height: 0.1 } }]
  view = mount(defineComponent(() => {
    link = useMarkLink()
    return () => h('div', [
      h(PageViewer as Component, { title: 'Offer', pages: 1, marks, link, onMark: (id: string) => pressed.push(id) }, { page: drawn }),
      h('label', { ...link.of('total') }, [h('input', { name: 'total' })]),
      h('p', { ...link.of('net') }, '5,341.00'),
      h('input', { name: 'other' }),
    ])
  }))
  await settle()
  find('[name=total]').focus()
  await settle()
  expect(link.lit.value).toBe('total')
  expect(find('[data-mark-box=total]').dataset['lit']).toBeDefined()
  expect(find('.ui-marks__ring')).not.toBeNull()
  // Another place that comes to lie under a pointer at rest takes no light; one that is pointed at does, for as long.
  const beside = find('[data-mark-of=net]')
  const move = (by: number): boolean => beside.dispatchEvent(Object.defineProperties(new MouseEvent('pointermove', { bubbles: true }), { movementX: { value: by }, movementY: { value: 0 } }))
  move(0)
  expect(link.lit.value).toBe('total')
  move(3)
  expect(link.lit.value).toBe('net')
  beside.dispatchEvent(new Event('pointerleave'))
  expect(link.lit.value).toBe('total')
  find('[name=other]').focus()
  await settle()
  expect(link.lit.value).toBeUndefined()

  const sheet = find('.ui-page-sheet')
  sheet.getBoundingClientRect = () => rect(0, 0, 100, 100)
  sheet.dispatchEvent(new MouseEvent('click', { clientX: 55, clientY: 55, bubbles: true }))
  await settle()
  expect(document.activeElement).toBe(find('[name=total]'))
  expect(pressed).toEqual(['total'])

  // The pointer passes another place of the page and leaves it: the field still has the focus, and its place the light.
  const over = (at: number): boolean => sheet.dispatchEvent(new MouseEvent('pointermove', { clientX: at, clientY: at, bubbles: true }))
  over(55)
  over(5)
  expect(link.lit.value).toBe('total')
})

test('on the way to one place a second one is in sight already: there it stays', async () => {
  const { clientHeight, scrollHeight } = { clientHeight: Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')!, scrollHeight: Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')! }
  Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get: () => 400 })
  Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, get: () => 3000 })
  try {
    let link!: MarkLink
    view = mount(defineComponent(() => {
      link = useMarkLink()
      return () => h(PageViewer as Component, { title: 'Offer', pages: 1, zoom: 1, link, marks: [{ id: 'far', label: 'Far', page: 1, box: { x: 0, y: 0.9, width: 0.1, height: 0.01 } }, { id: 'near', label: 'Near', page: 1, box: { x: 0, y: 0.1, width: 0.1, height: 0.01 } }] }, { page: drawn })
    }))
    await settle()
    const box = find('.ui-pages__box')
    box.getBoundingClientRect = () => rect(0, 0, 800, 400)
    find('[data-mark-box=far]').getBoundingClientRect = () => rect(10, 1000, 50, 10)
    find('[data-mark-box=near]').getBoundingClientRect = () => rect(10, 100, 50, 10)
    // It is on its way: the clock of the browser stands at a tenth.
    for (const [token, value] of [['--ui-motion', '1'], ['--ui-duration', '200ms']] as const) box.style.setProperty(token, value)
    Object.assign(box, { scrollTo: () => undefined, animate: () => ({ effect: { getComputedTiming: () => ({ progress: 0.1 }) }, cancel: () => undefined }) })
    link.show('far')
    await settle()
    expect(onTheWay(box)).toBe(true)
    link.show('near')
    await settle()
    expect(onTheWay(box)).toBe(false)
  } finally {
    Object.defineProperty(Element.prototype, 'clientHeight', clientHeight)
    Object.defineProperty(Element.prototype, 'scrollHeight', scrollHeight)
  }
})

test('as text there is no place for a pin of a page: its share of the page is another line there', async () => {
  view = viewer({ asText: true, marks: [{ id: 'n1', label: 'Ask', page: 1, at: { x: 0.4, y: 0.5 } }, { id: 'sum', label: 'Total' }] }, { page: drawn, text: () => h('p', [h('span', { 'data-mark': 'sum' }, '12.00')]) })
  await settle()
  expect(find('.ui-pages').dataset['state']).toBe('text')
  expect(view.root.querySelectorAll('.ui-marks__pin')).toHaveLength(0)
})

test('as text a note that is asked for brings its page back, a word of the text does not', async () => {
  let link!: MarkLink
  view = mount(defineComponent(() => {
    link = useMarkLink()
    const asText = ref(true)
    return () => h(PageViewer as Component, { title: 'Offer', pages: 1, link, asText: asText.value, 'onUpdate:asText': (on: boolean) => { asText.value = on }, marks: [{ id: 'n1', label: 'Ask', page: 1, at: { x: 0.4, y: 0.5 } }, { id: 'sum', label: 'Total' }] }, { page: drawn, text: () => h('p', [h('span', { 'data-mark': 'sum' }, '12.00')]) })
  }))
  await settle()
  link.show('sum')
  await settle()
  expect(find('.ui-pages').dataset['state']).toBe('text')
  link.show('n1')
  await settle()
  expect(find('.ui-pages').dataset['state']).toBe('pages')
  expect(find('.ui-marks__pin').hasAttribute('data-lit')).toBe(true)
})

test('read as text, the next document without a text shows its page with the tools for it, and one after that its text again', async () => {
  const doc = ref('lease')
  view = mount(defineComponent(() => () => h(PageViewer as Component, { title: 'Lease', pages: 1, doc: doc.value, asText: true }, { page: drawn, ...(doc.value === 'photo' ? {} : { text: () => h('p', 'Rent') }) })))
  await settle()
  expect(find('.ui-pages').dataset['state']).toBe('text')
  doc.value = 'photo'
  await settle()
  expect(find('.ui-pages').dataset['state']).toBe('pages')
  expect(find('.ui-page-sheet')).not.toBeNull()
  expect(find('.ui-page-bar__zoom')).not.toBeNull()
  doc.value = 'offer'
  await settle()
  expect(find('.ui-pages').dataset['state']).toBe('text')
})

test('a note is put down with the keys, and Escape leaves it', async () => {
  const placing = ref(true)
  const put: unknown[] = []
  view = mount(PageViewer as Component, () => ({ title: 'Lease', pages: 1, placing: placing.value, 'onUpdate:placing': (on: boolean) => { placing.value = on }, onPlace: (at: unknown) => put.push(at) }), { page: drawn as never })
  await settle()
  const target = (): HTMLElement => find('.ui-page-sheet__target')
  expect(document.activeElement).toBe(target())
  key(target(), 'ArrowRight', { shiftKey: true })
  await settle()
  key(target(), 'Enter')
  await settle()
  expect(put).toEqual([{ page: 1, x: 0.6, y: 0.5 }])
  expect(placing.value).toBe(false)
  expect(document.activeElement).toBe(find('.ui-pages__box'))
  placing.value = true
  await settle()
  key(target(), 'Escape')
  await settle()
  expect(placing.value).toBe(false)
  expect(put).toHaveLength(1)
})

// The yellow lay on a white sheet for a moment, or stood where the document before had its total.
test('the marks of another document come in with its words, also where they are called the same; another version keeps them', async () => {
  const [doc, version] = [ref('invoice-1'), ref(1)]
  view = mount(PageViewer as Component, () => ({ title: `Invoice, version ${version.value}`, pages: 1, doc: doc.value, marks: [{ id: 'total', label: 'Total', page: 1, box: { x: 0.5, y: 0.1 * version.value, width: 0.2, height: 0.02 } }] }), { page: drawn as never })
  await settle()
  const mark = find('.ui-marks__mark')
  version.value = 2
  await settle()
  expect(find('.ui-marks__mark')).toBe(mark)
  doc.value = 'invoice-2'
  await settle()
  expect(find('.ui-marks__mark')).not.toBe(mark)
})

test('keys go through the pages while the focus is inside; another document starts at the first', async () => {
  const doc = ref('lease')
  const version = ref(3)
  view = mount(PageViewer as Component, () => ({ title: `Lease, version ${version.value}`, pages: 3, doc: doc.value }), { page: drawn as never })
  await settle()
  const now = (): string | null | undefined => find('.ui-page-bar__pages button').textContent?.trim()
  key(document.body, ']')
  await settle()
  expect(now()).toBe('1 / 3')
  find('.ui-pages__box').focus()
  key(find('.ui-pages__box'), ']')
  await settle()
  expect(now()).toBe('2 / 3')
  press('Next page')
  await settle()
  expect(now()).toBe('3 / 3')
  expect(find<HTMLButtonElement>('[aria-label="Next page"]').disabled || find('[aria-label="Next page"]').getAttribute('aria-disabled') === 'true').toBe(true)
  // Another version of it is compared at the same place.
  version.value = 4
  await settle()
  expect([now(), find('.ui-pages').getAttribute('aria-label')]).toEqual(['3 / 3', 'Lease, version 4'])
  doc.value = 'offer'
  await settle()
  expect(now()).toBe('1 / 3')
})

test('words are counted, and the search ends empty', async () => {
  Range.prototype.getClientRects = () => [rect(0, 0, 10, 10)] as unknown as DOMRectList
  view = viewer({ searchable: true })
  await settle()
  press('Find in the document')
  await settle()
  const field = find<HTMLInputElement>('input[name=find]')
  expect(document.activeElement).toBe(field)
  field.value = 'rent'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  expect(find('.ui-page-bar__count').textContent).toBe('1 of 3')
  key(field, 'Enter')
  await settle()
  // Whoever does not see the ring hears where it stands.
  expect(find('.ui-page-bar__count').textContent).toBe('2 of 3, page 2: Page 2 says rent')
  key(field, 'Escape')
  await settle()
  expect(document.activeElement).toBe(find('[data-find]'))
  expect(view.root.querySelectorAll('.ui-marks__hit')).toHaveLength(0)
  Range.prototype.getClientRects = getClientRects
})

test('words that led here stand out without being looked for, and make room for a search', async () => {
  let wide = 10
  Range.prototype.getClientRects = () => [rect(0, 0, wide, 10)] as unknown as DOMRectList
  const doc = ref('one')
  view = mount(PageViewer as Component, () => ({ title: 'Lease', pages: 3, searchable: true, doc: doc.value, found: ['rent', 'page 2', 'ays rent'] }), { page: drawn as never })
  await settle()
  const hits = () => [...view!.root.querySelectorAll<HTMLElement>('.ui-marks__hit')]
  // On three pages "rent", on one "page 2", and nothing from the middle of a word.
  expect(hits()).toHaveLength(4)
  expect(view.root.querySelector('input[name=find]')).toBeNull()
  // Another size of the page breaks its lines at other words.
  const sheet = find('.ui-page-sheet .ui-paper__drawn')
  sheet.getBoundingClientRect = () => rect(0, 0, 100, 100)
  wide = 20
  sheet.querySelector('p')!.append(' and more')
  await settle()
  expect(hits()[0]!.style.width).toBe('20%')
  press('Find in the document')
  await settle()
  const field = find<HTMLInputElement>('input[name=find]')
  field.value = 'says'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  expect(hits()).toHaveLength(3)
  key(field, 'Escape')
  await settle()
  expect(hits()).toHaveLength(4)
  Range.prototype.getClientRects = getClientRects
})

test('words of a link are looked for from the place they led to, others from the page one is on', async () => {
  const lines = ({ number }: { number: number }) => h('div', ['a', 'b', 'c'].map((line) => h('p', { 'data-mark': `${number}${line}` }, `rent and more rent`)))
  const query = ref('rent')
  view = mount(PageViewer as Component, () => ({ title: 'Lease', pages: 2, searchable: true, query: query.value, from: '1b' }), { page: lines as never })
  await settle()
  expect(find('.ui-page-bar__count').textContent).toBe('3 of 12')
  query.value = 'more'
  await settle()
  expect(find('.ui-page-bar__count').textContent).toBe('1 of 6')
})

test('a link to a page waits until the pages are there', async () => {
  const props = ref<Record<string, unknown>>({ loading: true, pages: 1 })
  const page = ref(3)
  view = mount(PageViewer as Component, () => ({ 'title': 'Lease', 'page': page.value, 'onUpdate:page': (to: number) => (page.value = to), ...props.value }), { page: drawn as never })
  await settle()
  expect(page.value).toBe(3)
  props.value = { pages: 3, doc: 'one' }
  await settle()
  expect(page.value).toBe(3)
  expect(find('.ui-pages-bar__page, .ui-page-bar').textContent).toContain('3 / 3')
})

test('loading, failed and nothing to show each say so', async () => {
  let again = 0
  const props = ref<Record<string, unknown>>({ loading: true })
  view = mount(PageViewer as Component, () => ({ title: 'Lease', pages: 3, ...props.value }), { page: drawn as never })
  await settle()
  expect(find('.ui-pages').getAttribute('aria-busy')).toBe('true')
  props.value = { error: 'The server did not answer.', onRetry: () => again++ }
  await settle()
  expect(view.root.textContent).toContain('The server did not answer.')
  ;[...view.root.querySelectorAll('button')].find(({ textContent }) => textContent?.includes('Retry'))!.click()
  expect(again).toBe(1)
  props.value = { pages: 0, file: { name: 'section.dwg', size: 2000, href: '/f' } }
  await settle()
  expect(view.root.textContent).toContain('No preview')
  expect(find('a[download]').getAttribute('download')).toBe('section.dwg')
})

/** In a box of this width: the page is made to fit it, and the mark is as wide as its share of the page. */
async function inBox(wide: number, run: (made: { link: MarkLink; zoom: Ref<number | string>; doc: Ref<string>; at: (scale: number) => void }) => Promise<void>): Promise<void> {
  const box = Element.prototype
  const was = { width: Object.getOwnPropertyDescriptor(box, 'clientWidth'), rect: Object.getOwnPropertyDescriptor(box, 'getBoundingClientRect') }
  let scale = wide / 794
  Object.defineProperty(box, 'clientWidth', { configurable: true, get: () => wide })
  Object.defineProperty(box, 'getBoundingClientRect', { configurable: true, value(this: HTMLElement) { return this.matches('[data-mark-box]') ? rect(300, 100, 60 * scale, 10) : rect(0, 0, wide, 500) } })
  try {
    let link!: MarkLink
    const zoom = ref<number | string>('auto')
    const doc = ref('v1')
    view = mount(defineComponent(() => {
      link = useMarkLink()
      return () => h(PageViewer as Component, { 'title': 'Offer', 'pages': 1, 'doc': doc.value, link, 'marks': [{ id: 'total', label: 'Total', page: 1, box: { x: 0.8, y: 0.5, width: 0.08, height: 0.01 } }], 'zoom': zoom.value, 'onUpdate:zoom': (now: number | string) => { zoom.value = now } }, { page: drawn })
    }))
    await settle()
    await run({ link, zoom, doc, at: (to) => { zoom.value = scale = to } })
  } finally {
    Object.defineProperty(box, 'clientWidth', was.width!)
    Object.defineProperty(box, 'getBoundingClientRect', was.rect!)
  }
}

test('a place that is asked for comes up large enough to be read, unless somebody chose the size', () => inBox(390, async ({ link, zoom, doc, at }) => {
  link.show('total')
  await settle()
  expect(zoom.value).toBe(1)
  // Another one starts as it fits, unless the size was chosen.
  doc.value = 'v2'
  await settle()
  expect(zoom.value).toBe('auto')
  at(0.6)
  doc.value = 'v3'
  await settle()
  link.show('total')
  await settle()
  expect(zoom.value).toBe(0.6)
}))

test('a page that can be read as it fits stays whole beside its form', () => inBox(600, async ({ link, zoom }) => {
  link.show('total')
  await settle()
  expect(zoom.value).toBe('auto')
}))

test('a document opens where its place is, and stays where somebody has gone since', async () => {
  const box = Element.prototype
  const was = { scrollTo: box.scrollTo, rect: box.getBoundingClientRect, tall: Object.getOwnPropertyDescriptor(box, 'clientHeight') }
  let [ends, top] = [500, -1]
  Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => 300 })
  box.getBoundingClientRect = function (this: HTMLElement) { return this.dataset['mark'] === 'total' ? rect(0, ends - 20, 60, 20) : rect(0, 0, 794, 300) }
  box.scrollTo = function (to: ScrollToOptions) { top = to.top! } as typeof was.scrollTo
  try {
    const doc = ref('v1')
    view = mount(PageViewer as Component, () => ({ title: 'Offer', pages: 1, doc: doc.value, opensAt: 'total' }), { page: () => h('p', { 'data-mark': 'total' }, '4,571.60') } as never)
    await settle()
    expect(top).toBe(500 - 300 + 24)
    // The next one ends in sight: it begins at its top.
    ends = 200
    doc.value = 'v2'
    await settle()
    expect(top).toBe(0)
    // Somebody scrolls, and then the lines break anew: the pages stay where they are.
    find('.ui-pages__box').dispatchEvent(new Event('wheel'))
    ;[ends, top] = [500, -1]
    find('[data-mark=total]').textContent = '4,571.60 EUR'
    await settle()
    expect(top).toBe(-1)
  } finally {
    Object.assign(box, { scrollTo: was.scrollTo, getBoundingClientRect: was.rect })
    Object.defineProperty(box, 'clientHeight', was.tall!)
  }
})

test('a pin says its note where it is', async () => {
  view = viewer({ marks: [{ id: 'n1', label: 'Ask whether the pulleys are kept', page: 1, at: { x: 0.4, y: 0.5 } }] })
  await settle()
  const pin = find('.ui-marks__pin')
  expect(pin.getAttribute('aria-label')).toBe('Note 1: Ask whether the pulleys are kept')
  expect(pin.textContent).toBe('1')
  pin.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
  await settle()
  expect(find('[role=tooltip]').textContent).toBe('Ask whether the pulleys are kept')
})

test('a mark follows its words when the typeface of the paper has come and the lines break anew', async () => {
  const fonts = document.createElement('div')
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
  try {
    view = viewer({ pages: 1, marks: [{ id: 'rent', label: 'Rent' }] }, { page: () => h('p', { 'data-mark': 'rent' }, [h('b', 'Rent')]) })
    await settle()
    let line = 100
    find('.ui-page-sheet').getBoundingClientRect = () => rect(0, 0, 800, 1000)
    find('.ui-page-sheet [data-mark=rent]').getBoundingClientRect = () => rect(80, line, 400, 20)
    const top = (): string => find('[data-mark-box=rent]').style.top
    fonts.dispatchEvent(new Event('loadingdone')); await settle()
    expect(top()).toBe('10%')
    line = 120
    fonts.dispatchEvent(new Event('loadingdone')); await settle()
    expect(top()).toBe('12%')
  } finally {
    delete (document as { fonts?: unknown }).fonts
  }
})

test('a page that is about the document prints its pages alone, and nothing of that stays', async () => {
  const printed = (): string[] => [...document.querySelectorAll('body > .ui-pages-print .ui-page-sheet')].map((sheet) => sheet.textContent!)
  view = viewer({ main: true })
  await settle()
  window.dispatchEvent(new window.Event('beforeprint'))
  expect(printed()).toEqual(['Page 1 says rent', 'Page 2 says rent', 'Page 3 says rent'])
  window.dispatchEvent(new window.Event('afterprint'))
  expect(document.querySelector('.ui-pages-print')).toBeNull()
  view.unmount()
  view = viewer({})
  await settle()
  window.dispatchEvent(new window.Event('beforeprint'))
  expect(printed()).toEqual([])
})

test('what stands before the tools is there with pages, while they load and when there are none', async () => {
  const slots = { page: drawn, start: () => h('h2', 'Lease') }
  for (const props of [{}, { loading: true }, { pages: 0 }]) {
    view = viewer(props, slots)
    await settle()
    expect(view.root.querySelector('h2')?.textContent).toBe('Lease')
    view.unmount()
  }
})

test('a press without a pointer puts the note where the target stands, and with ] it comes along to the next page', async () => {
  const put: unknown[] = []
  const placing = ref(true)
  view = mount(PageViewer as Component, () => ({ title: 'Lease', pages: 2, placing: placing.value, 'onUpdate:placing': (on: boolean) => { placing.value = on }, onPlace: (at: unknown) => put.push(at) }), { page: drawn as never })
  await settle()
  const target = (): HTMLElement => find('.ui-page-sheet__target')
  // As a screen reader does it: a click at no place at all.
  target().click()
  await settle()
  expect(put).toEqual([{ page: 1, x: 0.5, y: 0.5 }])
  placing.value = true
  await settle()
  key(target(), ']')
  await settle()
  expect(target().closest('.ui-page-sheet')!.getAttribute('aria-label')).toBe('Page 2 of 2')
  expect(document.activeElement).toBe(target())
  key(target(), 'Enter')
  await settle()
  expect(put[1]).toMatchObject({ page: 2 })
})

test('two papers with the same names each go to their own field', async () => {
  const marks: PageMark[] = [{ id: 'total', label: 'Total', page: 1, box: { x: 0, y: 0, width: 1, height: 1 } }]
  view = mount(defineComponent(() => {
    const links = [useMarkLink(), useMarkLink()]
    return () => h('div', links.map((link, index) => h('section', [
      h(PageViewer as Component, { title: `Bill ${index}`, pages: 1, marks, link }, { page: drawn }),
      h('label', { ...link.of('total') }, [h('input', { name: `total${index}` })]),
    ])))
  }))
  await settle()
  const sheet = view.root.querySelectorAll<HTMLElement>('.ui-page-sheet')[1]!
  sheet.getBoundingClientRect = () => rect(0, 0, 100, 100)
  sheet.dispatchEvent(new MouseEvent('click', { clientX: 50, clientY: 50, bubbles: true }))
  await settle()
  expect(document.activeElement).toBe(find('[name=total1]'))
})

test('pages that are drawn only when they are near are drawn to be looked through', async () => {
  Range.prototype.getClientRects = () => [rect(0, 0, 10, 10)] as unknown as DOMRectList
  view = viewer({ searchable: true, query: 'rent' }, { page: ({ number, near }: { number: number; near: boolean }) => (near ? h('p', `Page ${number} says rent`) : h('i')) })
  await settle()
  expect(find('.ui-page-bar__count').textContent).toBe('1 of 3')
  Range.prototype.getClientRects = getClientRects
})

test('a copy for paper has what stands on the canvases and pictures that do not wait', () => {
  const canvas = Object.getPrototypeOf(document.createElement('canvas')) as Record<string, unknown>
  const { getContext } = canvas
  const copied: unknown[] = []
  canvas['getContext'] = function (this: HTMLCanvasElement) { return { drawImage: (from: HTMLCanvasElement) => copied.push([from.id, this.id, from === this]) } }
  try {
    const page = document.createElement('div')
    page.innerHTML = '<canvas id="one"></canvas><canvas id="two"></canvas><img loading="lazy">'
    const copy = copyOf(page)
    expect(copied).toEqual([['one', 'one', false], ['two', 'two', false]])
    expect(copy.querySelector('img')!.loading).toBe('eager')
  } finally {
    canvas['getContext'] = getContext
  }
})

test('print() asks for every page first, and for those that are drawn later', async () => {
  const { print } = window
  const seen: string[] = []
  let viewer: { print: (drawn?: () => Promise<unknown>) => Promise<void> } | undefined
  view = mount(PageViewer as Component, () => ({ ref: (value: unknown) => { viewer = value as typeof viewer }, title: 'Lease', pages: 3, main: true }), { page: (({ number, near }: { number: number; near: boolean }) => h('p', near ? `Page ${number}` : 'to come')) as never })
  await settle()
  window.print = () => { seen.push(find('.ui-pages__box').textContent!.replace(/\s+/g, ' ').trim()) }
  try {
    await viewer!.print(async () => { seen.push('drawn') })
    expect(seen).toEqual(['drawn', 'Page 1Page 2Page 3'])
  } finally {
    window.print = print
  }
})

test('print() for a paper that was left meanwhile prints nothing: another one may stand there', async () => {
  const { print } = window
  let printed = 0
  let viewer: { print: (drawn?: () => Promise<unknown>) => Promise<void> } | undefined
  const doc = ref('a')
  view = mount(PageViewer as Component, () => ({ ref: (value: unknown) => { viewer = value as typeof viewer }, title: 'Lease', pages: 1, doc: doc.value, main: true }), { page: drawn as never })
  await settle()
  window.print = () => { printed += 1 }
  try {
    let finish!: () => void
    const wait = viewer!.print(() => new Promise<void>((resolve) => { finish = resolve }))
    await settle()
    doc.value = 'b'
    await settle()
    finish()
    await wait
    expect(printed).toBe(0)
    await viewer!.print()
    expect(printed).toBe(1)
  } finally {
    window.print = print
  }
})

test('print() prints the paper it was called for, also when another one has come over it', async () => {
  const { print } = window
  const says = (text: string) => ({ page: () => h('p', text) })
  let viewer: { print: (drawn?: () => Promise<unknown>) => Promise<void> } | undefined
  view = mount(defineComponent(() => {
    const dialog = ref<HTMLDialogElement | null>(null)
    const on = ref(false)
    const modal = useModal(dialog, on)
    return () => h('div', [
      h(PageViewer as Component, { ref: (value: unknown) => { viewer = value as typeof viewer }, title: 'Behind', pages: 1, main: true }, says('behind')),
      h('button', { class: 'open', onClick: () => { on.value = true } }),
      h('dialog', { ref: dialog, ...modal.bind.value }, [h(PageViewer as Component, { title: 'Above', pages: 1, main: true }, says('above'))]),
    ])
  }))
  await settle()
  const paper: (string | null | undefined)[] = []
  window.print = () => {
    window.dispatchEvent(new window.Event('beforeprint'))
    paper.push(document.querySelector('body > .ui-pages-print')?.textContent)
    window.dispatchEvent(new window.Event('afterprint'))
  }
  try {
    let finish!: () => void
    const wait = viewer!.print(() => new Promise<void>((resolve) => { finish = resolve }))
    find('.open').click()
    await settle()
    finish()
    await wait
    expect(paper).toEqual(['behind'])
    // The browser's own command means what lies on top.
    window.print()
    expect(paper).toEqual(['behind', 'above'])
  } finally {
    window.print = print
  }
})

test('with a paper in a dialog over another one, that in the dialog is printed, and only that', async () => {
  const says = (text: string) => ({ page: () => h('p', text) })
  view = mount(defineComponent(() => {
    const dialog = ref<HTMLDialogElement | null>(null)
    const on = ref(false)
    const modal = useModal(dialog, on)
    return () => h('div', [
      h(PageViewer as Component, { title: 'Behind', pages: 1, main: true }, says('behind')),
      h('button', { class: 'open', onClick: () => { on.value = true } }),
      h('dialog', { ref: dialog, ...modal.bind.value }, [h(PageViewer as Component, { title: 'Above', pages: 1, main: true }, says('above'))]),
      h(PageViewer as Component, { title: 'Last', pages: 1, main: true }, says('last')),
    ])
  }))
  await settle()
  const printed = (): (string | null)[] => {
    window.dispatchEvent(new window.Event('beforeprint'))
    const pages = [...document.querySelectorAll('body > .ui-pages-print')].map(({ textContent }) => textContent)
    window.dispatchEvent(new window.Event('afterprint'))
    return pages
  }
  expect(printed()).toEqual(['last'])
  find('.open').click()
  await settle()
  expect(printed()).toEqual(['above'])
})

test('Retry on a page that did not load asks for it again and is no place for a note', async () => {
  const put: unknown[] = []
  view = viewer({ pages: [{ src: '/scan.png' }], placing: true, onPlace: (at: unknown) => put.push(at) }, {})
  await settle()
  find('.ui-page-sheet .ui-paper__picture').dispatchEvent(new Event('error'))
  await settle()
  ;[...view.root.querySelectorAll<HTMLElement>('.ui-paper__failed button')].at(-1)!.click()
  await settle()
  expect(put).toEqual([])
  expect(find('.ui-page-sheet .ui-paper__picture')).not.toBeNull()
})

test('a field whose place is on a page nobody has come to: the page is drawn, and the place found', async () => {
  let link!: MarkLink
  const asked = new Set<number>()
  const box = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = () => rect(0, 0, 100, 100)
  try {
    view = mount(defineComponent(() => {
      link = useMarkLink()
      const marks: PageMark[] = [{ id: 'terms', label: 'Terms', page: 9 }, { id: 'warranty', label: 'Warranty' }]
      return () => h(PageViewer as Component, { title: 'Contract', pages: 10, marks, link }, { page: ({ number, near, thumb }: { number: number; near: boolean; thumb: boolean }) => {
        if (thumb || !near) return h('i')
        asked.add(number)
        return h('p', [number === 9 ? h('span', { 'data-mark': 'terms' }, [h('b', 'thirty days')]) : number === 10 ? h('span', { 'data-mark': 'warranty' }, [h('b', 'five years')]) : 'words'])
      } })
    }))
    await settle()
    expect([...asked]).toEqual([1])
    link.show('terms')
    await settle()
    expect([...asked]).toEqual([1, 9])
    expect(find('.ui-page-sheet:nth-child(9) [data-mark-box=terms]').dataset['lit']).toBeDefined()
    link.show('warranty')
    await settle()
    expect(asked.size).toBe(10)
    expect(find('[data-mark-box=warranty]')).not.toBeNull()
  } finally {
    Element.prototype.getBoundingClientRect = box
  }
})
