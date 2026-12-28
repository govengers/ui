// FilterBar mounted: what stands in it survives the change of its width, all of it goes at once, the
// keyboard keeps its place, the order of the sheet.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, ref, Teleport } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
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
  const view = mount(defineComponent(() => () => h(FilterBar, { 'searchable': true, 'total': 38, 'noun': (n: number) => `${n} parts`, orderBy, 'order': order.value, 'onUpdate:order': (next: Order | null) => (order.value = next), 'onClear': () => cleared.value++ }, { default: () => h(Tags, { start }) })))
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
  TestResizeObserver.last!.report()
  await settle()
}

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

test('"Clear all" empties what stands in it, says so once, and is there for two or more', async () => {
  const view = await open()
  await press(view, '.ui-filter-bar__filters > .ui-button')
  expect(chips(view)).toEqual([])
  expect(view.cleared.value).toBe(1)
  expect((await open(['steel'])).root.querySelector('.ui-filter-bar__filters > .ui-button')).toBeNull()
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
