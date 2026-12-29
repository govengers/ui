// FilterBar mounted: what stands in it survives the change of its width, all of it goes at once, the
// keyboard keeps its place, the order of the sheet.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, provide, ref, Teleport } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import { roomTaken } from '../fit'
import { useFilterBar, type Order } from './bar'
import FilterBar from './FilterBar.vue'
import FilterChip from './FilterChip.vue'
import FilterRow from './FilterRow.vue'

let width = 1000
const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
beforeEach(() => {
  width = 1000
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
afterEach(() => Object.defineProperty(Element.prototype, 'clientWidth', own))

let made = 0
/** Something that narrows the list by each of its words. */
const Tags = defineComponent({
  props: { start: { type: Array<string>, required: true } },
  setup(props) {
    const bar = useFilterBar()!
    const words = ref([...props.start])
    made++
    bar.join({ words: () => words.value, clear: () => (words.value = []) })
    return () => [
      bar.narrow.value ? h(FilterRow, { name: 'Tags', value: words.value.join(', ') }, () => h('p', { class: 'page' }, 'All tags')) : h('button', { 'data-action': 'filter' }, 'Tags'),
      bar.chips.value && h(Teleport, { to: bar.chips.value }, words.value.map((word) => h(FilterChip, { key: word, name: 'Tag', words: word, onRemove: () => (words.value = words.value.filter((each) => each !== word)) }))),
    ]
  },
})
interface Open extends Mounted { cleared: { value: number }; order: { value: Order | null } }
async function open(start = ['steel', 'wood', 'glass']): Promise<Open> {
  made = 0
  const cleared = ref(0)
  const order = ref<Order | null>({ key: 'name', direction: 'asc' })
  const orderBy = [{ key: 'name', label: 'Name' }, { key: 'price', label: 'Price', sortable: 'desc' as const }, { key: 'note', label: 'Note', sortable: false }]
  const view = mount(defineComponent(() => () => h(FilterBar, { 'searchable': true, 'total': 38, 'noun': 'parts', orderBy, 'order': order.value, 'onUpdate:order': (next: Order | null) => (order.value = next), 'onClear': () => cleared.value++ }, { default: () => h(Tags, { start }) })))
  await settle()
  Bun.sleepSync(2)
  return { ...view, cleared, order }
}
const press = async (view: Mounted, selector: string): Promise<void> => {
  view.root.querySelector<HTMLElement>(selector)!.click()
  await settle()
  Bun.sleepSync(2)
}
const chips = (view: Mounted): string[] => [...view.root.querySelectorAll('.ui-filter-chip')].map((chip) => chip.textContent!.trim())
async function resize(to: number): Promise<void> {
  width = to
  TestResizeObserver.reportAll()
  await settle()
}

test('in a box as wide as its content, where each form makes the other one right, it stays narrow', async () => {
  let seen = 0
  const view = await open()
  const form = () => view.root.querySelector('.ui-filter-bar')!.hasAttribute('data-narrow')
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => { seen += 1; return form() ? 700 : 300 } })
  TestResizeObserver.reportAll()
  await settle()
  expect(form()).toBe(true)
  const before = seen
  await settle()
  expect(seen).toBe(before)
})

test('what stands in it moves into the sheet and back without being made anew', async () => {
  const view = await open()
  await press(view, '.ui-filter-chip__remove')
  await resize(358)
  expect(view.root.querySelector('dialog .ui-filter-row[data-row]')).not.toBeNull()
  expect([...view.root.querySelectorAll('dialog .ui-filter-row')].map((row) => row.textContent)).toEqual(['Sort byName, ascending', 'Tagswood, glass'])
  expect(chips(view)).toEqual(['Tag wood', 'Tag glass'])
  await resize(1000)
  expect(view.root.querySelector('dialog')).toBeNull()
  expect(chips(view)).toEqual(['Tag wood', 'Tag glass'])
  expect(made).toBe(1)
})

test('the cross of a chip gives the focus to the next one, the last to the button', async () => {
  const view = await open()
  const crosses = () => [...view.root.querySelectorAll<HTMLElement>('.ui-filter-chip__remove')]
  crosses()[2]!.focus()
  await press(view, '.ui-filter-chip:nth-child(3) .ui-filter-chip__remove')
  expect(document.activeElement).toBe(crosses()[1]!)
  await press(view, '.ui-filter-chip:nth-child(1) .ui-filter-chip__remove')
  await press(view, '.ui-filter-chip__remove')
  expect(document.activeElement).toBe(view.root.querySelector('[data-action="filter"]'))
})

test('narrow: three chips can be read, the rest is behind a button that opens the sheet, and a chip that comes up has the focus', async () => {
  width = 358
  const view = await open(['steel', 'wood', 'glass', 'zinc', 'cork'])
  const away = () => view.root.querySelector<HTMLElement>('.ui-filter-bar__away')
  expect(away()?.textContent?.trim()).toBe('2 more')
  const cross = view.root.querySelector<HTMLElement>('.ui-filter-chip:nth-child(3) .ui-filter-chip__remove')!
  cross.focus()
  cross.click()
  await settle()
  expect([away()?.textContent?.trim(), document.activeElement?.closest('.ui-filter-chip')?.textContent?.trim()]).toEqual(['1 more', 'Tag zinc'])
  Bun.sleepSync(2)
  away()!.click()
  await settle()
  expect(view.root.querySelector<HTMLDialogElement>('dialog')!.open).toBe(true)
  await resize(1000)
  expect(away()).toBeNull()
})

test('"Clear all" empties what stands in it, says so once, and is there for two or more', async () => {
  const view = await open()
  await press(view, '.ui-filter-bar__clear')
  expect(chips(view)).toEqual([])
  expect(view.cleared.value).toBe(1)
  expect((await open(['steel'])).root.querySelector('.ui-filter-bar__clear')).toBeNull()
})

test('the sheet has the order, a page per row, and says how many are left', async () => {
  width = 358
  const view = await open()
  await press(view, '[data-action="filter"]')
  expect(view.root.querySelector('.ui-filter-bar__show')?.textContent?.trim()).toBe('Show 38 parts')
  await press(view, '.ui-filter-row')
  expect([...view.root.querySelectorAll('[role="option"]')].map((option) => option.textContent!.trim())).toEqual(['Name', 'Price'])
  await press(view, '[role="option"][data-value="price"]')
  expect(view.order.value).toEqual({ key: 'price', direction: 'desc' })
  await press(view, 'input[type="radio"]')
  expect(view.order.value).toEqual({ key: 'price', direction: 'asc' })
  await press(view, '.ui-filter-bar__back')
  expect(view.root.querySelector('.ui-filter-row')?.textContent).toBe('Sort byPrice, ascending')
  expect(document.activeElement).toBe(view.root.querySelector('.ui-filter-row'))
})

test('the way back to the list of the sheet comes from its side; opened anew it is simply there', async () => {
  width = 358
  const view = await open()
  const returns = (): boolean => view.root.querySelector('.ui-filter-bar__sheet')!.matches('.ui-turn[data-turn="back"]')
  await press(view, '[data-action="filter"]')
  expect(returns()).toBe(false)
  await press(view, '.ui-filter-row')
  expect([returns(), view.root.querySelector('.ui-filter-row__page')?.matches('.ui-turn[data-turn="next"]')]).toEqual([false, true])
  await press(view, '.ui-filter-bar__back')
  expect(returns()).toBe(true)
  await press(view, '.ui-filter-bar__show')
  await press(view, '[data-action="filter"]')
  expect(returns()).toBe(false)
})

test('the chips stand in the row or, when one has no room, all of them in a line of their own; the search gives nothing away', async () => {
  // Each chip 200 px, the button of the filters 100, no tools; the search has 320 in any case.
  const boxes = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const wide = this.matches('.ui-filter-chip') ? 200 : this.matches('.ui-filter-bar__filters') ? 100 : 0
    return { ...boxes.call(this), width: wide } as DOMRect
  }
  try {
    width = 830
    const view = await open(['steel', 'wood'])
    const bar = view.root.querySelector<HTMLElement>('.ui-filter-bar')!
    const under = (): boolean => bar.dataset['under'] !== undefined
    expect(under()).toBe(false)
    await resize(810)
    expect(under()).toBe(true)
    // One goes: the other has room again.
    await press(view, '.ui-filter-chip__remove')
    expect(under()).toBe(false)
    await resize(500)
    expect([under(), bar.dataset['narrow']]).toEqual([false, 'true'])
    // A record is going to open beside the list: they stand from the start where they have to stand then.
    const later = mount(defineComponent(() => {
      provide(roomTaken, () => 100)
      return () => h(FilterBar, { searchable: true }, { default: () => h(Tags, { start: ['steel', 'wood'] }) })
    }))
    await settle()
    await resize(830)
    expect(later.root.querySelector<HTMLElement>('.ui-filter-bar')!.dataset['under']).toBeDefined()
  } finally {
    Element.prototype.getBoundingClientRect = boxes
  }
})

test('narrow and without a search the chips stand beside the button while they have room there, else whole in their own line', async () => {
  const boxes = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function (this: Element) {
    return { ...boxes.call(this), width: this.matches('.ui-filter-chip') ? 150 : this.matches('.ui-filter-bar__more') ? 110 : 0 } as DOMRect
  }
  try {
    width = 358
    const beside = async (start: string[]): Promise<boolean> => {
      const view = mount(FilterBar, () => ({}), { default: () => h(Tags, { start }) })
      await settle()
      return view.root.querySelector<HTMLElement>('.ui-filter-bar__line')!.dataset['beside'] !== undefined
    }
    expect([await beside(['steel']), await beside(['steel', 'wood'])]).toEqual([true, false])
  } finally {
    Element.prototype.getBoundingClientRect = boxes
  }
})

test('an order is called what the column says', async () => {
  width = 358
  const view = mount(FilterBar, () => ({ orderBy: [{ key: 'due', label: 'Due', words: ['Oldest first', 'Newest first'] }, { key: 'name', label: 'Name', words: ['A to Z', 'Z to A'] }], order: { key: 'due', direction: 'desc' } }))
  await settle()
  Bun.sleepSync(2)
  await press(view, '[data-action="filter"]')
  expect(view.root.querySelector('.ui-filter-row__value')?.textContent).toBe('Due, newest first')
  await press(view, '.ui-filter-row')
  expect([...view.root.querySelectorAll('.ui-filter-order input[type="radio"]')].map((radio) => radio.closest('label')!.textContent!.trim())).toEqual(['Oldest first', 'Newest first'])
})

test('narrow: the button keeps its words while those of the search stand whole beside them', async () => {
  const button = async (searchLabel: string, at: number) => {
    width = at
    const { root } = mount(FilterBar, () => ({ searchable: true, searchLabel, orderBy: [{ key: 'name', label: 'Name' }] }))
    await settle()
    const more = root.querySelector<HTMLElement>('.ui-filter-bar__more')!
    return [more.textContent!.trim(), more.getAttribute('aria-label')]
  }
  expect(await button('Search customers', 358)).toEqual(['Filter and sort', null])
  expect(await button('Search customers and contacts', 358)).toEqual(['', 'Filter and sort'])
  expect(await button('Search', 300)).toEqual(['', 'Filter and sort'])
})
