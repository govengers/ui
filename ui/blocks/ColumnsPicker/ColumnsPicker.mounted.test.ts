// ColumnsPicker mounted: the words tick, a column moves by key and by menu and the focus goes along, Reset
// can be taken back, and the boxes say what stands in the table.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import FilterBar from '../../FilterBar/FilterBar.vue'
import Table, { type TableColumn } from '../../Table/Table.vue'
import { useColumns, type ColumnChoice, type ColumnOption } from './columns'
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
  const foot = view.root.querySelector<HTMLElement>('.ui-columns-list__foot button')!
  expect(foot.textContent).toContain('Undo')
  foot.click()
  await settle()
  expect(view.choice.all.value.map((column) => column.key)).toEqual(['name', 'status', 'owner', 'email'])
  expect(foot.textContent).toContain('Reset')
})

test('while something is searched for no key moves a column between others, its grip leads to both ends; the arrows pass a box that cannot be ticked', async () => {
  const names = Array.from({ length: 13 }, (_, index) => `c${index}`)
  const choice = useColumns(names.map((name, index) => ({ key: name, label: `Column ${index}`, required: index === 0 })))
  const view = mount(ColumnsPicker, () => ({ choice }))
  await settle()
  Bun.sleepSync(2)
  view.root.querySelector<HTMLElement>('.ui-button')!.click()
  await settle()
  const box = (name: string): HTMLInputElement => row(view, name).querySelector('input')!
  box('c5').focus()
  key(box('c5'), 'Home')
  expect(document.activeElement).toBe(box('c1'))
  const search = view.root.querySelector<HTMLInputElement>('input[type="search"]')!
  search.value = 'Column 5'
  search.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  box('c5').focus()
  key(box('c5'), 'ArrowDown', { altKey: true })
  await settle()
  expect(choice.all.value.map((column) => column.key)).toEqual(names)
  Bun.sleepSync(2)
  row(view, 'c5').querySelector<HTMLElement>('[data-drag-grip]')!.click()
  await settle()
  Bun.sleepSync(2)
  const ways = [...row(view, 'c5').querySelectorAll<HTMLElement>('[role="menuitem"]')]
  expect(ways.map((way) => way.textContent!.trim())).toEqual(['To the start', 'To the end'])
  ways[0]!.click()
  await settle()
  expect(choice.all.value.map((column) => column.key).slice(0, 3)).toEqual(['c0', 'c5', 'c1'])
  expect([search.value, row(view, 'c5').contains(document.activeElement)]).toEqual(['', true])
})

test('Tab leads from a box to the grip of its own row only', async () => {
  const view = await open()
  const grips = (): number[] => [...view.root.querySelectorAll<HTMLElement>('[data-drag-grip]')].map((grip) => grip.tabIndex)
  row(view, 'status').querySelector('input')!.focus()
  await settle(1)
  expect(grips()).toEqual([-1, 0, -1])
})

test('the boxes say what the table has room for, on a phone and beside a record, and a tick brings the column there', async () => {
  width = 358
  let choice!: ColumnChoice
  const view = mount(defineComponent({
    setup() {
      choice = useColumns([{ key: 'name', label: 'Name', required: true }, { key: 'email', label: 'Email', hideOnPhone: true }, { key: 'status', label: 'Status', from: 40 }, { key: 'owner', label: 'Owner', optional: true }])
      return () => h(Table as Component, { columns: choice.shown.value, rows: [{ name: 'Bo Li' }], rowKey: 'name', phoneBar: false }, { toolbar: () => h(FilterBar, null, { end: () => h(ColumnsPicker, { choice }) }) })
    },
  }))
  await settle()
  expect(view.root.querySelector('.ui-filter-row')?.textContent).toBe('Columns1 of 4 shown')
  view.root.querySelector<HTMLElement>('.ui-filter-row')!.click()
  await settle()
  Bun.sleepSync(2)
  expect(row(view, 'email').textContent).toContain('Chosen, no room now')
  expect(row(view, 'owner').textContent).not.toContain('Chosen, no room now')
  const box = row(view, 'email').querySelector('input')!
  expect(box.checked).toBe(false)
  box.click()
  await settle()
  expect(choice.shown.value.find((column) => column.key === 'email')?.hideOnPhone).toBeUndefined()
  expect(box.checked).toBe(true)
  // Tried out on the phone and put back: on a wide screen it is there as before.
  box.click()
  await settle()
  expect([box.checked, choice.isOn('email'), choice.changed.value]).toEqual([false, true, false])
})

test('a required column that stands behind others is moved by its grip, which Tab finds without its box', async () => {
  const choice = useColumns([{ key: 'name', label: 'Name', required: true }, { key: 'city', label: 'City' }, { key: 'account', label: 'Account', required: true }])
  const view = mount(ColumnsPicker, () => ({ choice }))
  await settle()
  Bun.sleepSync(2)
  view.root.querySelector<HTMLElement>('.ui-button')!.click()
  await settle()
  const grip = (): HTMLElement => row(view, 'account').querySelector('[data-drag-grip]')!
  expect(grip().tabIndex).toBe(0)
  grip().focus()
  key(grip(), 'ArrowUp', { altKey: true })
  await settle()
  expect(choice.all.value.map((column) => column.key)).toEqual(['name', 'account', 'city'])
  // The arrow with Alt is no arrow of the grip's menu, and in front of the others it can still be moved back.
  expect([grip().getAttribute('aria-expanded'), row(view, 'account').querySelector('[data-drag-grip]') !== null]).toEqual(['false', true])
})

test('opened with a key the first box has the focus, and the column of the order says so, also while it is hidden', async () => {
  const choice = useColumns([{ key: 'name', label: 'Name', required: true }, { key: 'status', label: 'Status' }, { key: 'since', label: 'Since', optional: true, kind: 'date' } as TableColumn & ColumnOption])
  const view = mount(ColumnsPicker, () => ({ choice, order: { key: 'since', direction: 'desc' } }))
  await settle()
  Bun.sleepSync(2)
  view.root.querySelector<HTMLElement>('.ui-button')!.click()
  await settle()
  expect(document.activeElement).toBe(row(view, 'status').querySelector('input'))
  expect(view.root.querySelectorAll('.ui-columns-list__note')).toHaveLength(1)
  expect(row(view, 'since').querySelector('label')?.textContent?.replace(/\s+/g, ' ')).toContain('The list is in this order: newest first')
})

test('while a search leaves fewer columns the list keeps its room and its width, so the field over it does not move', async () => {
  const view = mount(defineComponent({
    setup: () => {
      const choice = useColumns(Array.from({ length: 13 }, (_, at) => ({ key: `c${at}`, label: `Column ${at}` })))
      return () => h(ColumnsPicker, { choice })
    },
  }))
  await settle()
  Bun.sleepSync(2)
  view.root.querySelector<HTMLElement>('.ui-button')!.click()
  await settle()
  const list = view.root.querySelector<HTMLElement>('.ui-columns-list__rows')!
  Object.defineProperty(list, 'offsetHeight', { value: 520 })
  const all = list.parentElement!
  Object.defineProperty(all, 'offsetWidth', { value: 261 })
  const across = (): string => all.style.getPropertyValue('--_across')
  expect(across()).toBe('')
  const field = view.root.querySelector<HTMLInputElement>('input[type="search"]')!
  const search = async (text: string): Promise<string> => {
    field.value = text
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    return list.style.height
  }
  expect([await search('12'), across()]).toEqual(['520px', '261px'])
  // The sign that empties the field is on its way out for a moment: the width stays.
  expect([await search(''), across()]).toEqual(['', '261px'])
})
