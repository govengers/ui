// ColumnsPicker mounted: the words tick, a column moves by key and by menu and the focus goes along, Reset
// leaves the list open, a narrow bar shows what a phone shows.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import FilterBar from '../../FilterBar/FilterBar.vue'
import { useColumns, type ColumnChoice } from './columns'
import ColumnsPicker from './ColumnsPicker.vue'

usePopovers()
let width = 0
const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
beforeEach(() => {
  width = 0
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
afterEach(() => Object.defineProperty(Element.prototype, 'clientWidth', own))

async function open(): Promise<Mounted & { choice: ColumnChoice }> {
  let choice!: ColumnChoice
  const view = mount(defineComponent({
    setup() {
      choice = useColumns([{ key: 'name', label: 'Name', required: true }, { key: 'email', label: 'Email', hideOnPhone: true }, { key: 'status', label: 'Status' }, { key: 'owner', label: 'Owner', optional: true }])
      return () => h(FilterBar, null, { end: () => h(ColumnsPicker, { choice }) })
    },
  }))
  await settle()
  Bun.sleepSync(2)
  view.root.querySelector<HTMLElement>('.ui-button')!.click()
  await settle()
  Bun.sleepSync(2)
  return { ...view, choice }
}
const shown = ({ choice }: { choice: ColumnChoice }): string => choice.shown.value.map((column) => column.key).join(' ')
const row = (view: Mounted, name: string): HTMLElement => view.root.querySelector(`[data-column="${name}"]`)!

test('the word ticks a column, the required one stays, and so does the last', async () => {
  const view = await open()
  row(view, 'owner').querySelector<HTMLElement>('.ui-checkbox__label')!.click()
  await settle(1)
  expect(shown(view)).toBe('name email status owner')
  expect(row(view, 'name').querySelector('input')!.disabled).toBe(true)
  expect(view.root.querySelector('.ui-columns-list__foot')?.textContent).toContain('4 of 4')
})

test('Alt and an arrow move a column, the focus goes along, and the first one keeps its place', async () => {
  const view = await open()
  const box = (): HTMLInputElement => row(view, 'status').querySelector('input')!
  box().focus()
  key(box(), 'ArrowUp', { altKey: true })
  await settle()
  await new Promise((resolve) => requestAnimationFrame(resolve))
  expect(shown(view)).toBe('name status email')
  expect(document.activeElement).toBe(box())
  key(box(), 'ArrowUp', { altKey: true })
  await settle()
  expect(shown(view)).toBe('name status email')
})

test('without a drag a press on the grip offers the ways, and Reset leaves the list open', async () => {
  const view = await open()
  row(view, 'email').querySelector<HTMLElement>('[data-drag-grip]')!.click()
  await settle()
  Bun.sleepSync(2)
  const ways = [...view.root.querySelectorAll<HTMLElement>('[role="menuitem"]')]
  ways.find((way) => way.textContent!.includes('To the end'))!.click()
  await settle()
  expect(view.choice.all.value.map((column) => column.key)).toEqual(['name', 'status', 'owner', 'email'])
  view.root.querySelector<HTMLElement>('.ui-columns-list__foot button')!.click()
  await settle()
  expect(shown(view)).toBe('name email status')
  expect(row(view, 'status')).not.toBeNull()
})

test('in a narrow bar the boxes say what a phone shows, and a tick brings the column there', async () => {
  width = 358
  const view = await open()
  expect(view.root.querySelector('.ui-filter-row')?.textContent).toBe('Columns2 of 4')
  view.root.querySelector<HTMLElement>('.ui-filter-row')!.click()
  await settle()
  Bun.sleepSync(2)
  const box = row(view, 'email').querySelector('input')!
  expect(box.checked).toBe(false)
  box.click()
  await settle()
  expect(view.choice.shown.value.find((column) => column.key === 'email')?.hideOnPhone).toBeUndefined()
  expect(box.checked).toBe(true)
})

test('opened with a key the first box has the focus, and the column of the order says so, also while it is hidden', async () => {
  const choice = useColumns([{ key: 'name', label: 'Name', required: true }, { key: 'status', label: 'Status' }, { key: 'since', label: 'Since', optional: true }])
  const view = mount(ColumnsPicker, () => ({ choice, order: { key: 'since', direction: 'desc' } }))
  await settle()
  Bun.sleepSync(2)
  view.root.querySelector<HTMLElement>('.ui-button')!.click()
  await settle()
  expect(document.activeElement).toBe(row(view, 'status').querySelector('input'))
  expect(view.root.querySelectorAll('.ui-columns-list__order')).toHaveLength(1)
  expect(row(view, 'since').querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('The list is in this order')
})
